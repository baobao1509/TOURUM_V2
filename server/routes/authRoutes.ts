import { Router } from "express";
import { AuthController } from "../controllers/authController";
import { authenticateToken, asyncHandler } from "../middleware/auth";

const router = Router();

router.post("/register", asyncHandler(AuthController.register));
router.post("/verify-otp", asyncHandler(AuthController.verifyOTP));
router.post("/login", asyncHandler(AuthController.login));
router.get("/confirm-email", asyncHandler(AuthController.confirmEmail));
router.get("/forgot-password/question", asyncHandler(AuthController.getSecurityQuestion));
router.post("/forgot-password/reset", asyncHandler(AuthController.verifyAnswerAndReset));
router.post("/forgot-password/request", asyncHandler(AuthController.requestPasswordReset));
router.get("/reset-password", asyncHandler(AuthController.renderResetPasswordPage));
router.post("/reset-password", asyncHandler(AuthController.executeResetPassword));
router.get("/me", authenticateToken, asyncHandler(AuthController.me));
router.post("/logout", authenticateToken, asyncHandler(AuthController.logout));
router.post("/refresh", asyncHandler(AuthController.refresh));

export default router;
