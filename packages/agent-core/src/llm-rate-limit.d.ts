type LLMErrorLike = {
    message: string;
    fullError: Error | null;
};
/** Per-provider agent input caps — keeps requests under common org TPM limits (e.g. Anthropic 30k/min). */
export declare const AGENT_INPUT_TOKEN_CAPS: Readonly<Record<string, number>>;
export declare const getAgentInputTokenCap: (providerName: string) => number | undefined;
export declare const recordProviderRateLimitHit: (providerName: string, error: LLMErrorLike, modelName?: string) => void;
export declare const getProviderRateLimitCooldownMs: (providerName: string, modelName?: string) => number;
export declare const clearProviderRateLimitCooldown: (providerName: string, modelName?: string) => void;
/** Parse retry-after (seconds) or Anthropic reset timestamp from error headers. */
export declare const parseRateLimitCooldownUntilMs: (error: LLMErrorLike) => number;
export declare const formatRateLimitCooldownMessage: (cooldownMs: number) => string;
export declare const isRateLimitLLMError: (error: LLMErrorLike) => boolean;
export declare const isContextOverflowLLMError: (error: LLMErrorLike) => boolean;
export declare const isStreamStallLLMError: (error: LLMErrorLike) => boolean;
export declare const isFatalLLMError: (error: LLMErrorLike) => boolean;
/** Max retries for generic LLM errors vs rate-limit errors. */
export declare const getMaxLLMRetryAttempts: (error: LLMErrorLike) => number;
export declare const shouldForceAggressiveTrimOnRetry: (error: LLMErrorLike) => boolean;
/** Prefer provider retry-after header; otherwise exponential backoff for rate limits. */
export declare const getLLMRetryDelayMs: (error: LLMErrorLike, attempt: number, defaultDelayMs: number) => number;
export {};
//# sourceMappingURL=llm-rate-limit.d.ts.map