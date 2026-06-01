import { Response } from "express";
import { UploadService } from "../services/uploadService";
import { AuthenticatedRequest } from "../middleware/auth";

export class UploadController {
  static async uploadImage(req: AuthenticatedRequest, res: Response) {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    try {
      const url = await UploadService.uploadImageBuffer(req.file.buffer, req.file.mimetype);
      res.json({ url });
    } catch (err: any) {
      console.error("Cloudinary Upload Error:", err);
      res.status(500).json({ error: "Image upload failed: " + (err.message || 'Unknown error') });
    }
  }
}
