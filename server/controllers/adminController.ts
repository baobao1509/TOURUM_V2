import { Request, Response } from "express";
import mongoose from "mongoose";
import { AdminService } from "../services/adminService";

export class AdminController {
  static async getReports(req: Request, res: Response) {
    const reports = await AdminService.getReports();
    res.json(reports);
  }

  static async dismissReport(req: Request, res: Response) {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid report ID format" });
    }

    await AdminService.dismissReport(id);
    res.json({ message: "Report dismissed" });
  }

  static async getUsers(req: Request, res: Response) {
    const users = await AdminService.getAllUsers();
    res.json(users);
  }

  static async updateUserRole(req: Request, res: Response) {
    const { id } = req.params;
    const { role } = req.body; // 'admin', 'staff', 'user'

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid user ID format" });
    }

    if (!role || !['admin', 'staff', 'user'].includes(role)) {
      return res.status(400).json({ error: "Role must be 'admin', 'staff', or 'user'" });
    }
    
    const updatedUser = await AdminService.updateUserRole(id, role);
    if (!updatedUser) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(updatedUser);
  }

  static async createUser(req: Request, res: Response) {
    const { displayName, email, password, role } = req.body;
    if (!displayName || !email || !password || !role) {
      return res.status(400).json({ error: "All fields (name, email, password, role) are required." });
    }
    if (!['admin', 'staff', 'user'].includes(role)) {
      return res.status(400).json({ error: "Role must be 'admin', 'staff', or 'user'." });
    }
    try {
      const user = await AdminService.createUser(displayName, email, password, role);
      res.status(201).json(user);
    } catch (err: any) {
      res.status(400).json({ error: err.message || "Failed to create user." });
    }
  }

  static async updateUser(req: Request, res: Response) {
    const { id } = req.params;
    const { displayName, email, role } = req.body;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid user ID format" });
    }
    if (!displayName || !email || !role) {
      return res.status(400).json({ error: "DisplayName, email, and role are required." });
    }
    if (!['admin', 'staff', 'user'].includes(role)) {
      return res.status(400).json({ error: "Role must be 'admin', 'staff', or 'user'." });
    }
    const updatedUser = await AdminService.updateUser(id, displayName, email, role);
    if (!updatedUser) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(updatedUser);
  }

  static async deleteUserAndPosts(req: Request, res: Response) {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid user ID format" });
    }

    await AdminService.deleteUserAndPosts(id);
    res.json({ message: "User and their posts deleted" });
  }

  static async getAdminPosts(req: Request, res: Response) {
    const posts = await AdminService.getAdminPosts();
    res.json(posts);
  }

  static async approvePost(req: Request, res: Response) {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid post ID format" });
    }

    const staffUserId = (req as any).user?.id || (req as any).user?._id;
    if (!staffUserId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const post = await AdminService.approvePost(id, staffUserId);
    res.json(post);
  }
}
