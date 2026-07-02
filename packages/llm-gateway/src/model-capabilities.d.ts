import { FeatureName, ModelSelectionOptions, OverridesOfModel, ProviderName } from '@nexus/shared-types';
export declare const defaultProviderSettings: {
    readonly anthropic: {
        readonly apiKey: "";
    };
    readonly openAI: {
        readonly apiKey: "";
    };
    readonly deepseek: {
        readonly apiKey: "";
    };
    readonly ollama: {
        readonly endpoint: "http://127.0.0.1:11434";
    };
    readonly vLLM: {
        readonly endpoint: "http://localhost:8000";
    };
    readonly openRouter: {
        readonly apiKey: "";
    };
    readonly openAICompatible: {
        readonly endpoint: "";
        readonly apiKey: "";
        readonly headersJSON: "{}";
    };
    readonly gemini: {
        readonly apiKey: "";
    };
    readonly groq: {
        readonly apiKey: "";
    };
    readonly xAI: {
        readonly apiKey: "";
    };
    readonly mistral: {
        readonly apiKey: "";
    };
    readonly lmStudio: {
        readonly endpoint: "http://localhost:1234";
    };
    readonly liteLLM: {
        readonly endpoint: "";
    };
    readonly googleVertex: {
        readonly region: "us-west2";
        readonly project: "";
    };
    readonly microsoftAzure: {
        readonly project: "";
        readonly apiKey: "";
        readonly azureApiVersion: "2024-05-01-preview";
    };
    readonly awsBedrock: {
        readonly apiKey: "";
        readonly region: "us-east-1";
        readonly endpoint: "";
    };
};
export declare const MAX_DEFAULT_MODELS = 4;
export declare const defaultModelsOfProvider: {
    readonly openAI: ["gpt-5.5", "gpt-5.4", "gpt-5.4-mini", "gpt-5.3-chat-latest"];
    readonly anthropic: ["claude-opus-4-8", "claude-sonnet-4-6", "claude-haiku-4-5", "claude-opus-4-7"];
    readonly xAI: ["grok-3", "grok-3-mini", "grok-3-fast", "grok-2"];
    readonly gemini: ["gemini-2.5-pro-preview-05-06", "gemini-2.5-flash-preview-04-17", "gemini-2.0-flash", "gemini-2.0-flash-lite"];
    readonly deepseek: ["deepseek-chat", "deepseek-reasoner"];
    readonly ollama: [];
    readonly vLLM: [];
    readonly lmStudio: [];
    readonly openRouter: ["anthropic/claude-sonnet-4", "anthropic/claude-opus-4", "anthropic/claude-3.7-sonnet", "anthropic/claude-3.5-sonnet", "openai/gpt-4o", "openai/gpt-4o-mini", "google/gemini-2.5-pro-preview", "google/gemini-2.0-flash-001", "meta-llama/llama-3.3-70b-instruct", "deepseek/deepseek-r1", "deepseek/deepseek-r1-zero:free", "mistralai/codestral-2501"];
    readonly groq: ["qwen-qwq-32b", "llama-3.3-70b-versatile", "llama-3.1-8b-instant"];
    readonly mistral: ["codestral-latest", "mistral-large-latest", "devstral-small-latest", "ministral-8b-latest"];
    readonly openAICompatible: [];
    readonly googleVertex: [];
    readonly microsoftAzure: [];
    readonly awsBedrock: [];
    readonly liteLLM: [];
};
export type VoidStaticModelInfo = {
    contextWindow: number;
    reservedOutputTokenSpace: number | null;
    supportsSystemMessage: false | 'system-role' | 'developer-role' | 'separated';
    specialToolFormat?: 'openai-style' | 'anthropic-style' | 'gemini-style';
    supportsFIM: boolean;
    additionalOpenAIPayload?: {
        [key: string]: string;
    };
    reasoningCapabilities: false | {
        readonly supportsReasoning: true;
        readonly canTurnOffReasoning: boolean;
        readonly canIOReasoning: boolean;
        readonly reasoningReservedOutputTokenSpace?: number;
        readonly reasoningSlider?: undefined | {
            type: 'budget_slider';
            min: number;
            max: number;
            default: number;
        } | {
            type: 'effort_slider';
            values: string[];
            default: string;
        };
        readonly openSourceThinkTags?: [string, string];
    };
    cost: {
        input: number;
        output: number;
        cache_read?: number;
        cache_write?: number;
    };
    downloadable: false | {
        sizeGb: number | 'not-known';
    };
};
export declare const modelOverrideKeys: readonly ["contextWindow", "reservedOutputTokenSpace", "supportsSystemMessage", "specialToolFormat", "supportsFIM", "reasoningCapabilities", "additionalOpenAIPayload"];
export type ModelOverrides = Pick<VoidStaticModelInfo, (typeof modelOverrideKeys)[number]>;
type ProviderReasoningIOSettings = {
    input?: {
        includeInPayload?: (reasoningState: SendableReasoningInfo) => null | {
            [key: string]: any;
        };
    };
    output?: {
        nameOfFieldInDelta?: string;
        needsManualParse?: undefined;
    } | {
        nameOfFieldInDelta?: undefined;
        needsManualParse?: true;
    };
};
export declare const ollamaRecommendedModels: ["qwen2.5-coder:1.5b", "llama3.1", "qwq", "deepseek-r1", "devstral:latest"];
export declare const getModelCapabilities: (providerName: ProviderName, modelName: string, overridesOfModel: OverridesOfModel | undefined) => VoidStaticModelInfo & ({
    modelName: string;
    recognizedModelName: string;
    isUnrecognizedModel: false;
} | {
    modelName: string;
    recognizedModelName?: undefined;
    isUnrecognizedModel: true;
});
export declare const getProviderCapabilities: (providerName: ProviderName) => {
    providerReasoningIOSettings: ProviderReasoningIOSettings | undefined;
};
export type SendableReasoningInfo = {
    type: 'budget_slider_value';
    isReasoningEnabled: true;
    reasoningBudget: number;
} | {
    type: 'effort_slider_value';
    isReasoningEnabled: true;
    reasoningEffort: string;
} | null;
export declare const getIsReasoningEnabledState: (featureName: FeatureName, providerName: ProviderName, modelName: string, modelSelectionOptions: ModelSelectionOptions | undefined, overridesOfModel: OverridesOfModel | undefined) => boolean;
export declare const getReservedOutputTokenSpace: (providerName: ProviderName, modelName: string, opts: {
    isReasoningEnabled: boolean;
    overridesOfModel: OverridesOfModel | undefined;
}) => number | null | undefined;
export declare const getSendableReasoningInfo: (featureName: FeatureName, providerName: ProviderName, modelName: string, modelSelectionOptions: ModelSelectionOptions | undefined, overridesOfModel: OverridesOfModel | undefined) => SendableReasoningInfo;
export {};
//# sourceMappingURL=model-capabilities.d.ts.map