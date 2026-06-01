import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { User, Post, Like, Comment, Report } from "../models";
import { JWT_SECRET } from "../config";
import { redisService } from "./redisService";
import { NotificationService } from "./notificationService";

export interface CreatePostDto {
  authorId: string;
  title?: string;
  content: string;
  imageUrl?: string;
  tags?: string[];
}

export interface UpdatePostDto {
  title?: string;
  content: string;
  imageUrl?: string;
  tags?: string[];
}

export class PostService {
  static async invalidatePostCache(options: { authorId?: string; tags?: string[] }) {
    try {
      console.log(`[Redis Cache] 🧹 Invalidating cached post filters...`);
      // Always delete general feed cache
      await redisService.del("cache:posts:all");
      
      if (options.authorId) {
        await redisService.del(`cache:posts:author:${options.authorId}`);
      }
      
      if (options.tags && options.tags.length > 0) {
        for (const tag of options.tags) {
          await redisService.del(`cache:posts:tag:${tag}`);
        }
      }
    } catch (err: any) {
      console.error(`[Redis Cache] Failed to invalidate cache:`, err.message || err);
    }
  }

  static async getPosts(authorId?: string, tag?: string, authorizationToken?: string) {
    let userId = null;
    if (authorizationToken) {
      try {
        const decoded: any = jwt.verify(authorizationToken, JWT_SECRET);
        userId = decoded.id;
      } catch (e) {}
    }

    let filter: any = {};
    if (authorId) {
      filter.author = authorId;
      // If viewing someone else's profile, only show approved posts. If own profile, show all.
      if (userId !== authorId) {
        filter.isApproved = true;
      }
    } else {
      filter.isApproved = true;
    }
    if (tag) {
      filter.tags = tag;
    }

    const cacheKey = tag 
      ? `cache:posts:tag:${tag}` 
      : (authorId 
          ? (userId === authorId ? `cache:posts:author:${authorId}:own` : `cache:posts:author:${authorId}:public`) 
          : `cache:posts:all`);

    let rawPosts: any[] = [];
    let isFromCache = false;

    try {
      const cached = await redisService.get(cacheKey);
      if (cached) {
        rawPosts = JSON.parse(cached);
        isFromCache = true;
        console.log(`[Redis] ⚡ Cache Hit for post list under key: ${cacheKey}`);
      }
    } catch (err: any) {
      console.error(`[Redis] Error fetching cached post list:`, err.message || err);
    }

    if (!isFromCache) {
      const posts = await Post.find(filter).populate('author', 'displayName photoURL').sort({ createdAt: -1 });
      rawPosts = posts.map(p => p.toObject ? p.toObject() : p);

      try {
        await redisService.set(cacheKey, JSON.stringify(rawPosts), 300); // cache for 5 minutes
        console.log(`[Redis] 💾 Cache Saved for post list in Redis: ${cacheKey}`);
      } catch (err: any) {
        console.error(`[Redis] Error setting post list cache:`, err.message || err);
      }
    }

    if (userId) {
      const userLikes = await Like.find({ user: userId, post: { $in: rawPosts.map(p => p._id.toString()) } });
      const likedPostIds = new Set(userLikes.map(l => l.post.toString()));
      return rawPosts.map(p => ({
        ...p,
        isLiked: likedPostIds.has(p._id.toString())
      }));
    }

    return rawPosts.map(p => ({
      ...p,
      isLiked: false
    }));
  }

  static async findPostById(id: string) {
    return await Post.findById(id);
  }

  static async createPost(dto: CreatePostDto) {
    const authorUser = await User.findById(dto.authorId);
    // Auto-approve only if author is staff or admin
    const isApproved = authorUser ? (authorUser.isAdmin || authorUser.isStaff) : false;

    const post = new Post({
      author: dto.authorId,
      title: dto.title || 'Untitled Post',
      content: dto.content,
      imageUrl: dto.imageUrl,
      tags: dto.tags || [],
      isApproved,
    });
    await post.save();
    
    // Invalidate caches
    await this.invalidatePostCache({ authorId: dto.authorId, tags: dto.tags });
    return post;
  }

