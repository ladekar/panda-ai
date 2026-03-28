import { describe, it, expect } from "vitest";
import { PandaAgent } from "../agents/pandaAgent";
import { PandaCompanion } from "../companion/pandaCompanion";
import type { IAIService } from "../services/aiInterface";

class MockAI implements IAIService {
  async query(prompt: string) {
    if (prompt.includes("Agentic planner")) {
      return { text: "1. Research\n2. Build\n3. Deploy" };
    }
    if (prompt.includes("BABT AI Companion")) {
      return { text: "Use cron and webhooks." };
    }
    return { text: "fallback" };
  }
}

describe("Panda AI", () => {
  const ai = new MockAI();

  it("PandaAgent plan", async () => {
    const plan = await new PandaAgent(ai).plan("job finder");
    expect(plan).toContain("1. Research");
  });

  it("PandaCompanion chat", async () => {
    const response = await new PandaCompanion(ai).chat("automate job alerts");
    expect(response).toContain("cron");
  });
});
