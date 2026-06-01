import { Router } from "express";
import { AIController } from "../controllers/aiController";
import { authenticateToken, asyncHandler } from "../middleware/auth";

const router = Router();

router.post("/explain", authenticateToken, asyncHandler(AIController.explainText));

export default router;
