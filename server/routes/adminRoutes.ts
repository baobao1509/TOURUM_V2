import { Router } from "express";
import { AdminController } from "../controllers/adminController";
import { authenticateToken, isAdmin, isStaffOrAdmin, asyncHandler } from "../middleware/auth";

const router = Router();

// Staff / Admin operations
router.get("/reports", authenticateToken, isStaffOrAdmin, asyncHandler(AdminController.getReports));
router.delete("/reports/:id/dismiss", authenticateToken, isStaffOrAdmin, asyncHandler(AdminController.dismissReport));
router.get("/posts", authenticateToken, isStaffOrAdmin, asyncHandler(AdminController.getAdminPosts));
router.put("/posts/:id/approve", authenticateToken, isStaffOrAdmin, asyncHandler(AdminController.approvePost));

// Admin only operations
router.get("/users", authenticateToken, isAdmin, asyncHandler(AdminController.getUsers));
router.post("/users", authenticateToken, isAdmin, asyncHandler(AdminController.createUser));
router.put("/users/:id", authenticateToken, isAdmin, asyncHandler(AdminController.updateUser));
router.put("/users/:id/role", authenticateToken, isAdmin, asyncHandler(AdminController.updateUserRole));
router.delete("/users/:id", authenticateToken, isAdmin, asyncHandler(AdminController.deleteUserAndPosts));

export default router;
