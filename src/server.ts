import path from "path";
import { fileURLToPath } from "url";
import express, { Request, Response } from "express";
import dotenv from "dotenv";
import { AIService } from "./services/aiService.js";
import { PandaAgent } from "./agents/pandaAgent.js";
import { PandaCompanion } from "./companion/pandaCompanion.js";
import { PandaUnified } from "./companion/pandaUnified.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../.env") });

const app = express();
app.use(express.json());

// Serve the static web UI from /public
app.use(express.static(path.join(__dirname, "../public")));

const ai = new AIService();
const agent = new PandaAgent(ai);
const companion = new PandaCompanion(ai);
const panda = new PandaUnified(ai);

// ── Agent: create a plan for a task ────────────────────────────────────────
app.post("/api/agent/plan", async (req: Request, res: Response) => {
  const task: string = req.body?.task?.toString().trim() || "";
  if (!task) {
    res.status(400).json({ error: "task is required" });
    return;
  }
  try {
    const plan = await agent.plan(task);
    res.json({ plan });
  } catch (err: any) {
    console.error("Agent error:", err?.message || err);
    res.status(500).json({ error: "Agent failed to produce a plan" });
  }
});

// ── Companion: chat message ─────────────────────────────────────────────────
app.post("/api/companion/chat", async (req: Request, res: Response) => {
  const message: string = req.body?.message?.toString().trim() || "";
  if (!message) {
    res.status(400).json({ error: "message is required" });
    return;
  }
  try {
    const reply = await companion.chat(message);
    res.json({ reply });
  } catch (err: any) {
    console.error("Companion error:", err?.message || err);
    res.status(500).json({ error: "Companion failed to respond" });
  }
});

// ── Unified Panda AI: universal chat with automatic model failover ─────────
app.post("/api/panda/chat", async (req: Request, res: Response) => {
  const message: string = req.body?.message?.toString().trim() || "";
  const sessionId: string = req.body?.sessionId?.toString().trim() || "default";
  if (!message) {
    res.status(400).json({ error: "message is required" });
    return;
  }
  try {
    const result = await panda.chat(message, sessionId);
    res.json({
      reply: result.text,
      provider: result.provider,
      model: result.model,
      attempts: result.attempts || [],
      sessionId
    });
  } catch (err: any) {
    console.error("Panda AI error:", err?.message || err);
    res.status(500).json({ error: "Panda AI failed to respond" });
  }
});

// ── Unified Panda AI streaming response ─────────────────────────────────────
app.post("/api/panda/chat/stream", async (req: Request, res: Response) => {
  const message: string = req.body?.message?.toString().trim() || "";
  const sessionId: string = req.body?.sessionId?.toString().trim() || "default";
  if (!message) {
    res.status(400).json({ error: "message is required" });
    return;
  }

  try {
    const result = await panda.chat(message, sessionId);

    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const meta = {
      type: "meta",
      provider: result.provider || "unknown",
      model: result.model || "unknown",
      attempts: result.attempts || [],
      sessionId
    };
    res.write(JSON.stringify(meta) + "\n");

    const fullText = result.text || "";
    const chunkSize = 42;
    for (let i = 0; i < fullText.length; i += chunkSize) {
      const chunk = fullText.slice(i, i + chunkSize);
      res.write(JSON.stringify({ type: "chunk", chunk }) + "\n");
    }

    res.write(JSON.stringify({ type: "done" }) + "\n");
    res.end();
  } catch (err: any) {
    console.error("Panda AI stream error:", err?.message || err);
    res.status(500).json({ error: "Panda AI stream failed" });
  }
});

app.post("/api/panda/session/reset", (req: Request, res: Response) => {
  const sessionId: string = req.body?.sessionId?.toString().trim() || "default";
  panda.resetSession(sessionId);
  res.json({ ok: true, sessionId });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Panda AI Web UI running at http://localhost:${PORT}`);
});
