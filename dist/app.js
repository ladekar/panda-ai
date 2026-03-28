import { AIService } from "./services/aiService.js";
import { PandaAgent } from "./agents/pandaAgent.js";
import { PandaCompanion } from "./companion/pandaCompanion.js";
async function main() {
    const ai = new AIService();
    const agent = new PandaAgent(ai);
    const companion = new PandaCompanion(ai);
    console.log("Agent plan:\n", await agent.plan("build a job finder prototype"));
    console.log("\nCompanion reply:\n", await companion.chat("How can I automate job alerts?"));
}
main().catch((err) => {
    console.error("Fatal error", err);
    process.exit(1);
});
