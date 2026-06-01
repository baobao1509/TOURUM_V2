import { EventEmitter } from "events";
import nodemailer from "nodemailer";
import { Kafka, Producer, Consumer } from "kafkajs";
import { redisService } from "./redisService";
// Message interface representing the payload structure, similar to a Kafka record
export interface QueueMessage {
  id: string;
  topic: string;
  timestamp: Date;
  payload: any;
}

// Message Broker supporting both In-Memory fallback and real Kafka
class MessageBroker extends EventEmitter {
  private queues: Map<string, QueueMessage[]> = new Map();
  private kafkaProducer: Producer | null = null;
  private isKafkaActive = false;

  constructor() {
    super();
    // Default system topics
    this.queues.set("registration_topic", []);
    this.queues.set("reset_password_topic", []);
  }

  public async initKafka() {
    const isKafkaEnabled = process.env.USE_KAFKA === "true" || !!process.env.KAFKA_BROKERS;
    if (!isKafkaEnabled) {
      console.log("[Broker-Kafka] ℹ️ Kafka is disabled. Using high-performance in-memory queue.");
      return;
    }

    try {
      const brokerList = (process.env.KAFKA_BROKERS || "localhost:9092").split(",");
      console.log(`[Broker-Kafka] ⚙️ Connecting to Kafka brokers: ${brokerList.join(", ")}`);
      
      const kafka = new Kafka({
        clientId: "tourum-app-producer",
        brokers: brokerList,
        retry: {
          retries: 5,
          initialRetryTime: 300,
        }
      });

      // 🛠️ ADMIN API: Verify and pre-create topics to solve the "UNKNOWN_TOPIC_OR_PARTITION" exception
      const admin = kafka.admin();
      await admin.connect();
      console.log("[Broker-Kafka] 🔨 Inspecting topic metadata on Kafka brokers...");
      
      const existingTopics = await admin.listTopics();
      const requiredTopics = ["registration_topic", "reset_password_topic"];
      const missingTopics = requiredTopics.filter(t => !existingTopics.includes(t));

      if (missingTopics.length > 0) {
        console.log(`[Broker-Kafka] 🚀 Creating missing topics: ${missingTopics.join(", ")}`);
        await admin.createTopics({
          topics: missingTopics.map(t => ({
            topic: t,
            numPartitions: 1,
            replicationFactor: 1,
          })),
        });
        console.log("[Broker-Kafka] 🎉 Created Kafka topics successfully!");
      }
      await admin.disconnect();

      this.kafkaProducer = kafka.producer();
      await this.kafkaProducer.connect();
      this.isKafkaActive = true;
      console.log("[Broker-Kafka] ✅ Kafka Producer connected and ready to dispatch tasks.");
    } catch (err: any) {
      console.error("[Broker-Kafka] ❌ Initialization failed. Falling back to in-memory queue. Exception details:", err.message || err);
      this.isKafkaActive = false;
    }
  }

  public isUsingKafka(): boolean {
    return this.isKafkaActive;
  }

  // Producer action to publish a message into a topic
  public async publish(topic: string, payload: any): Promise<void> {
    const messageId = `msg_${Math.random().toString(36).substring(2, 11)}`;
    const timestamp = new Date();

    if (this.isKafkaActive && this.kafkaProducer) {
      try {
        await this.kafkaProducer.send({
          topic,
          messages: [
            {
              key: messageId,
              value: JSON.stringify({
                id: messageId,
                topic,
                timestamp,
                payload,
              }),
            },
          ],
        });
        console.log(`[Broker-Kafka] 🚀 Dispatched message ID: ${messageId} to topic: "${topic}" via Kafka Producer.`);
        return;
      } catch (err: any) {
        console.error(`[Broker-Kafka] ⚠️ Fail-over triggered: Error publishing to Kafka (${err.message}). Buffering to memory...`);
      }
    }

    if (!this.queues.has(topic)) {
      this.queues.set(topic, []);
    }

    const message: QueueMessage = {
      id: messageId,
      topic,
      timestamp,
      payload,
    };

    const partition = this.queues.get(topic);
    if (partition) {
      partition.push(message);
      console.log(`[Broker-Producer] 📥 Published message ID: ${messageId} to in-memory topic: "${topic}"`);
      this.emit(`new_message:${topic}`);
    }
  }

