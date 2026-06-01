import { Router } from "express";
import multer from "multer";
import { UploadController } from "../controllers/uploadController";
import { authenticateToken, asyncHandler } from "../middleware/auth";

const upload = multer({ storage: multer.memoryStorage() });
const router = Router();

router.post("/", authenticateToken, upload.single("image"), asyncHandler(UploadController.uploadImage));

export default router;
