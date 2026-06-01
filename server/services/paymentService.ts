import { User, Payment } from "../models";
import { payos } from "../config";

export class PaymentService {
  static async createPaymentLink(userId: string, displayName: string, domain: string) {
    const orderCode = Number(String(Date.now()).slice(-6));
    const amount = 5000;

    const body = {
      orderCode,
      amount,
      description: `Tourum VIP-${displayName.slice(0, 5)}`,
      returnUrl: `${domain}/?payment=success&orderCode=${orderCode}`,
      cancelUrl: `${domain}/?payment=cancel&orderCode=${orderCode}`,
    };

    const paymentLinkRes = await payos.paymentRequests.create(body);

    await Payment.create({
      user: userId,
      orderCode,
      amount,
      status: 'PENDING'
    });

    return paymentLinkRes;
  }

  static async handleWebhook(body: any) {
    const webhookData = payos.webhooks.verify(body);
    const payment = await Payment.findOne({ orderCode: webhookData.orderCode });
    if (payment && payment.status !== 'PAID') {
      payment.status = 'PAID';
      await payment.save();

      await User.findByIdAndUpdate(payment.user, { isVIP: true });
    }
    return webhookData;
  }

  static async verifyPayment(userId: string, orderCode: string) {
    const paymentInfo = await payos.paymentRequests.get(orderCode);
    const payment = await Payment.findOne({ orderCode: Number(orderCode) });

    if (paymentInfo.status === "PAID") {
      if (payment && payment.status !== 'PAID') {
        payment.status = 'PAID';
        await payment.save();
      }
      await User.findByIdAndUpdate(userId, { isVIP: true });
      return { success: true };
    }
    return { success: false, status: paymentInfo.status };
  }
}
