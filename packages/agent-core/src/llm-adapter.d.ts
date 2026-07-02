import type { LLMGateway, SendChatParams } from '@nexus/llm-gateway';
import type { ChatMode, LLMChatMessage, ModelSelection, ModelSelectionOptions, OnError, OnFinalMessage, OnText, OverridesOfModel } from '@nexus/shared-types';
export type SendLlmMessageParams = {
    messagesType: 'chatMessages';
    chatMode: ChatMode | null;
    messages: LLMChatMessage[];
    modelSelection: ModelSelection | null;
    modelSelectionOptions?: ModelSelectionOptions;
    overridesOfModel?: OverridesOfModel;
    separateSystemMessage?: string;
    volatileSystemMessage?: string;
    threadId?: string;
    logging?: {
        loggingName: string;
        loggingExtras?: Record<string, unknown>;
    };
    onText: OnText;
    onFinalMessage: OnFinalMessage;
    onError: OnError;
    onAbort?: () => void;
};
export type LlmMessageAdapter = {
    sendLLMMessage(params: SendLlmMessageParams): string | null;
    abort(requestId: string): void;
};
export declare const createLlmMessageAdapter: (gateway: LLMGateway, getSettingsOfProvider: () => SendChatParams["settingsOfProvider"]) => LlmMessageAdapter;
//# sourceMappingURL=llm-adapter.d.ts.map