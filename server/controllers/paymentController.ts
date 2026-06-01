import { Request, Response } from "express";
import { PaymentService } from "../services/paymentService";
import { UserService } from "../services/userService";
import { AuthenticatedRequest } from "../middleware/auth";

export class PaymentController {
  static async createLink(req: AuthenticatedRequest, res: Response) {
    if (!req.user) return res.sendStatus(401);
    
    const user = await UserService.getUserProfile(req.user.id);
    if (!user) return res.status(404).json({ error: "User not found" });

    const domain = `${req.protocol}://${req.get('host')}`;
    
    try {
      const paymentLinkRes = await PaymentService.createPaymentLink(String(user.id || user._id), user.displayName, domain);
      res.json(paymentLinkRes);
    } catch (err: any) {
      console.error("PayOS Error:", err);
      res.status(500).json({ error: "Failed to create payment link: " + (err.message || 'Unknown error') });
    }
  }

  static async webhook(req: Request, res: Response) {
    console.log("PayOS Webhook received in Controller:", req.body);
    
    try {
      const result = await PaymentService.handleWebhook(req.body);
      console.log('Payment verified successfully via webhook helper:', result);
      res.json({ status: "ok" });
    } catch (error: any) {
      console.error('Invalid PayOS webhook signature or data:', error);
      res.status(400).json({ error: "Invalid webhook: " + (error.message || 'Verification failed') });
    }
  }

  static async verifyPayment(req: AuthenticatedRequest, res: Response) {
    if (!req.user) return res.sendStatus(401);
    const { orderCode } = req.body;
    if (!orderCode) return res.status(400).json({ error: "Order code required" });

    try {
      const result = await PaymentService.verifyPayment(req.user.id, orderCode);
      res.json(result);
    } catch (err: any) {
      console.error("Manual verification failed:", err);
      res.status(500).json({ error: "Verification failed: " + (err.message || "Unknown error") });
    }
  }
}
