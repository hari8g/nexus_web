import type { ChatMode } from '@nexus/shared-types';
/** Anthropic beta header for extended max_tokens (up to 128k output). */
export declare const ANTHROPIC_EXTENDED_OUTPUT_BETA = "output-128k-2025-02-19";
/** Agent edit_file / rewrite_file payloads often exceed the default 8k output cap. */
export declare const AGENT_ANTHROPIC_OUTPUT_TOKENS = 32768;
export declare const getEffectiveMaxOutputTokens: (providerName: string, chatMode: ChatMode | null | undefined, baseMaxTokens: number | null | undefined) => number;
export declare const getAnthropicBetaHeaders: (opts: {
    enablePromptCache: boolean;
    chatMode: ChatMode | null | undefined;
}) => string | undefined;
/** True when the model likely hit max_tokens before finishing tool JSON. */
export declare const isLikelyOutputTruncated: (outputTokens: number | undefined, maxOutputTokens: number) => boolean;
//# sourceMappingURL=agent-output-token-limits.d.ts.map