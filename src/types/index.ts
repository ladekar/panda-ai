export interface AgentConfig {
    id: string;
    name: string;
    capabilities: string[];
}

export interface CompanionResponse {
    message: string;
    timestamp: Date;
    userId: string;
}