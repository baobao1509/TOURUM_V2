import { GoogleGenAI } from "@google/genai";

export class AIService {
  static async explainTravelText(text: string, lang: string = 'English') {
    const prompt = `You are a travel expert. Explain/translate this travel-related text into ${lang}: "${text}". Keep it concise, helpful, and formatted as markdown.`;
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

    if (!apiKey) {
      throw new Error("Gemini API key is not configured. Please add GEMINI_API_KEY to your Secrets in Settings.");
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });

    const resultText = response.text;
    if (!resultText) {
      throw new Error("Empty response from AI");
    }

    return resultText;
  }
}
