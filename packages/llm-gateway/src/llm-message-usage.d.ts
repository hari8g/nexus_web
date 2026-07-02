/** Normalized token usage from any LLM provider path. */
export type LLMMessageUsage = {
    inputTokens: number;
    outputTokens: number;
    /** Anthropic cache_read_input_tokens, OpenAI cached_tokens, Gemini cachedContentTokenCount */
    cacheReadTokens: number;
    /** Anthropic cache_creation_input_tokens only */
    cacheWriteTokens?: number;
};
export type AgentRunTokenTotals = {
    turns: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    totalCacheReadTokens: number;
    totalCacheWriteTokens: number;
};
export declare const emptyAgentRunTokenTotals: () => AgentRunTokenTotals;
export declare const addUsageToRunTotals: (totals: AgentRunTokenTotals, usage: LLMMessageUsage | undefined) => void;
export declare const formatAgentRunTokenSummary: (totals: AgentRunTokenTotals) => string;
type AnthropicUsage = {
    input_tokens?: number | null;
    output_tokens?: number | null;
    cache_creation_input_tokens?: number | null;
    cache_read_input_tokens?: number | null;
};
type OpenAIUsage = {
    prompt_tokens?: number;
    completion_tokens?: number;
    prompt_tokens_details?: {
        cached_tokens?: number;
    };
};
type GeminiUsageMetadata = {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    cachedContentTokenCount?: number;
};
export declare const usageFromAnthropicResponse: (usage: AnthropicUsage | null | undefined) => LLMMessageUsage | undefined;
export declare const usageFromOpenAIResponse: (usage: OpenAIUsage | null | undefined) => LLMMessageUsage | undefined;
export declare const usageFromGeminiMetadata: (usageMetadata: GeminiUsageMetadata | null | undefined) => LLMMessageUsage | undefined;
export {};
//# sourceMappingURL=llm-message-usage.d.ts.map