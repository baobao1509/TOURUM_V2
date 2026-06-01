import { Post } from "../models";
import { redisService } from "./redisService";

export class TagService {
  static async getTrendingTags() {
    // 1. Get raw tags and their total likes from MongoDB
    const result = await Post.aggregate([
      { $unwind: "$tags" },
      { $group: { _id: "$tags", totalLikes: { $sum: "$likesCount" } } }
    ]);

    // 2. Enrich with Redis real-time click counts
    const tagsWithScores = await Promise.all(
      result.map(async (r) => {
        const tag = r._id;
        const totalLikes = r.totalLikes || 0;
        
        let clicks = 0;
        try {
          const clickVal = await redisService.get(`tag:clicks:${tag}`);
          clicks = clickVal ? parseInt(clickVal, 10) : 0;
        } catch (err: any) {
          console.error(`[Redis] Error fetching clicks for tag "${tag}":`, err.message || err);
        }

        // Formula: Pop Score = (Clicks * 3) + Likes
        const score = (clicks * 3) + totalLikes;

        return {
          tag,
          clicks,
          totalLikes,
          score
        };
      })
    );

    // 3. Sort by computed score descending, and then alphabetically
    tagsWithScores.sort((a, b) => b.score - a.score || a.tag.localeCompare(b.tag));

    // Log the scoring to demonstrate it's working
    if (tagsWithScores.length > 0) {
      console.log("[Redis Analytics] 📊 Dynamic Trending Tags Scores:", 
        tagsWithScores.slice(0, 5).map(t => `${t.tag}: Score=${t.score} (Clicks=${t.clicks}, Likes=${t.totalLikes})`).join(" | ")
      );
    }

    // 4. Return top 10 tag names
    return tagsWithScores.slice(0, 10).map(t => t.tag);
  }
}

