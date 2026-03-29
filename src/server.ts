import path from "path";
import { fileURLToPath } from "url";
import express, { Request, Response } from "express";
import dotenv from "dotenv";
import { AIService } from "./services/aiService.js";
import { PandaAgent } from "./agents/pandaAgent.js";
import { PandaCompanion } from "./companion/pandaCompanion.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../.env") });

const app = express();
app.use(express.json());

// Serve the static web UI from /public
app.use(express.static(path.join(__dirname, "../public")));

const ai = new AIService();
const agent = new PandaAgent(ai);
const companion = new PandaCompanion(ai);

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

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Panda AI Web UI running at http://localhost:${PORT}`);
});
