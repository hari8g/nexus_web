import { AnthropicReasoning, LLMChatMessage, RawToolParamsObj, ProviderName, ToolName } from '@nexus/shared-types';
export declare const EMPTY_MESSAGE = "(empty message)";
export type SimpleLLMMessage = {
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
    anthropicReasoning: AnthropicReasoning[] | null;
};
export declare const prepareMessages: (params: {
    messages: SimpleLLMMessage[];
    systemMessage: string;
    aiInstructions: string;
    supportsSystemMessage: false | "system-role" | "developer-role" | "separated";
    specialToolFormat: "openai-style" | "anthropic-style" | "gemini-style" | undefined;
    supportsAnthropicReasoning: boolean;
    contextWindow: number;
    reservedOutputTokenSpace: number | null | undefined;
    providerName: ProviderName;
    forceAggressiveTrim?: boolean;
}) => {
    messages: LLMChatMessage[];
    separateSystemMessage: string | undefined;
};
export type RunContextBlocks = {
    stableBlock: string;
    volatileBlock: string;
};
//# sourceMappingURL=convert-to-llm.d.ts.map