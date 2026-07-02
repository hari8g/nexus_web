import { LLMChatMessage, LLMFIMMessage, ModelListParams, OllamaModelResponse, OnError, OnFinalMessage, OnText } from '@nexus/shared-types';
import { ChatMode, ModelSelectionOptions, OverridesOfModel, ProviderName, SettingsOfProvider } from '@nexus/shared-types';
import type { InternalToolInfo } from '@nexus/shared-types';
type InternalCommonMessageParams = {
    onText: OnText;
    onFinalMessage: OnFinalMessage;
    onError: OnError;
    providerName: ProviderName;
    settingsOfProvider: SettingsOfProvider;
    modelSelectionOptions: ModelSelectionOptions | undefined;
    overridesOfModel: OverridesOfModel | undefined;
    modelName: string;
    _setAborter: (aborter: () => void) => void;
};
type SendChatParams_Internal = InternalCommonMessageParams & {
    messages: LLMChatMessage[];
    separateSystemMessage: string | undefined;
    volatileSystemMessage?: string;
    threadId?: string;
    chatMode: ChatMode | null;
    mcpTools: InternalToolInfo[] | undefined;
    enablePromptCache?: boolean;
};
type SendFIMParams_Internal = InternalCommonMessageParams & {
    messages: LLMFIMMessage;
    separateSystemMessage: string | undefined;
};
export type ListParams_Internal<ModelResponse> = ModelListParams<ModelResponse>;
export declare const sendLLMMessageToProviderImplementation: {
    anthropic: {
        sendChat: ({ messages, providerName, onText, onFinalMessage, onError, settingsOfProvider, modelSelectionOptions, overridesOfModel, modelName: modelName_, _setAborter, separateSystemMessage, volatileSystemMessage, chatMode, mcpTools, enablePromptCache }: SendChatParams_Internal) => Promise<void>;
        sendFIM: null;
        list: null;
    };
    openAI: {
        sendChat: (params: SendChatParams_Internal) => Promise<void>;
        sendFIM: null;
        list: null;
    };
    xAI: {
        sendChat: (params: SendChatParams_Internal) => Promise<void>;
        sendFIM: null;
        list: null;
    };
    gemini: {
        sendChat: (params: SendChatParams_Internal) => Promise<void>;
        sendFIM: null;
        list: null;
    };
    mistral: {
        sendChat: (params: SendChatParams_Internal) => Promise<void>;
        sendFIM: (params: SendFIMParams_Internal) => void;
        list: null;
    };
    ollama: {
        sendChat: (params: SendChatParams_Internal) => Promise<void>;
        sendFIM: ({ messages, onFinalMessage, onError, settingsOfProvider, modelName, _setAborter }: SendFIMParams_Internal) => void;
        list: ({ onSuccess: onSuccess_, onError: onError_, settingsOfProvider }: ListParams_Internal<OllamaModelResponse>) => Promise<void>;
    };
    openAICompatible: {
        sendChat: (params: SendChatParams_Internal) => Promise<void>;
        sendFIM: (params: SendFIMParams_Internal) => Promise<void>;
        list: null;
    };
    openRouter: {
        sendChat: (params: SendChatParams_Internal) => Promise<void>;
        sendFIM: (params: SendFIMParams_Internal) => Promise<void>;
        list: null;
    };
    vLLM: {
        sendChat: (params: SendChatParams_Internal) => Promise<void>;
        sendFIM: (params: SendFIMParams_Internal) => Promise<void>;
        list: (params: ListParams_Internal<any>) => Promise<void>;
    };
    deepseek: {
        sendChat: (params: SendChatParams_Internal) => Promise<void>;
        sendFIM: null;
        list: null;
    };
    groq: {
        sendChat: (params: SendChatParams_Internal) => Promise<void>;
        sendFIM: null;
        list: null;
    };
    lmStudio: {
        sendChat: (params: SendChatParams_Internal) => Promise<void>;
        sendFIM: (params: SendFIMParams_Internal) => Promise<void>;
        list: (params: ListParams_Internal<any>) => Promise<void>;
    };
    liteLLM: {
        sendChat: (params: SendChatParams_Internal) => Promise<void>;
        sendFIM: (params: SendFIMParams_Internal) => Promise<void>;
        list: null;
    };
    googleVertex: {
        sendChat: (params: SendChatParams_Internal) => Promise<void>;
        sendFIM: null;
        list: null;
    };
    microsoftAzure: {
        sendChat: (params: SendChatParams_Internal) => Promise<void>;
        sendFIM: null;
        list: null;
    };
    awsBedrock: {
        sendChat: (params: SendChatParams_Internal) => Promise<void>;
        sendFIM: null;
        list: null;
    };
};
export {};
//# sourceMappingURL=provider-impl.d.ts.map