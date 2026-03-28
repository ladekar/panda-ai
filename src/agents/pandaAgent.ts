import { IAIService } from "../services/aiInterface";

export class PandaAgent {
  constructor(private ai: IAIService) {}

  async plan(task: string): Promise<string> {
    const prompt = `Agentic planner: create a 3-step plan for "${task}"`;
    const { text } = await this.ai.query(prompt);
    return text;
  }
}
