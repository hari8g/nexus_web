import { displayInfoOfProviderName } from '@nexus/shared-types';
import { sendLLMMessageToProviderImplementation } from './provider-impl.js';
export class LLMGateway {
    activeAbort = new Map();
    async sendChat(requestId, params) {
        const onText = ({ fullText }) => params.onText(fullText);
        const onFinalMessage = (p) => params.onFinalMessage({
            fullText: p.fullText,
            fullReasoning: p.fullReasoning,
            toolCall: p.toolCall,
            usage: p.usage,
        });
        const onError = (p) => params.onError(p);
        let aborter = null;
        const _setAborter = (fn) => {
            aborter = fn;
            this.activeAbort.set(requestId, fn);
        };
        try {
            const implementation = sendLLMMessageToProviderImplementation[params.providerName];
            if (!implementation?.sendChat) {
                onError({ message: `Error: Provider "${params.providerName}" not recognized.`, fullError: null });
                return;
            }
            await implementation.sendChat({
                messages: params.messages,
                onText,
                onFinalMessage,
                onError,
                settingsOfProvider: params.settingsOfProvider,
                modelSelectionOptions: params.modelSelectionOptions,
                overridesOfModel: params.overridesOfModel,
                modelName: params.modelName,
                _setAborter,
                providerName: params.providerName,
                separateSystemMessage: params.separateSystemMessage,
                volatileSystemMessage: params.volatileSystemMessage,
                threadId: params.threadId,
                chatMode: params.chatMode,
                mcpTools: params.mcpTools,
                enablePromptCache: params.enablePromptCache ?? false,
            });
        }
        catch (error) {
            if (error instanceof Error) {
                onError({ message: error.message, fullError: error });
            }
            else {
                onError({ message: `Unexpected error in LLMGateway: ${error}`, fullError: null });
            }
        }
        finally {
            this.activeAbort.delete(requestId);
            void aborter;
        }
    }
    abort(requestId) {
        const fn = this.activeAbort.get(requestId);
        if (fn) {
            try {
                fn();
            }
            catch {
                // aborter may throw on abort — swallow
            }
            this.activeAbort.delete(requestId);
        }
    }
    async listModels(requestId, providerName, settingsOfProvider, onSuccess, onError) {
        const implementation = sendLLMMessageToProviderImplementation[providerName];
        if (!implementation?.list) {
            onError(`Provider "${providerName}" does not support model listing.`);
            return;
        }
        try {
            await new Promise((resolve) => {
                const listFn = implementation.list;
                if (!listFn) {
                    onError(`Provider "${providerName}" does not support model listing.`);
                    resolve();
                    return;
                }
                listFn({
                    providerName,
                    settingsOfProvider,
                    onSuccess: ({ models }) => {
                        onSuccess(models.map((m) => ('name' in m ? m.name : m.id)));
                        resolve();
                    },
                    onError: ({ error }) => {
                        onError(typeof error === 'string' ? error : `${error}`);
                        resolve();
                    },
                });
            });
        }
        finally {
            this.activeAbort.delete(requestId);
        }
    }
}
export class FimGateway {
    activeAbort = new Map();
    async sendFim(requestId, params) {
        const onText = () => { };
        const onFinalMessage = (p) => params.onFinalMessage({
            fullText: p.fullText,
            fullReasoning: p.fullReasoning,
            usage: p.usage,
        });
        const onError = (p) => {
            let message = p.message;
            if (message === 'TypeError: fetch failed') {
                message = `Failed to fetch from ${displayInfoOfProviderName(params.providerName).title}. Check your endpoint settings or ensure the local provider is running.`;
            }
            params.onError({ message, fullError: p.fullError });
        };
        let aborter = null;
        const _setAborter = (fn) => {
            aborter = fn;
            this.activeAbort.set(requestId, fn);
        };
        try {
            const implementation = sendLLMMessageToProviderImplementation[params.providerName];
            if (!implementation?.sendFIM) {
                onError({
                    message: `Error running autocomplete with ${params.providerName} - ${params.modelName}.`,
                    fullError: null,
                });
                return;
            }
            await implementation.sendFIM({
                messages: params.messages,
                onText,
                onFinalMessage,
                onError,
                settingsOfProvider: params.settingsOfProvider,
                modelSelectionOptions: params.modelSelectionOptions,
                overridesOfModel: params.overridesOfModel,
                modelName: params.modelName,
                _setAborter,
                providerName: params.providerName,
                separateSystemMessage: params.separateSystemMessage,
            });
        }
        catch (error) {
            if (error instanceof Error) {
                onError({ message: error.message, fullError: error });
            }
            else {
                onError({ message: `Unexpected error in FimGateway: ${error}`, fullError: null });
            }
        }
        finally {
            this.activeAbort.delete(requestId);
            void aborter;
        }
    }
    abort(requestId) {
        const fn = this.activeAbort.get(requestId);
        if (fn) {
            try {
                fn();
            }
            catch {
                // swallow
            }
            this.activeAbort.delete(requestId);
        }
    }
    buildAttachmentSystemBlock(attachments) {
        if (attachments.length === 0)
            return '';
        const blocks = attachments.map(a => `<attachment name="${a.originalName}" type="${a.type}">\n${a.extractedText.slice(0, 8000)}\n</attachment>`);
        return `<attached_documents>\n${blocks.join('\n')}\n</attached_documents>`;
    }
}
//# sourceMappingURL=llm-gateway.js.map