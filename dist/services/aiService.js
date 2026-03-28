import dotenv from "dotenv";
import OpenAI from "openai";
dotenv.config();
export class AIService {
    constructor(apiKey = process.env.OPENAI_API_KEY || "") {
        if (!apiKey)
            throw new Error("OPENAI_API_KEY is required");
        this.client = new OpenAI({ apiKey });
    }
    async query(prompt) {
        const res = await this.client.responses.create({
            model: "gpt-4.1-mini",
            input: prompt
        });
        const output = typeof res.output_text === "string"
            ? res.output_text
            : Array.isArray(res.output)
                ? res.output
                    .map((item) => typeof item === "string"
                    ? item
                    : typeof item?.content === "string"
                        ? item.content
                        : "")
                    .join("")
                : "";
        return { text: output.trim() || `Panda AI fallback for "${prompt}"` };
    }
}
