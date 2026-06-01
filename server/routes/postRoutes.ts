import { Router } from "express";
import { PostController } from "../controllers/postController";
import { authenticateToken, asyncHandler } from "../middleware/auth";

const router = Router();

router.get("/", asyncHandler(PostController.getPosts));
router.post("/", authenticateToken, asyncHandler(PostController.createPost));
router.put("/:id", authenticateToken, asyncHandler(PostController.updatePost));
router.delete("/:id", authenticateToken, asyncHandler(PostController.deletePost));

router.post("/:id/like", authenticateToken, asyncHandler(PostController.likePost));
router.post("/:id/click", asyncHandler(PostController.clickPost));
router.get("/:id/comments", asyncHandler(PostController.getComments));
router.post("/:id/comments", authenticateToken, asyncHandler(PostController.createComment));
router.post("/:id/report", authenticateToken, asyncHandler(PostController.reportPost));

export default router;