  static async updatePost(postId: string, dto: UpdatePostDto) {
    const post = await Post.findById(postId);
    if (!post) throw new Error("Post not found");

    const oldAuthor = post.author.toString();
    const oldTags = post.tags || [];

    post.title = dto.title || post.title;
    post.content = dto.content;
    post.imageUrl = dto.imageUrl;
    post.tags = dto.tags || post.tags;
    
    await post.save();

    // Invalidate caches (old tags + new tags)
    await this.invalidatePostCache({ 
      authorId: oldAuthor, 
      tags: Array.from(new Set([...oldTags, ...(dto.tags || [])])) 
    });
    return post;
  }

  static async deletePost(postId: string) {
    const post = await Post.findById(postId);
    if (post) {
      await Post.findByIdAndDelete(postId);
      await Report.deleteMany({ post: postId });
      
      // Invalidate caches
      await this.invalidatePostCache({ authorId: post.author.toString(), tags: post.tags });
    }
    return true;
  }

  static async toggleLikePost(postId: string, userId: string) {
    const post = await Post.findById(postId);
    if (!post) throw new Error("Post not found");

    const existingLike = await Like.findOne({ user: userId, post: postId });
    let liked = false;

    if (existingLike) {
      await Like.deleteOne({ _id: existingLike._id });
      await Post.findByIdAndUpdate(postId, { $inc: { likesCount: -1 } });
      liked = false;
    } else {
      await Like.create({ user: userId, post: postId });
      await Post.findByIdAndUpdate(postId, { $inc: { likesCount: 1 } });
      liked = true;
    }

    // Invalidate cache since likesCount updated
    await this.invalidatePostCache({ authorId: post.author.toString(), tags: post.tags });

    // Send notification if liked and author is not local user
    if (liked && post.author.toString() !== userId) {
      try {
        const actingUser = await User.findById(userId);
        const senderName = actingUser ? actingUser.displayName : "Someone";
        const content = `${senderName} liked your post: "${post.title}"`;
        await NotificationService.createAndSend({
          recipient: post.author.toString(),
          sender: userId,
          type: "like",
          post: postId,
          content,
        });
      } catch (err: any) {
        console.error("[Like Notification] Error dispatching:", err.message);
      }
    }

    return { liked };
  }

  static async getComments(postId: string) {
    return await Comment.find({ post: postId }).populate('author', 'displayName photoURL').sort({ createdAt: -1 });
  }

  static async createComment(postId: string, authorId: string, content: string) {
    const post = await Post.findById(postId);
    if (!post) throw new Error("Post not found");

    const comment = new Comment({
      post: postId,
      author: authorId,
      content,
    });
    await comment.save();
    await Post.findByIdAndUpdate(postId, { $inc: { commentsCount: 1 } });

    // Invalidate cache since commentsCount has changed
    await this.invalidatePostCache({ authorId: post.author.toString(), tags: post.tags });

    // Send comment notification if comment author is not post owner
    if (post.author.toString() !== authorId) {
      try {
        const actingUser = await User.findById(authorId);
        const senderName = actingUser ? actingUser.displayName : "Someone";
        const snippet = content.length > 25 ? content.slice(0, 25) + "..." : content;
        const notificationContent = `${senderName} commented: "${snippet}" on your post "${post.title}"`;
        await NotificationService.createAndSend({
          recipient: post.author.toString(),
          sender: authorId,
          type: "comment",
          post: postId,
          content: notificationContent,
        });
      } catch (err: any) {
        console.error("[Comment Notification] Error dispatching:", err.message);
      }
    }

    return comment;
  }

  static async reportPost(postId: string, reporterId: string, reason: string) {
    const report = await Report.create({
      post: postId,
      reporter: reporterId,
      reason,
    });
    await Post.findByIdAndUpdate(postId, { $inc: { reportsCount: 1 } });
    return report;
  }
}
