/*--------------------------------------------------------------------------------------
 *  Copyright 2025 Glass Devtools, Inc. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE.txt for more information.
 *--------------------------------------------------------------------------------------*/
/** Anthropic beta header for extended max_tokens (up to 128k output). */
export const ANTHROPIC_EXTENDED_OUTPUT_BETA = 'output-128k-2025-02-19';
/** Agent edit_file / rewrite_file payloads often exceed the default 8k output cap. */
export const AGENT_ANTHROPIC_OUTPUT_TOKENS = 32_768;
export const getEffectiveMaxOutputTokens = (providerName, chatMode, baseMaxTokens) => {
    const base = baseMaxTokens ?? 4_096;
    if (chatMode === 'agent' && providerName === 'anthropic') {
        return Math.max(base, AGENT_ANTHROPIC_OUTPUT_TOKENS);
    }
    return base;
};
export const getAnthropicBetaHeaders = (opts) => {
    const betas = [];
    if (opts.chatMode === 'agent') {
        betas.push(ANTHROPIC_EXTENDED_OUTPUT_BETA);
    }
    return betas.length ? betas.join(',') : undefined;
};
/** True when the model likely hit max_tokens before finishing tool JSON. */
export const isLikelyOutputTruncated = (outputTokens, maxOutputTokens) => {
    if (!outputTokens || !maxOutputTokens) {
        return false;
    }
    return outputTokens >= maxOutputTokens - 32;
};
//# sourceMappingURL=agent-output-token-limits.js.map