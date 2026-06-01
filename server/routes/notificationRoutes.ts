import { Router } from "express";
import { authenticateToken, asyncHandler } from "../middleware/auth";
import { NotificationService } from "../services/notificationService";

const router = Router();

// Retrieve notifications for authenticated user
router.get("/", authenticateToken, asyncHandler(async (req: any, res) => {
  const userId = req.user.id || req.user._id;
  const notifications = await NotificationService.getNotificationsForUser(userId);
  res.json(notifications);
}));

// Mark all notifications as read
router.put("/read-all", authenticateToken, asyncHandler(async (req: any, res) => {
  const userId = req.user.id || req.user._id;
  await NotificationService.markAllAsRead(userId);
  res.json({ success: true, message: "All notifications marked as read." });
}));

// Mark a single notification as read
router.put("/:id/read", authenticateToken, asyncHandler(async (req: any, res) => {
  const { id } = req.params;
  const userId = req.user.id || req.user._id;
  const notification = await NotificationService.markAsRead(id, userId);
  if (!notification) {
    return res.status(404).json({ error: "Notification not found or access denied." });
  }
  res.json(notification);
}));

export default router;
