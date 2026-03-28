export type AIResponse = { text: string };

export interface IAIService {
  query(prompt: string): Promise<AIResponse>;
}
