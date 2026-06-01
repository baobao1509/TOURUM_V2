import { Request, Response } from "express";
import { TagService } from "../services/tagService";

export class TagController {
  static async getTrendingTags(req: Request, res: Response) {
    const tags = await TagService.getTrendingTags();
    res.json(tags);
  }
}
