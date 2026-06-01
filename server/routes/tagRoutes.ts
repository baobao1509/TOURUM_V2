import { Router } from "express";
import { TagController } from "../controllers/tagController";
import { asyncHandler } from "../middleware/auth";

const router = Router();

router.get("/trending", asyncHandler(TagController.getTrendingTags));

export default router;
