/*--------------------------------------------------------------------------------------
 *  Copyright 2025 Glass Devtools, Inc. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE.txt for more information.
 *--------------------------------------------------------------------------------------*/
export const emptyAgentRunTokenTotals = () => ({
    turns: 0,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCacheReadTokens: 0,
    totalCacheWriteTokens: 0,
});
export const addUsageToRunTotals = (totals, usage) => {
    if (!usage) {
        return;
    }
    totals.turns += 1;
    totals.totalInputTokens += usage.inputTokens;
    totals.totalOutputTokens += usage.outputTokens;
    totals.totalCacheReadTokens += usage.cacheReadTokens;
    totals.totalCacheWriteTokens += usage.cacheWriteTokens ?? 0;
};
export const formatAgentRunTokenSummary = (totals) => {
    const cacheReadRatio = totals.totalInputTokens > 0
        ? totals.totalCacheReadTokens / totals.totalInputTokens
        : 0;
    return `[Trove agent token usage] turns=${totals.turns} input=${totals.totalInputTokens} output=${totals.totalOutputTokens} cache_read=${totals.totalCacheReadTokens} cache_read_ratio=${cacheReadRatio.toFixed(3)}`;
};
export const usageFromAnthropicResponse = (usage) => {
    if (!usage) {
        return undefined;
    }
    return {
        inputTokens: usage.input_tokens ?? 0,
        outputTokens: usage.output_tokens ?? 0,
        cacheReadTokens: usage.cache_read_input_tokens ?? 0,
        cacheWriteTokens: usage.cache_creation_input_tokens ?? 0,
    };
};
export const usageFromOpenAIResponse = (usage) => {
    if (!usage) {
        return undefined;
    }
    return {
        inputTokens: usage.prompt_tokens ?? 0,
        outputTokens: usage.completion_tokens ?? 0,
        cacheReadTokens: usage.prompt_tokens_details?.cached_tokens ?? 0,
    };
};
export const usageFromGeminiMetadata = (usageMetadata) => {
    if (!usageMetadata) {
        return undefined;
    }
    return {
        inputTokens: usageMetadata.promptTokenCount ?? 0,
        outputTokens: usageMetadata.candidatesTokenCount ?? 0,
        cacheReadTokens: usageMetadata.cachedContentTokenCount ?? 0,
    };
};
//# sourceMappingURL=llm-message-usage.js.map