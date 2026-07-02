import { ChatMessage } from '@nexus/shared-types';
import type { ChatMode } from '@nexus/shared-types';
export declare const CONTEXT_WINDOW_USE_RATIO = 0.85;
export declare const AGGRESSIVE_CONTEXT_WINDOW_USE_RATIO = 0.7;
/** Extra-tight ratio when agent hits provider TPM caps or retries after rate limit. */
export declare const TPM_CAP_CONTEXT_WINDOW_USE_RATIO = 0.55;
export declare const getAgentEffectiveContextWindow: (opts: {
    chatMode: ChatMode;
    providerName: string;
    contextWindow: number;
    forceAggressiveTrim?: boolean;
}) => number;
/** Fast token estimate — ~4 characters per token. */
export declare const estimateTokens: (text: string | null | undefined) => number;
export declare const estimateChatMessageTokens: (message: ChatMessage) => number;
export declare const estimateChatHistoryTokens: (opts: {
    chatMessages: ChatMessage[];
    systemMessage: string;
    aiInstructions: string;
}) => number;
/** Index from which the last two user turns (and everything after) are preserved. */
export declare const getProtectedTailStartIndex: (chatMessages: ChatMessage[]) => number;
/**
 * Remove oldest non-user, non-checkpoint messages from the prefix of history until
 * the estimated token count fits within contextWindow * 0.85.
 */
export declare const trimChatMessagesForContextWindow: (opts: {
    chatMessages: ChatMessage[];
    systemMessage: string;
    aiInstructions: string;
    contextWindow: number;
    forceAggressiveTrim?: boolean;
}) => {
    messages: ChatMessage[];
    contextWasTrimmed: boolean;
};
/** Drop tool messages that no longer have a preceding assistant in the same turn. */
export declare const sanitizeToolMessagePairing: (chatMessages: ChatMessage[]) => ChatMessage[];
//# sourceMappingURL=context-window-trim.d.ts.map