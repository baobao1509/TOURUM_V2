import { Request, Response } from "express";
import mongoose from "mongoose";
import { UserService } from "../services/userService";
import { AuthenticatedRequest } from "../middleware/auth";

export class UserController {
  static async getUserProfile(req: Request, res: Response) {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid user ID format" });
    }

    const profile = await UserService.getUserProfile(id);
    if (!profile) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(profile);
  }

  static async updateProfile(req: AuthenticatedRequest, res: Response) {
    if (!req.user) return res.sendStatus(401);
    
    const { displayName, bio, photoURL } = req.body;
    if (displayName && displayName.trim().length === 0) {
      return res.status(400).json({ error: "Display name cannot be empty" });
    }

    const updated = await UserService.updateProfile(req.user.id, {
      displayName,
      bio,
      photoURL,
    });
    res.json(updated);
  }

  static async followUser(req: AuthenticatedRequest, res: Response) {
    if (!req.user) return res.sendStatus(401);
    const followingId = req.params.id;
    
    if (!mongoose.Types.ObjectId.isValid(followingId)) {
      return res.status(400).json({ error: "Invalid user ID" });
    }
    
    const followerId = req.user.id;
    if (followerId === followingId) {
      return res.status(400).json({ error: "Cannot follow yourself" });
    }

    const result = await UserService.toggleFollowUser(followerId, followingId);
    res.json(result);
  }

  static async isFollowing(req: AuthenticatedRequest, res: Response) {
    if (!req.user) return res.sendStatus(401);
    const followingId = req.params.id;
    
    if (!mongoose.Types.ObjectId.isValid(followingId)) {
      return res.status(400).json({ error: "Invalid user ID" });
    }
    
    const followerId = req.user.id;
    const following = await UserService.isFollowing(followerId, followingId);
    res.json({ following });
  }
}
