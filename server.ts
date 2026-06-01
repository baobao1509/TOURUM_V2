import express, { Request, Response, NextFunction } from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import mongoose from "mongoose";
import cors from "cors";
import { MONGODB_URI } from "./server/config";
import apiRouter from "./server/routes/index";
import { QueueWorker } from "./server/services/queueService";
import { NotificationService } from "./server/services/notificationService";

const PORT = 3000;

async function startServer() {
  const app = express();

  // Database Connection
  if (!process.env.MONGODB_URI) {
    console.error("❌ ERROR: MONGODB_URI environment variable is missing!");
    console.log("Please add MONGODB_URI to your Secrets in the AI Studio Settings menu.");
  }

  try {
    mongoose.set('strictQuery', false);
    mongoose.set('toJSON', { virtuals: true });
    mongoose.set('toObject', { virtuals: true });
    
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      bufferCommands: true,
    });
    console.log("✅ Connected to MongoDB Atlas via Refactored Config");
    
    // Boot up the Queue background consumer group
    QueueWorker.init();
  } catch (err) {
    console.error("❌ MongoDB Connection Error:", err);
  }

  // Middleware
  app.use(cors());
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ extended: true, limit: "50mb" }));

  // Check DB Connection Middleware for API
  app.use("/api", (req, res, next) => {
    if (req.path === '/health') return next();
    
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ 
        error: "Database connection is not ready. Please add your MONGODB_URI to the Secrets panel in AI Studio settings." 
      });
    }
    next();
  });

  // Health check should work even if DB is down
  app.get("/api/health", (req, res) => {
    res.json({ 
      status: mongoose.connection.readyState === 1 ? "connected" : "error",
      database: mongoose.connection.readyState === 1 ? "OK" : "Disconnected",
      message: "Tourum API Health Check"
    });
  });

  // Mount modularized API routes
  app.use("/api", apiRouter);

  // Global Error Handler for API
  app.use("/api/*", (err: any, req: Request, res: Response, next: NextFunction) => {
    console.error("API Error:", err);
    res.status(err.status || 500).json({ 
      error: err.message || "Internal Server Error",
      code: err.code || "SERVER_ERROR"
    });
  });

  // 404 for API routes
  app.use("/api/*", (req, res) => {
    res.status(404).json({ error: "API Route not found" });
  });

  // Global Error Handler for non-API / generic errors
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api')) {
      console.error("API Error:", err);
      return res.status(err.status || 500).json({ 
        error: err.message || "Internal Server Error" 
      });
    }
    next(err);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get(/^(?!\/api).*/, (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const httpServer = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Tourum server running on http://localhost:${PORT}`);
  });

  NotificationService.init(httpServer);
}

startServer();
