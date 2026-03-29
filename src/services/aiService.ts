import dotenv from "dotenv";
import OpenAI from "openai";
import { IAIService, AIResponse } from "./aiInterface";

dotenv.config();

export class AIService implements IAIService {
  private client?: OpenAI;

  private maxRetries = 3;
  private baseDelayMs = 500; // initial backoff

  private hfApiKey = process.env.HUGGINGFACE_API_KEY || "";
  private hfModel = process.env.HUGGINGFACE_MODEL || "gpt2"; // fallback HF model

  constructor(apiKey = process.env.OPENAI_API_KEY || "") {
    if (apiKey) {
      this.client = new OpenAI({ apiKey });
    } else {
      console.warn("OPENAI_API_KEY not set — OpenAI will be skipped");
    }
    if (!this.hfApiKey) {
      console.info("HUGGINGFACE_API_KEY not set — Hugging Face fallback disabled");
    }
  }

  private async queryOpenAI(prompt: string): Promise<string | null> {
    if (!this.client) return null;
    let attempt = 0;
    while (attempt < this.maxRetries) {
      attempt += 1;
      try {
        const res = await this.client.chat.completions.create({
          model: "gpt-3.5-turbo",
          messages: [{ role: "user", content: prompt }]
        });

        const output = res.choices?.[0]?.message?.content || "";
        return output.trim();
      } catch (err: any) {
        const status = err?.status || err?.code || err?.error?.code;
        const isRateOrQuota = status === 429 || err?.code === "insufficient_quota" || status === "insufficient_quota";
        if (isRateOrQuota) {
          if (attempt >= this.maxRetries) {
            console.warn("OpenAI exhausted retries due to rate/quota");
            return null;
          }
          const delay = this.baseDelayMs * Math.pow(2, attempt - 1);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }

        // For other errors, log and give up on OpenAI
        console.error("OpenAI API error (giving up):", err?.message || err);
        return null;
      }
    }
    return null;
  }

  private async queryHuggingFace(prompt: string): Promise<string | null> {
    if (!this.hfApiKey) return null;
    try {
      const url = `https://api-inference.huggingface.co/models/${this.hfModel}`;
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.hfApiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ inputs: prompt })
      });

      if (!resp.ok) {
        console.warn(`Hugging Face responded with ${resp.status}`);
        return null;
      }

      const data = await resp.json();
      // HF can return array of generations or object with generated_text
      if (Array.isArray(data) && data.length > 0) {
        const first = data[0];
        if (first?.generated_text) return first.generated_text;
        if (typeof first === "string") return first;
        if (first?.text) return first.text;
      }
      if (data?.generated_text) return data.generated_text;
      if (typeof data === "string") return data;
      return null;
    } catch (err: any) {
      console.error("Hugging Face error:", err?.message || err);
      return null;
    }
  }

  private async localMock(prompt: string): Promise<string> {
    // Simple deterministic fallback for offline/dev use.
    return `Local fallback response — echo: ${prompt}`;
  }

  async query(prompt: string): Promise<AIResponse> {
    // 1) Try OpenAI
    const fromOpenAI = await this.queryOpenAI(prompt);
    if (fromOpenAI) return { text: fromOpenAI };

    // 2) Try Hugging Face
    const fromHF = await this.queryHuggingFace(prompt);
    if (fromHF) return { text: fromHF };

    // 3) Local/mock fallback
    const mock = await this.localMock(prompt);
    return { text: mock };
  }
}