  // Retrieve the next message from a topic (FIFO queue behavior)
  public fetchNext(topic: string): QueueMessage | null {
    const partition = this.queues.get(topic);
    if (partition && partition.length > 0) {
      return partition.shift() || null;
    }
    return null;
  }
}

export const broker = new MessageBroker();

// Background Consumer Service (Active Worker Instance)
export class QueueWorker {
  private static kafkaConsumer: Consumer | null = null;

  static async init() {
    // Attempt Kafka bootstrap
    await broker.initKafka();

    console.log("==================================================");
    console.log("[Queue Worker] ⚡ Background Queue Consumer Group started successfully!");
    console.log(`[Queue Worker] 📡 ENGINE MODE: ${broker.isUsingKafka() ? "APACHE KAFKA CLUSTER" : "IN-MEMORY EVENT QUEUE"}`);
    console.log("[Queue Worker] 📡 Listening to topic: \"registration_topic\"...");
    console.log("[Queue Worker] 📡 Listening to topic: \"reset_password_topic\"...");
    console.log("==================================================");

    if (broker.isUsingKafka()) {
      try {
        const brokerList = (process.env.KAFKA_BROKERS || "localhost:9092").split(",");
        const kafka = new Kafka({
          clientId: "tourum-app-consumer",
          brokers: brokerList,
        });

        this.kafkaConsumer = kafka.consumer({ groupId: "tourum-consumer-group" });
        await this.kafkaConsumer.connect();
        
        await this.kafkaConsumer.subscribe({ topic: "registration_topic", fromBeginning: false });
        await this.kafkaConsumer.subscribe({ topic: "reset_password_topic", fromBeginning: false });

        await this.kafkaConsumer.run({
          eachMessage: async ({ topic, message }) => {
            const rawValue = message.value?.toString();
            if (!rawValue) return;

            try {
              const parsed = JSON.parse(rawValue);
              const queueMsg: QueueMessage = {
                id: parsed.id || message.key?.toString() || `k_${Date.now()}`,
                topic,
                timestamp: parsed.timestamp ? new Date(parsed.timestamp) : new Date(),
                payload: parsed.payload,
              };

              console.log(`[Queue Worker] 📬 Pulled task from Kafka [Topic: ${topic}] [Message ID: ${queueMsg.id}]`);
              if (topic === "registration_topic") {
                await this.dispatchRegistrationMail(queueMsg);
              } else if (topic === "reset_password_topic") {
                await this.dispatchResetPasswordMail(queueMsg);
              }
            } catch (err: any) {
              console.error(`[Queue Worker] ❌ Error decoding or processing message on ${topic}:`, err.message || err);
            }
          },
        });

        console.log("[Queue Worker] 📡 Apache Kafka consumer loop is running cleanly.");
      } catch (err: any) {
        console.error("[Queue Worker] ❌ Kafka Consumer setup crashed. Downgrading to in-memory subscription engine:", err.message || err);
        this.setupInMemorySubscription();
      }
    } else {
      this.setupInMemorySubscription();
    }
  }

  private static setupInMemorySubscription() {
    // Subscribe to new message notifications for "registration_topic"
    broker.on("new_message:registration_topic", () => {
      this.processRegistrationQueue();
    });

    // Subscribe to new message notifications for "reset_password_topic"
    broker.on("new_message:reset_password_topic", () => {
      this.processResetPasswordQueue();
    });
  }

  private static isProcessing = false;
  private static isProcessingReset = false;

