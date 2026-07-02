import type { ChatMode, InternalToolInfo, LLMChatMessage, LLMFIMMessage, ModelSelectionOptions, OverridesOfModel, ProcessedAttachment, ProviderName, RefreshableProviderName, SettingsOfProvider } from '@nexus/shared-types';
export type OnText = (text: string) => void;
export type OnFinalMessage = (params: {
    fullText: string;
    fullReasoning: string;
    toolCall?: import('@nexus/shared-types').RawToolCallObj;
    usage?: import('@nexus/shared-types').LLMMessageUsage;
}) => void;
export type OnError = (error: {
    message: string;
    fullError: Error | null;
}) => void;
export type SendChatParams = {
    messages: LLMChatMessage[];
    separateSystemMessage: string | undefined;
    volatileSystemMessage?: string;
    threadId?: string;
    chatMode: ChatMode | null;
    mcpTools?: InternalToolInfo[];
    enablePromptCache?: boolean;
    providerName: ProviderName;
    settingsOfProvider: SettingsOfProvider;
    modelName: string;
    modelSelectionOptions?: ModelSelectionOptions;
    overridesOfModel?: OverridesOfModel;
    onText: OnText;
    onFinalMessage: OnFinalMessage;
    onError: OnError;
};
export type SendFimParams = Omit<SendChatParams, 'messages' | 'chatMode' | 'mcpTools' | 'enablePromptCache' | 'volatileSystemMessage' | 'threadId'> & {
    messages: LLMFIMMessage;
    separateSystemMessage?: string;
};
export declare class LLMGateway {
    private activeAbort;
    sendChat(requestId: string, params: SendChatParams): Promise<void>;
    abort(requestId: string): void;
    listModels(requestId: string, providerName: RefreshableProviderName, settingsOfProvider: SettingsOfProvider, onSuccess: (models: string[]) => void, onError: (message: string) => void): Promise<void>;
}
export declare class FimGateway {
    private activeAbort;
    sendFim(requestId: string, params: SendFimParams): Promise<void>;
    abort(requestId: string): void;
    buildAttachmentSystemBlock(attachments: ProcessedAttachment[]): string;
}
//# sourceMappingURL=llm-gateway.d.ts.map