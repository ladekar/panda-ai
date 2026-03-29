import { AIService } from "../services/aiService";

type ChatTurn = { role: "user" | "assistant"; text: string };

export class PandaUnified {
  private sessions = new Map<string, ChatTurn[]>();
  private maxTurnsPerSession = 16;

  constructor(private ai: AIService) {}

  private getSession(sessionId: string): ChatTurn[] {
    const existing = this.sessions.get(sessionId);
    if (existing) return existing;
    const created: ChatTurn[] = [];
    this.sessions.set(sessionId, created);
    return created;
  }

  private buildPrompt(message: string, history: ChatTurn[]): string {
    const historyText = history
      .slice(-this.maxTurnsPerSession)
      .map((turn) => `${turn.role.toUpperCase()}: ${turn.text}`)
      .join("\n");

    return [
      "You are Panda AI, a unified assistant for general tasks and coding help.",
      "Provide practical, accurate, concise answers.",
      "If user asks for code, provide runnable examples with short explanations.",
      "Use conversation context when useful.",
      historyText ? `Conversation so far:\n${historyText}` : "Conversation so far: (none)",
      `User message: ${message}`
    ].join("\n");
  }

  async chat(message: string, sessionId = "default") {
    const history = this.getSession(sessionId);
    const prompt = this.buildPrompt(message, history);

    const result = await this.ai.queryUnified(prompt);

    history.push({ role: "user", text: message });
    history.push({ role: "assistant", text: result.text });
    if (history.length > this.maxTurnsPerSession * 2) {
      history.splice(0, history.length - this.maxTurnsPerSession * 2);
    }

    return result;
  }

  async *chatStream(message: string, sessionId = "default", chunkSize = 42): AsyncGenerator<string> {
    const result = await this.chat(message, sessionId);
    const text = result.text || "";

    for (let i = 0; i < text.length; i += chunkSize) {
      yield text.slice(i, i + chunkSize);
    }
  }

  resetSession(sessionId = "default") {
    this.sessions.delete(sessionId);
  }
}
