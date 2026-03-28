export class PandaAgent {
    constructor(ai) {
        this.ai = ai;
    }
    async plan(task) {
        const prompt = `Agentic planner: create a 3-step plan for "${task}"`;
        const { text } = await this.ai.query(prompt);
        return text;
    }
}
