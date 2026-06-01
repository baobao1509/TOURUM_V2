import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models";
import { JWT_SECRET } from "../config";
import { redisService } from "./redisService";

export class AuthService {
  static async registerUser(displayName: string, email: string, rawPassword: string, securityQuestion?: string, securityAnswer?: string) {
    const hashedPassword = await bcrypt.hash(rawPassword, 10);
    const hashedAnswer = securityAnswer ? await bcrypt.hash(securityAnswer.trim().toLowerCase(), 10) : undefined;
    const verificationToken = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    const user = new User({
      displayName,
      email,
      password: hashedPassword,
      securityQuestion: securityQuestion || 'What is your favorite travel destination?',
      securityAnswer: hashedAnswer,
      isVerified: false,
      verificationToken,
    });
    await user.save();
    return user;
  }

  static async verifySecurityAnswer(userId: string, rawAnswer: string) {
    const user = await User.findById(userId);
    if (!user || !user.securityAnswer) return false;
    return await bcrypt.compare(rawAnswer.trim().toLowerCase(), user.securityAnswer);
  }

  static async updatePassword(userId: string, newPassword: string) {
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    return await User.findByIdAndUpdate(userId, { password: hashedPassword }, { new: true });
  }

  static async findUserByEmail(email: string) {
    return await User.findOne({ email });
  }

  static async findUserById(id: string) {
    return await User.findById(id);
  }

  static async verifyPassword(raw: string, hash: string) {
    return await bcrypt.compare(raw, hash);
  }

  static async generateTokenPair(userId: string, email: string) {
    const accessToken = jwt.sign({ id: userId, email, isRefresh: false }, JWT_SECRET, { expiresIn: '15m' });
    const refreshToken = jwt.sign({ id: userId, email, isRefresh: true }, JWT_SECRET, { expiresIn: '7d' });

    try {
      // Whitelist Access Token (TTL: 15 mins)
      await redisService.set(`jwt:access:${accessToken}`, userId, 15 * 60);
      // Whitelist Refresh Token (TTL: 7 days)
      await redisService.set(`jwt:refresh:${refreshToken}`, userId, 7 * 24 * 60 * 60);
      console.log(`[Redis Session] 💾 Access/Refresh tokens whitelisted in Redis for user ${userId}.`);
    } catch (err: any) {
      console.error(`[Redis Session] Error storing token pair in Redis:`, err.message || err);
    }
    return { accessToken, refreshToken };
  }
}
