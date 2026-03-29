import dotenv from "dotenv";
import OpenAI from "openai";
import { IAIService, AIResponse } from "./aiInterface";

dotenv.config();

export class AIService implements IAIService {
  private client?: OpenAI;
  private deepseekClient?: OpenAI;
  private githubModelsClient?: OpenAI;

  private maxRetries = 3;
  private baseDelayMs = 500; // initial backoff

  private hfApiKey = process.env.HUGGINGFACE_API_KEY || "";
  private hfModel = process.env.HUGGINGFACE_MODEL || "gpt2"; // fallback HF model
  private chatgptModel = process.env.CHATGPT_MODEL || "gpt-4o";
  private openaiModel = process.env.OPENAI_MODEL || "gpt-4o-mini";
  private codexModel = process.env.CODEX_MODEL || "gpt-5-codex";

  private deepseekApiKey = process.env.DEEPSEEK_API_KEY || "";
  private deepseekModel = process.env.DEEPSEEK_MODEL || "deepseek-chat";

  private anthropicApiKey = process.env.ANTHROPIC_API_KEY || "";
  private anthropicModel = process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-latest";

  private githubToken = process.env.GITHUB_TOKEN || "";
  private githubModel = process.env.GITHUB_MODEL || "openai/gpt-4.1-mini";
  private githubModelsBaseUrl = process.env.GITHUB_MODELS_BASE_URL || "https://models.inference.ai.azure.com";

  constructor(apiKey = process.env.OPENAI_API_KEY || "") {
    if (apiKey) {
      this.client = new OpenAI({ apiKey });
    } else {
      console.warn("OPENAI_API_KEY not set — OpenAI will be skipped");
    }
    if (!this.hfApiKey) {
      console.info("HUGGINGFACE_API_KEY not set — Hugging Face fallback disabled");
    }
    if (this.deepseekApiKey) {
      this.deepseekClient = new OpenAI({
        apiKey: this.deepseekApiKey,
        baseURL: "https://api.deepseek.com"
      });
    }
    if (this.githubToken) {
      this.githubModelsClient = new OpenAI({
        apiKey: this.githubToken,
        baseURL: this.githubModelsBaseUrl
      });
    }
  }

  private async queryOpenAIWithClient(client: OpenAI | undefined, model: string, prompt: string): Promise<string | null> {
    if (!client) return null;
    let attempt = 0;
    while (attempt < this.maxRetries) {
      attempt += 1;
      try {
        const res = await client.chat.completions.create({
          model,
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
        console.error(`Model ${model} failed (giving up):`, err?.message || err);
        return null;
      }
    }
    return null;
  }

  private async queryOpenAI(prompt: string): Promise<string | null> {
    return this.queryOpenAIWithClient(this.client, this.openaiModel, prompt);
  }

  private async queryChatGPT(prompt: string): Promise<string | null> {
    return this.queryOpenAIWithClient(this.client, this.chatgptModel, prompt);
  }

  private async queryCodex(prompt: string): Promise<string | null> {
    return this.queryOpenAIWithClient(this.client, this.codexModel, prompt);
  }

  private async queryDeepSeek(prompt: string): Promise<string | null> {
    return this.queryOpenAIWithClient(this.deepseekClient, this.deepseekModel, prompt);
  }

  private async queryGitHubModels(prompt: string): Promise<string | null> {
    return this.queryOpenAIWithClient(this.githubModelsClient, this.githubModel, prompt);
  }

  private async queryAnthropic(prompt: string): Promise<string | null> {
    if (!this.anthropicApiKey) return null;
    try {
      const resp = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": this.anthropicApiKey,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json"
        },
        body: JSON.stringify({
          model: this.anthropicModel,
          max_tokens: 1024,
          messages: [{ role: "user", content: prompt }]
        })
      });

      if (!resp.ok) {
        console.warn(`Anthropic responded with ${resp.status}`);
        return null;
      }

      const data: any = await resp.json();
      const text = Array.isArray(data?.content)
        ? data.content.find((c: any) => c?.type === "text")?.text
        : null;
      return text ? text.trim() : null;
    } catch (err: any) {
      console.error("Anthropic error:", err?.message || err);
      return null;
    }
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

  private buildAttemptOrder(prompt: string): Array<{ id: string; run: () => Promise<string | null>; provider: string; model: string }> {
    const p = prompt.toLowerCase();
    const codingHint = /(code|bug|debug|typescript|python|javascript|refactor|algorithm|compile|test)/.test(p);

    const codingFirst = [
      { id: "openai-codex", run: () => this.queryCodex(prompt), provider: "openai", model: this.codexModel },
      { id: "chatgpt", run: () => this.queryChatGPT(prompt), provider: "openai", model: this.chatgptModel },
      { id: "deepseek", run: () => this.queryDeepSeek(prompt), provider: "deepseek", model: this.deepseekModel },
      { id: "github-models", run: () => this.queryGitHubModels(prompt), provider: "github-models", model: this.githubModel },
      { id: "openai", run: () => this.queryOpenAI(prompt), provider: "openai", model: this.openaiModel },
      { id: "anthropic", run: () => this.queryAnthropic(prompt), provider: "anthropic", model: this.anthropicModel },
      { id: "huggingface", run: () => this.queryHuggingFace(prompt), provider: "huggingface", model: this.hfModel }
    ];

    const generalFirst = [
      { id: "chatgpt", run: () => this.queryChatGPT(prompt), provider: "openai", model: this.chatgptModel },
      { id: "openai", run: () => this.queryOpenAI(prompt), provider: "openai", model: this.openaiModel },
      { id: "anthropic", run: () => this.queryAnthropic(prompt), provider: "anthropic", model: this.anthropicModel },
      { id: "github-models", run: () => this.queryGitHubModels(prompt), provider: "github-models", model: this.githubModel },
      { id: "deepseek", run: () => this.queryDeepSeek(prompt), provider: "deepseek", model: this.deepseekModel },
      { id: "openai-codex", run: () => this.queryCodex(prompt), provider: "openai", model: this.codexModel },
      { id: "huggingface", run: () => this.queryHuggingFace(prompt), provider: "huggingface", model: this.hfModel }
    ];

    return codingHint ? codingFirst : generalFirst;
  }

  async queryUnified(prompt: string): Promise<AIResponse> {
    const attempts: string[] = [];
    const order = this.buildAttemptOrder(prompt);

    for (const candidate of order) {
      attempts.push(`${candidate.provider}:${candidate.model}`);
      const text = await candidate.run();
      if (text) {
        return {
          text,
          provider: candidate.provider,
          model: candidate.model,
          attempts
        };
      }
    }

    const mock = await this.localMock(prompt);
    attempts.push("local:mock");
    return {
      text: mock,
      provider: "local",
      model: "mock",
      attempts
    };
  }

  async query(prompt: string): Promise<AIResponse> {
    return this.queryUnified(prompt);
  }
}
