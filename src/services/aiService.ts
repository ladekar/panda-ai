import dotenv from "dotenv";
import OpenAI from "openai";
import { IAIService, AIResponse } from "./aiInterface";

dotenv.config();

export class AIService implements IAIService {
  private client: OpenAI;

  constructor(apiKey = process.env.OPENAI_API_KEY || "") {
    if (!apiKey) throw new Error("OPENAI_API_KEY is required");
    this.client = new OpenAI({ apiKey });
  }

  async query(prompt: string): Promise<AIResponse> {
    const res = await this.client.responses.create({
      model: "gpt-4.1-mini",
      input: prompt
    });

    const output =
      typeof (res as any).output_text === "string"
        ? (res as any).output_text
        : Array.isArray((res as any).output)
        ? (res as any).output
            .map((item: any) =>
              typeof item === "string"
                ? item
                : typeof item?.content === "string"
                ? item.content
                : ""
            )
            .join("")
        : "";
    return { text: output.trim() || `Panda AI fallback for "${prompt}"` };
  }
}
