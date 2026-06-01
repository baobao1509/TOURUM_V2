import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { User } from "../models";
import { JWT_SECRET } from "../config";
import { redisService } from "../services/redisService";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
  };
  token?: string;
  file?: any;
}

export const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export const authenticateToken = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.sendStatus(401);

  try {
    const isActive = await redisService.get(`jwt:access:${token}`);
    if (!isActive) {
      console.log(`[Redis Session] 🛑 Access token rejected: Session expired or logged out.`);
      return res.status(401).json({ error: "Session expired or logged out." });
    }
  } catch (err: any) {
    console.error(`[Redis Session] ⚠️ Redis error checking access token (continuing with local verification):`, err.message || err);
  }

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.sendStatus(403);
    if (user && user.isRefresh) {
      console.log(`[Redis Session] 🛑 Rejecting refresh token on access-token-required route.`);
      return res.status(401).json({ error: "Invalid token type." });
    }
    req.user = user;
    req.token = token;
    next();
  });
};


export const isAdmin = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  if (!req.user) return res.sendStatus(401);
  const user = await User.findById(req.user.id);
  if (!user || !user.isAdmin) return res.status(403).json({ error: "Unauthorized: Admin access required" });
  next();
};

export const isStaffOrAdmin = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  if (!req.user) return res.sendStatus(401);
  const user = await User.findById(req.user.id);
  if (!user || (!user.isAdmin && !user.isStaff)) {
    return res.status(403).json({ error: "Unauthorized: Staff or Admin access required" });
  }
  next();
};
