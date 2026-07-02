/*--------------------------------------------------------------------------------------
 *  Copyright 2025 Glass Devtools, Inc. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE.txt for more information.
 *--------------------------------------------------------------------------------------*/
export const isAnthropicRoutedModel = (providerName, modelName) => {
    const lower = modelName.toLowerCase();
    if (!lower.includes('claude')) {
        return false;
    }
    return providerName === 'openRouter'
        || providerName === 'awsBedrock'
        || providerName === 'liteLLM'
        || providerName === 'microsoftAzure';
};
/** OpenRouter/Bedrock Claude over the OpenAI wire format needs system content blocks with cache_control. */
export const applyRoutedAnthropicPromptCache = (messages, separateSystemMessage, enablePromptCache, providerName, modelName, volatileSystemMessage) => {
    if (!enablePromptCache || !isAnthropicRoutedModel(providerName, modelName)) {
        return messages;
    }
    const result = [...messages];
    const cacheBlock = (text) => ([{
            type: 'text',
            text,
            cache_control: { type: 'ephemeral', ttl: '1h' },
        }]);
    if (separateSystemMessage || volatileSystemMessage) {
        const content = [];
        if (separateSystemMessage) {
            content.push(...cacheBlock(separateSystemMessage));
        }
        if (volatileSystemMessage) {
            content.push({ type: 'text', text: volatileSystemMessage });
        }
        result.unshift({ role: 'system', content });
        return result;
    }
    if (result[0]?.role === 'system' && typeof result[0].content === 'string') {
        result[0] = { role: 'system', content: cacheBlock(result[0].content) };
    }
    return result;
};
//# sourceMappingURL=prompt-cache.js.map