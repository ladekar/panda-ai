import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── helpers ────────────────────────────────────────────────────────────────

function makeQuotaError() {
  const err: any = new Error("insufficient_quota");
  err.status = 429;
  err.code = "insufficient_quota";
  err.error = { code: "insufficient_quota" };
  return err;
}

function makeOtherError() {
  return new Error("Internal server error");
}

// ─── AIService fallback chain tests ──────────────────────────────────────────

describe("AIService fallback chain", () => {
  // We use dynamic import so env vars can be set before the module loads.
  let AIService: any;

  beforeEach(async () => {
    vi.resetModules();
    vi.unstubAllEnvs();
    // Re-import fresh class each test
    const mod = await import("../services/aiService");
    AIService = mod.AIService;
  });

  // ── 1. OpenAI succeeds ──────────────────────────────────────────────────
  it("returns OpenAI result when it succeeds", async () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test");

    const svc = new AIService("sk-test");

    // Replace private method directly via casting
    (svc as any).queryOpenAI = vi.fn().mockResolvedValue("OpenAI result");
    (svc as any).queryHuggingFace = vi.fn().mockResolvedValue(null);

    const result = await svc.query("hello");
    expect(result.text).toBe("OpenAI result");
    expect((svc as any).queryHuggingFace).not.toHaveBeenCalled();
  });

  // ── 2. OpenAI fails → HF succeeds ──────────────────────────────────────
  it("falls back to Hugging Face when OpenAI returns null", async () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test");
    vi.stubEnv("HUGGINGFACE_API_KEY", "hf-test");

    const svc = new AIService("sk-test");

    (svc as any).queryOpenAI = vi.fn().mockResolvedValue(null);
    (svc as any).queryHuggingFace = vi.fn().mockResolvedValue("HF result");

    const result = await svc.query("hello");
    expect(result.text).toBe("HF result");
    expect((svc as any).queryOpenAI).toHaveBeenCalledOnce();
    expect((svc as any).queryHuggingFace).toHaveBeenCalledOnce();
  });

  // ── 3. OpenAI + HF fail → mock fallback ────────────────────────────────
  it("falls back to local mock when both OpenAI and HF return null", async () => {
    const svc = new AIService("");

    (svc as any).queryOpenAI = vi.fn().mockResolvedValue(null);
    (svc as any).queryHuggingFace = vi.fn().mockResolvedValue(null);

    const result = await svc.query("test prompt");
    expect(result.text).toContain("Local fallback response");
    expect(result.text).toContain("test prompt");
  });

  // ── 4. Quota error returns null (not throw) ─────────────────────────────
  it("queryOpenAI returns null after quota errors (does not throw)", async () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test");

    const svc = new AIService("sk-test");

    // Patch the client's responses.create to always throw quota error
    (svc as any).client = {
      responses: {
        create: vi.fn().mockRejectedValue(makeQuotaError())
      }
    };

    const result = await (svc as any).queryOpenAI("any");
    expect(result).toBeNull();
  });

  // ── 5. Non-quota error also returns null (gives up gracefully) ──────────
  it("queryOpenAI returns null on non-quota error", async () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test");

    const svc = new AIService("sk-test");

    (svc as any).client = {
      responses: {
        create: vi.fn().mockRejectedValue(makeOtherError())
      }
    };

    const result = await (svc as any).queryOpenAI("any");
    expect(result).toBeNull();
  });

  // ── 6. No API keys → local mock immediately ─────────────────────────────
  it("goes straight to local mock when no keys are configured", async () => {
    vi.unstubAllEnvs();

    const svc = new AIService("");
    const result = await svc.query("ping");
    expect(result.text).toContain("Local fallback response");
  });
});