  private static async getTransporter(): Promise<{ transporter: nodemailer.Transporter; sender: string }> {
    const host = process.env.SMTP_HOST;
    const port = process.env.SMTP_PORT;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    const from = process.env.SMTP_FROM || '"Tourum Travel" <noreply@tourum.com>';

    if (host && user && pass) {
      console.log("[Queue Worker] 🔑 Detected custom SMTP credentials in environment. Initializing user SMTP cluster...");
      const transporter = nodemailer.createTransport({
        host,
        port: Number(port || 587),
        secure: process.env.SMTP_SECURE === "true",
        auth: { user, pass },
      });
      return { transporter, sender: from };
    } else {
      console.log("[Queue Worker] 💡 No custom SMTP configured in environment. Provisioning dynamic test SMTP mailbox...");
      const testAccount = await nodemailer.createTestAccount();
      const transporter = nodemailer.createTransport({
        host: testAccount.smtp.host,
        port: testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
      return { transporter, sender: `"Tourum Travel [TEST]" <${testAccount.user}>` };
    }
  }

  // CORE MAIL DISPATCH ENGINE (REUSED BOTH BY KAFKA CONSUMER AND MEMORY FALLBACK ON DEMAND)
  private static async dispatchRegistrationMail(message: QueueMessage) {
    const { id, payload } = message;
    const { email, displayName, verificationToken } = payload;

    console.log(`[Queue Worker] 🚀 [Processing Task ${id}] Initializing nodemailer confirmation flow for: ${email}`);

    try {
      const { transporter, sender } = await this.getTransporter();

      const confirmationToken = verificationToken || (Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15));
      const appUrl = process.env.APP_URL || "https://ais-dev-kwlxy6r7p3dpjjb5ahvhtp-738065456547.asia-southeast1.run.app";
      const confirmationLink = `${appUrl}/api/auth/confirm-email?token=${confirmationToken}&email=${encodeURIComponent(email)}`;

      // Generate a 6-digit numeric OTP for account verification
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const otpExpirySeconds = 600; // 10 minutes Validity
      
      console.log(`[Queue Worker] 🔑 Generated OTP Code [${otp}] for [${email}] and saving to Redis with 10 minutes expiry.`);
      await redisService.set(`otp:${email}`, otp, otpExpirySeconds);

      const mailHtml = `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <title>Xác nhận Email | Tourum</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 0; }
      .wrapper { padding: 40px 20px; }
      .card { max-width: 500px; margin: 0 auto; background: #ffffff; border-radius: 20px; border: 1px solid #f1f5f9; padding: 40px; box-shadow: 0 4px 10px rgba(0, 0, 0, 0.02); }
      .logo { font-family: Georgia, serif; font-size: 24px; font-weight: 900; color: #000000; text-align: center; margin-bottom: 30px; letter-spacing: -0.5px; }
      .tag { display: inline-block; font-size: 9px; font-weight: bold; text-transform: uppercase; letter-spacing: 2px; color: #dc2626; margin-bottom: 12px; }
      .title { font-size: 22px; font-weight: 800; color: #000000; margin: 0 0 16px 0; line-height: 1.2; text-align: center; }
      .text { font-size: 14px; color: #4b5563; line-height: 1.6; margin: 0 0 24px 0; }
      .button-container { text-align: center; margin: 32px 0; }
      .button { display: inline-block; background-color: #000000; color: #ffffff !important; font-weight: bold; font-size: 11px; text-transform: uppercase; letter-spacing: 2px; text-decoration: none; padding: 14px 32px; border-radius: 9999px; transition: all 0.2s ease; }
      .button:hover { background-color: #dc2626; }
      .otp-box { text-align: center; background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 12px; padding: 20px; margin: 25px 0; }
      .otp-code { font-family: monospace; font-size: 32px; font-weight: 900; color: #dc2626; letter-spacing: 6px; margin: 8px 0; }
      .footer { text-align: center; font-size: 11px; color: #9ca3af; margin-top: 30px; border-top: 1px solid #f1f5f9; padding-top: 20px; }
    </style>
  </head>
  <body>
    <div class="wrapper">
      <div class="card">
        <div class="logo">Tourum</div>
        <div style="text-align: center;">
          <span class="tag">MEMBER SUCCESS</span>
          <h1 class="title">Xác Nhận Tài Khoản Của Bạn</h1>
        </div>
        <p class="text">
          Xin chào <strong>${displayName}</strong>,<br><br>
          Cảm ơn bạn đã tham gia <strong>Tourum</strong> - diễn đàn chia sẻ và trải nghiệm du lịch cao cấp. Để kích hoạt tài khoản của bạn, vui lòng sử dụng mã OTP xác thực có thời hạn 10 phút dưới đây:
        </p>

        <div class="otp-box">
          <div style="font-size: 11px; font-weight: bold; text-transform: uppercase; color: #64748b; letter-spacing: 1px;">Mã xác thực OTP tài khoản</div>
          <div class="otp-code">${otp}</div>
          <div style="font-size: 11px; color: #94a3b8;">Có hiệu lực trong vòng 10 phút</div>
        </div>

        <p class="text">
          Hoặc bạn cũng có thể bấm trực tiếp vào nút dưới đây để kích hoạt tài khoản tự động:
        </p>

        <div class="button-container">
          <a class="button" href="${confirmationLink}">Kích hoạt Journeys</a>
        </div>
        <p class="text" style="font-size: 12px; color: #9ca3af;">
          * Nếu nút trên không hoạt động, bạn có thể sao chép liên kết này và dán vào thanh địa chỉ trình duyệt:<br>
          <span style="word-break: break-all; color: #3b82f6;">${confirmationLink}</span>
        </p>
        <div class="footer">
          © 2026 Tourum. All Rights Reserved.
        </div>
      </div>
    </div>
  </body>
</html>
      `;

      const info = await transporter.sendMail({
        from: sender,
        to: email,
        subject: "Welcome to Tourum - Please Confirm Your Email! (Xác nhận tài khoản của bạn)",
        text: `Dear ${displayName}, please confirm your Tourum account by opening this link: ${confirmationLink}`,
        html: mailHtml,
      });

      console.log(`[Queue Worker] ✅ Mail successfully dispatched via nodemailer! Message ID: ${info.messageId}`);
      
      const previewUrl = nodemailer.getTestMessageUrl(info);
      if (previewUrl) {
        console.log(`
┌──────────────────────────────────────────────────────────┐
│   🔗 ELECTRONIC TEST INBOX RENDERED SUCCESSFULLY         │
├──────────────────────────────────────────────────────────┤
│ Mail Preview URL   : ${previewUrl}
└──────────────────────────────────────────────────────────┘
        `);
      }
    } catch (mailError: any) {
      console.error(`[Queue Worker] ❌ Failed to dispatch email for task ${id}:`, mailError.message || mailError);
    }
  }

  private static async dispatchResetPasswordMail(message: QueueMessage) {
    const { id, payload } = message;
    const { email, displayName, resetToken } = payload;

    console.log(`[Queue Worker] 🚀 [Processing Task ${id}] Initializing nodemailer password reset flow for: ${email}`);

    try {
      const { transporter, sender } = await this.getTransporter();
      const appUrl = process.env.APP_URL || "https://ais-dev-kwlxy6r7p3dpjjb5ahvhtp-738065456547.asia-southeast1.run.app";
      const resetLink = `${appUrl}/api/auth/reset-password?token=${resetToken}&email=${encodeURIComponent(email)}`;

      const mailHtml = `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <title>Đặt lại Mật khẩu | Tourum</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 0; }
      .wrapper { padding: 40px 20px; }
      .card { max-width: 500px; margin: 0 auto; background: #ffffff; border-radius: 20px; border: 1px solid #f1f5f9; padding: 40px; box-shadow: 0 4px 10px rgba(0, 0, 0, 0.02); }
      .logo { font-family: Georgia, serif; font-size: 24px; font-weight: 900; color: #000000; text-align: center; margin-bottom: 30px; letter-spacing: -0.5px; }
      .tag { display: inline-block; font-size: 9px; font-weight: bold; text-transform: uppercase; letter-spacing: 2px; color: #dc2626; margin-bottom: 12px; }
      .title { font-size: 22px; font-weight: 800; color: #000000; margin: 0 0 16px 0; line-height: 1.2; text-align: center; }
      .text { font-size: 14px; color: #4b5563; line-height: 1.6; margin: 0 0 24px 0; }
      .button-container { text-align: center; margin: 32px 0; }
      .button { display: inline-block; background-color: #000000; color: #ffffff !important; font-weight: bold; font-size: 11px; text-transform: uppercase; letter-spacing: 2px; text-decoration: none; padding: 14px 32px; border-radius: 9999px; transition: all 0.2s ease; }
      .button:hover { background-color: #dc2626; }
      .footer { text-align: center; font-size: 11px; color: #9ca3af; margin-top: 30px; border-top: 1px solid #f1f5f9; padding-top: 20px; }
    </style>
  </head>
  <body>
    <div class="wrapper">
      <div class="card">
        <div class="logo">Tourum</div>
        <div style="text-align: center;">
          <span class="tag">PASSWORD RECOVERY</span>
          <h1 class="title">Yêu Cầu Đặt Lại Mật Khẩu</h1>
        </div>
        <p class="text">
          Xin chào <strong>${displayName}</strong>,<br><br>
          Chúng tôi đã nhận được một yêu cầu đặt lại mật khẩu cho tài khoản Tourum của bạn. Để thiết lập mật khẩu mới, vui lòng nhấn vào nút liên kết dưới đây:
        </p>
        <div class="button-container">
          <a class="button" href="${resetLink}">Đặt lại mật khẩu</a>
        </div>
        <p class="text" style="font-size: 12px; color: #9ca3af;">
          * Liên kết này sẽ hết hạn trong vòng 1 giờ nữa. Nếu nút trên không hoạt động, bạn có thể sao chép liên kết này và dán vào trình duyệt:<br>
          <span style="word-break: break-all; color: #3b82f6;">${resetLink}</span>
        </p>
        <p class="text" style="font-size: 12px; color: #9ca3af;">
          If you did not request a password change, please ignore this email. Your password will remain completely secure.
        </p>
        <div class="footer">
          © 2026 Tourum. All Rights Reserved.
        </div>
      </div>
    </div>
  </body>
</html>
      `;

      const info = await transporter.sendMail({
        from: sender,
        to: email,
        subject: "Tourum Travel - Password Reset Request (Yêu cầu đặt lại mật khẩu)",
        text: `Dear ${displayName}, please reset your Tourum password by opening this link: ${resetLink}`,
        html: mailHtml,
      });

      console.log(`[Queue Worker] ✅ Password reset mail successfully dispatched! Message ID: ${info.messageId}`);
      const previewUrl = nodemailer.getTestMessageUrl(info);
      if (previewUrl) {
        console.log(`
┌──────────────────────────────────────────────────────────┐
│   🔗 ELECTRONIC TEST INBOX RENDERED SUCCESSFULLY         │
├──────────────────────────────────────────────────────────┤
│ Mail Preview URL   : ${previewUrl}
└──────────────────────────────────────────────────────────┘
        `);
      }
    } catch (mailError: any) {
      console.error(`[Queue Worker] ❌ Failed to dispatch password reset email for task ${id}:`, mailError.message || mailError);
    }
  }

  // Fallback in-memory active consumption loops
  private static async processRegistrationQueue() {
    if (this.isProcessing) return;
    this.isProcessing = true;

    while (true) {
      const message = broker.fetchNext("registration_topic");
      if (!message) {
        break;
      }
      await this.dispatchRegistrationMail(message);
    }

    this.isProcessing = false;
  }

  private static async processResetPasswordQueue() {
    if (this.isProcessingReset) return;
    this.isProcessingReset = true;

    while (true) {
      const message = broker.fetchNext("reset_password_topic");
      if (!message) {
        break;
      }
      await this.dispatchResetPasswordMail(message);
    }

    this.isProcessingReset = false;
  }
}

