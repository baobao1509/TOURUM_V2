import { Router } from "express";
import authRoutes from "./authRoutes";
import postRoutes from "./postRoutes";
import userRoutes from "./userRoutes";
import adminRoutes from "./adminRoutes";
import aiRoutes from "./aiRoutes";
import paymentRoutes from "./paymentRoutes";
import tagRoutes from "./tagRoutes";
import uploadRoutes from "./uploadRoutes";
import notificationRoutes from "./notificationRoutes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/posts", postRoutes);
router.use("/users", userRoutes);
router.use("/admin", adminRoutes);
router.use("/ai", aiRoutes);
router.use("/payments", paymentRoutes);
router.use("/tags", tagRoutes);
router.use("/upload", uploadRoutes);
router.use("/notifications", notificationRoutes);

export default router;
