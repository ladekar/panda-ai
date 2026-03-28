import { IAIService } from "../services/aiInterface";

export class PandaCompanion {
  constructor(private ai: IAIService) {}

  async chat(message: string): Promise<string> {
    const prompt = `BABT AI Companion: answer conversationally to "${message}"`;
    const { text } = await this.ai.query(prompt);
    return text;
  }
}
