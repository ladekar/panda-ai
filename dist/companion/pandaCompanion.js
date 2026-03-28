export class PandaCompanion {
    constructor(ai) {
        this.ai = ai;
    }
    async chat(message) {
        const prompt = `BABT AI Companion: answer conversationally to "${message}"`;
        const { text } = await this.ai.query(prompt);
        return text;
    }
}
