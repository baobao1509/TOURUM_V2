import { Response } from "express";
import { AIService } from "../services/aiService";
import { UserService } from "../services/userService";
import { AuthenticatedRequest } from "../middleware/auth";

export class AIController {
  static async explainText(req: AuthenticatedRequest, res: Response) {
    if (!req.user) return res.sendStatus(401);
    
    const user = await UserService.getUserProfile(req.user.id);
    if (!user || (!user.isAdmin && !user.isVIP)) {
      return res.status(403).json({ error: "Access restricted to VIP members and Admins." });
    }

    const { text, lang } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ error: "No text provided to explain." });
    }

    try {
      const result = await AIService.explainTravelText(text, lang);
      res.json({ result });
    } catch (apiErr: any) {
      console.error("Gemini API Error Detail:", apiErr);
      
      if (apiErr.status === 400 && apiErr.message?.includes('API key not valid')) {
        return res.status(500).json({ 
          error: "Your GEMINI_API_KEY seems to be invalid. Please check your AI Studio secrets." 
        });
      }

      res.status(500).json({ 
        error: "AI Service is temporarily unavailable. Error: " + (apiErr.message || "Unknown error") 
      });
    }
  }
}
