import { Request, Response } from "express";
import mongoose from "mongoose";
import { PostService } from "../services/postService";
import { UserService } from "../services/userService";
import { AuthenticatedRequest } from "../middleware/auth";
import { redisService } from "../services/redisService";

export class PostController {
  static async getPosts(req: Request, res: Response) {
    const { authorId, tag } = req.query;
    const authorIdStr = typeof authorId === 'string' ? authorId : undefined;
    const tagStr = typeof tag === 'string' ? tag : undefined;
    
    // Auth header extraction to pass to PostService if someone is logged in (to resolve isLiked status)
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (tagStr) {
      console.log(`[Redis] Tag clicked: "${tagStr}". Recording Click in Redis...`);
      // 1. Record/Increment click in Redis for trending calculations
      await redisService.incr(`tag:clicks:${tagStr}`);
    }

    const posts = await PostService.getPosts(authorIdStr, tagStr, token);
    res.json(posts);
  }

  static async createPost(req: AuthenticatedRequest, res: Response) {
    if (!req.user) return res.sendStatus(401);
    
    const { title, content, imageUrl, tags } = req.body;
    if (!content) {
      return res.status(400).json({ error: "Content is required to create a post." });
    }

    const post = await PostService.createPost({
      authorId: req.user.id,
      title,
      content,
      imageUrl,
      tags,
    });
    res.status(201).json(post);
  }

  static async updatePost(req: AuthenticatedRequest, res: Response) {
    if (!req.user) return res.sendStatus(401);
    const { id } = req.params;
    
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid post ID format." });
    }

    const { title, content, imageUrl, tags } = req.body;
    if (!content) {
      return res.status(400).json({ error: "Content is required to update a post." });
    }

    const post = await PostService.findPostById(id);
    if (!post) {
      return res.status(404).json({ error: "Post not found." });
    }
    
    if (post.author.toString() !== req.user.id) {
      return res.status(403).json({ error: "Unauthorized to update this post." });
    }

    const updated = await PostService.updatePost(id, { title, content, imageUrl, tags });
    res.json(updated);
  }

  static async deletePost(req: AuthenticatedRequest, res: Response) {
    if (!req.user) return res.sendStatus(401);
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid post ID format." });
    }

    const post = await PostService.findPostById(id);
    if (!post) {
      return res.status(404).json({ error: "Post not found." });
    }

    const user = await UserService.getUserProfile(req.user.id);
    const isOwner = post.author.toString() === req.user.id;
    const isPrivileged = user && (user.isAdmin || user.isStaff);

    if (!isOwner && !isPrivileged) {
      return res.status(403).json({ error: "Unauthorized to delete this post." });
    }

    await PostService.deletePost(id);
    res.json({ message: "Post deleted" });
  }

  static async likePost(req: AuthenticatedRequest, res: Response) {
    if (!req.user) return res.sendStatus(401);
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid post ID" });
    }

    const postExists = await PostService.findPostById(id);
    if (!postExists) {
      return res.status(404).json({ error: "Post not found" });
    }

    const result = await PostService.toggleLikePost(id, req.user.id);
    res.json(result);
  }

  static async getComments(req: Request, res: Response) {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid post ID" });
    }

    const comments = await PostService.getComments(id);
    res.json(comments);
  }

  static async createComment(req: AuthenticatedRequest, res: Response) {
    if (!req.user) return res.sendStatus(401);
    const { id } = req.params;
    const { content } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid post ID" });
    }

    if (!content || !content.trim()) {
      return res.status(400).json({ error: "Comment content cannot be empty" });
    }

    const comment = await PostService.createComment(id, req.user.id, content);
    res.status(201).json(comment);
  }

  static async reportPost(req: AuthenticatedRequest, res: Response) {
    if (!req.user) return res.sendStatus(401);
    const { id } = req.params;
    const { reason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid post ID" });
    }

    if (!reason || !reason.trim()) {
      return res.status(400).json({ error: "Reason is required to report a post." });
    }

    const postObj = await PostService.findPostById(id);
    if (!postObj) {
      return res.status(404).json({ error: "Post not found" });
    }

    if (postObj.author.toString() === req.user.id) {
      return res.status(400).json({ error: "Bạn không thể báo cáo bài viết của chính mình." });
    }

    await PostService.reportPost(id, req.user.id, reason);
    res.json({ message: "Post reported" });
  }

  static async clickPost(req: Request, res: Response) {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid post ID" });
    }

    try {
      const post = await PostService.findPostById(id);
      if (post && post.tags && post.tags.length > 0) {
        console.log(`[Redis] Post ${id} clicked. Incrementing trending clicks for tags:`, post.tags);
        for (const tag of post.tags) {
          await redisService.incr(`tag:clicks:${tag}`);
        }
      }
    } catch (err: any) {
      console.error(`[Redis] Error recording post clicks:`, err.message || err);
    }
    res.json({ success: true });
  }
}
