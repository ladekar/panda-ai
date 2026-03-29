export type AIResponse = {
  text: string;
  provider?: string;
  model?: string;
  attempts?: string[];
};

export interface IAIService {
  query(prompt: string): Promise<AIResponse>;
}
