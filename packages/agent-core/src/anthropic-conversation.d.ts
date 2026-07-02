import { AnthropicLLMChatMessage, OpenAILLMChatMessage } from '@nexus/shared-types';
import { ToolName } from '@nexus/shared-types';
import { RawToolParamsObj } from '@nexus/shared-types';
export declare const EMPTY_ANTHROPIC_CONTINUATION = "(continue)";
type SimpleLLMMessage = {
    role: 'tool';
    content: string;
    id: string;
    name: ToolName;
    rawParams: RawToolParamsObj;
} | {
    role: 'user';
    content: string;
} | {
    role: 'assistant';
    content: string;
    anthropicReasoning: unknown;
};
type AnthropicOrOpenAILLMMessage = AnthropicLLMChatMessage | OpenAILLMChatMessage;
/** Anthropic requires the final message to be role=user (no assistant prefill on most models). */
export declare const ensureAnthropicConversationEndsWithUser: (messages: AnthropicOrOpenAILLMMessage[]) => void;
/** Append agent hints without ending on an assistant message (Anthropic prefill error). */
export declare const appendAgentTailHintsToMessages: (messages: SimpleLLMMessage[], hints: string | undefined) => void;
export {};
//# sourceMappingURL=anthropic-conversation.d.ts.map