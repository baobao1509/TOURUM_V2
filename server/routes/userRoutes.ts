import { Router } from "express";
import { UserController } from "../controllers/userController";
import { authenticateToken, asyncHandler } from "../middleware/auth";

const router = Router();

router.put("/profile", authenticateToken, asyncHandler(UserController.updateProfile));
router.get("/:id", asyncHandler(UserController.getUserProfile));
router.post("/:id/follow", authenticateToken, asyncHandler(UserController.followUser));
router.get("/:id/is-following", authenticateToken, asyncHandler(UserController.isFollowing));

export default router;
