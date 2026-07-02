import { v4 as uuidv4 } from 'uuid';
export const createLlmMessageAdapter = (gateway, getSettingsOfProvider) => {
    return {
        sendLLMMessage(params) {
            if (!params.modelSelection)
                return null;
            const requestId = uuidv4();
            const { providerName, modelName } = params.modelSelection;
            void gateway.sendChat(requestId, {
                messages: params.messages,
                separateSystemMessage: params.separateSystemMessage,
                volatileSystemMessage: params.volatileSystemMessage,
                threadId: params.threadId,
                chatMode: params.chatMode,
                providerName,
                modelName,
                settingsOfProvider: getSettingsOfProvider(),
                modelSelectionOptions: params.modelSelectionOptions,
                overridesOfModel: params.overridesOfModel,
                onText: (text) => params.onText({ fullText: text, fullReasoning: '', toolCall: undefined }),
                onFinalMessage: (p) => params.onFinalMessage({
                    fullText: p.fullText,
                    fullReasoning: p.fullReasoning,
                    toolCall: p.toolCall,
                    anthropicReasoning: null,
                    usage: p.usage,
                }),
                onError: params.onError,
            });
            return requestId;
        },
        abort(requestId) {
            gateway.abort(requestId);
        },
    };
};
//# sourceMappingURL=llm-adapter.js.map