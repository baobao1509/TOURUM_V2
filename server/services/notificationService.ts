import { WebSocketServer, WebSocket } from "ws";
import { Notification } from "../models";

// In-memory map of active websockets by userId
const userSockets = new Map<string, Set<WebSocket>>();

export class NotificationService {
  private static wss: WebSocketServer | null = null;

  static init(server: any) {
    console.log("[WS] 📡 Initializing WebSocket Server on HTTP server...");
    this.wss = new WebSocketServer({ noServer: true });

    server.on("upgrade", (request: any, socket: any, head: any) => {
      const { pathname } = new URL(request.url, `http://${request.headers.host || "localhost"}`);
      if (pathname === "/" || pathname === "/ws") {
        this.wss?.handleUpgrade(request, socket, head, (ws) => {
          this.wss?.emit("connection", ws, request);
        });
      } else {
        // Let normal HTTP or Vite pass
      }
    });

    this.wss.on("connection", (ws: WebSocket) => {
      console.log("[WS] 🔌 Client connection established.");
      let identifiedUserId: string | null = null;

      ws.on("message", (message: string) => {
        try {
          const data = JSON.parse(message);
          if (data.type === "identify" && data.userId) {
            identifiedUserId = String(data.userId);
            if (!userSockets.has(identifiedUserId)) {
              userSockets.set(identifiedUserId, new Set());
            }
            userSockets.get(identifiedUserId)?.add(ws);
            console.log(`[WS] 🆔 User identified successfully: ${identifiedUserId}`);
            ws.send(JSON.stringify({ type: "ready", message: "Successfully identified." }));
          }
        } catch (err: any) {
          console.error("[WS] Error parsing client message:", err.message);
        }
      });

      ws.on("close", () => {
        console.log("[WS] 🚪 Client connection closed.");
        if (identifiedUserId && userSockets.has(identifiedUserId)) {
          const sockets = userSockets.get(identifiedUserId);
          sockets?.delete(ws);
          if (sockets?.size === 0) {
            userSockets.delete(identifiedUserId);
          }
        }
      });

      ws.on("error", (err) => {
        console.error("[WS] Client socket error:", err);
      });
    });
  }

  static async createAndSend(options: {
    recipient: string;
    sender?: string;
    type: "like" | "comment" | "approve";
    post?: string;
    content: string;
  }) {
    try {
      // 1. Save to database
      const dbNotification = new Notification({
        recipient: options.recipient,
        sender: options.sender || null,
        type: options.type,
        post: options.post || null,
        content: options.content,
        isRead: false,
      });
      await dbNotification.save();
      console.log(`[Notification] Saved to DB for ${options.recipient}: ${options.content}`);

      if (options.sender) {
        await dbNotification.populate("sender", "displayName photoURL");
      }

      // 2. Transmit via WebSockets
      const recipientId = String(options.recipient);
      const activeSockets = userSockets.get(recipientId);
      if (activeSockets && activeSockets.size > 0) {
        const payload = JSON.stringify({
          type: "notification",
          notification: {
            _id: dbNotification._id,
            id: dbNotification._id,
            type: dbNotification.type,
            content: dbNotification.content,
            isRead: dbNotification.isRead,
            createdAt: dbNotification.createdAt,
            post: dbNotification.post,
            sender: dbNotification.sender,
          }
        });
        console.log(`[WS] 📣 Broadcasting live notification to user ${recipientId}. Socket count: ${activeSockets.size}`);
        for (const socket of activeSockets) {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(payload);
          }
        }
      } else {
        console.log(`[WS] 📴 User ${recipientId} is offline. Saved to database for later retrieval.`);
      }

      return dbNotification;
    } catch (err: any) {
      console.error("[Notification] Error creating/sending notification:", err.message || err);
    }
  }

  static async getNotificationsForUser(userId: string) {
    return await Notification.find({ recipient: userId })
      .populate("sender", "displayName photoURL")
      .sort({ createdAt: -1 })
      .limit(50);
  }

  static async markAsRead(notificationId: string, userId: string) {
    return await Notification.findOneAndUpdate(
      { _id: notificationId, recipient: userId },
      { isRead: true },
      { new: true }
    );
  }

  static async markAllAsRead(userId: string) {
    await Notification.updateMany({ recipient: userId, isRead: false }, { isRead: true });
    return true;
  }
}
