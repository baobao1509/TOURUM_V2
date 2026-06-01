import { Router } from "express";
import { PaymentController } from "../controllers/paymentController";
import { authenticateToken, asyncHandler } from "../middleware/auth";

const router = Router();

router.post("/create-link", authenticateToken, asyncHandler(PaymentController.createLink));
router.post("/webhook", asyncHandler(PaymentController.webhook));
router.post("/verify", authenticateToken, asyncHandler(PaymentController.verifyPayment));

export default router;
