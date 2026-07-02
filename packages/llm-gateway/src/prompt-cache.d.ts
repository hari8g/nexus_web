import { ProviderName } from '@nexus/shared-types';
export declare const isAnthropicRoutedModel: (providerName: ProviderName, modelName: string) => boolean;
type OpenAIWireMessage = {
    role: string;
    content?: unknown;
};
/** OpenRouter/Bedrock Claude over the OpenAI wire format needs system content blocks with cache_control. */
export declare const applyRoutedAnthropicPromptCache: (messages: OpenAIWireMessage[], separateSystemMessage: string | undefined, enablePromptCache: boolean, providerName: ProviderName, modelName: string, volatileSystemMessage?: string) => OpenAIWireMessage[];
export {};
//# sourceMappingURL=prompt-cache.d.ts.map