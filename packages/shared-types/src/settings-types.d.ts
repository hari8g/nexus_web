import type { ToolApprovalType } from './tools-types.js';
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
export type NexusSettingsState = {
    readonly settingsOfProvider: SettingsOfProvider;
    readonly modelSelectionOfFeature: ModelSelectionOfFeature;
    readonly optionsOfModelSelection: OptionsOfModelSelection;
    readonly overridesOfModel: OverridesOfModel;
    readonly globalSettings: GlobalSettings;
    readonly mcpUserStateOfName: MCPUserStateOfName;
    readonly _modelOptions: ModelOption[];
};
export type ModelOption = {
    name: string;
    selection: ModelSelection;
};
type UnionOfKeys<T> = T extends T ? keyof T : never;
export type ProviderName = keyof typeof defaultProviderSettings;
export declare const providerNames: ProviderName[];
export declare const localProviderNames: ("ollama" | "vLLM" | "lmStudio")[];
export declare const nonlocalProviderNames: ("anthropic" | "openAI" | "deepseek" | "ollama" | "vLLM" | "openRouter" | "openAICompatible" | "gemini" | "groq" | "xAI" | "mistral" | "lmStudio" | "liteLLM" | "googleVertex" | "microsoftAzure" | "awsBedrock")[];
type CustomSettingName = UnionOfKeys<typeof defaultProviderSettings[ProviderName]>;
type CustomProviderSettings<providerName extends ProviderName> = {
    [k in CustomSettingName]: k extends keyof typeof defaultProviderSettings[providerName] ? string : undefined;
};
export declare const customSettingNamesOfProvider: (providerName: ProviderName) => CustomSettingName[];
export type NexusStatefulModelInfo = {
    modelName: string;
    type: 'default' | 'autodetected' | 'custom';
    isHidden: boolean;
};
type CommonProviderSettings = {
    _didFillInProviderSettings: boolean | undefined;
    models: NexusStatefulModelInfo[];
};
export type SettingsAtProvider<providerName extends ProviderName> = CustomProviderSettings<providerName> & CommonProviderSettings;
export type SettingsOfProvider = {
    [providerName in ProviderName]: SettingsAtProvider<providerName>;
};
export type SettingName = keyof SettingsAtProvider<ProviderName>;
type DisplayInfoForProviderName = {
    title: string;
    desc?: string;
};
export declare const displayInfoOfProviderName: (providerName: ProviderName) => DisplayInfoForProviderName;
export declare const subTextMdOfProviderName: (providerName: ProviderName) => string;
type DisplayInfo = {
    title: string;
    placeholder: string;
    isPasswordField?: boolean;
};
export declare const displayInfoOfSettingName: (providerName: ProviderName, settingName: SettingName) => DisplayInfo;
export declare const defaultSettingsOfProvider: SettingsOfProvider;
export type ModelSelection = {
    providerName: ProviderName;
    modelName: string;
};
export declare const modelSelectionsEqual: (m1: ModelSelection, m2: ModelSelection) => boolean;
/** Pick the first usable chat model from configured providers. */
export declare const inferDefaultChatModelSelection: (settingsOfProvider: SettingsOfProvider, preferredProvider?: ProviderName) => ModelSelection | null;
export declare const featureNames: readonly ["Chat", "Ctrl+K", "Autocomplete", "Apply", "SCM"];
export type ModelSelectionOfFeature = Record<(typeof featureNames)[number], ModelSelection | null>;
export type FeatureName = keyof ModelSelectionOfFeature;
export declare const displayInfoOfFeatureName: (featureName: FeatureName) => "Chat" | "Autocomplete" | "Apply" | "Quick Edit" | "Commit Message Generator";
export declare const refreshableProviderNames: ("ollama" | "vLLM" | "lmStudio")[];
export type RefreshableProviderName = typeof refreshableProviderNames[number];
export declare const hasDownloadButtonsOnModelsProviderNames: ["ollama"];
export declare const isProviderNameDisabled: (providerName: ProviderName, settingsState: NexusSettingsState) => false | "providerNotAutoDetected" | "notFilledIn" | "addModel";
export declare const isFeatureNameDisabled: (featureName: FeatureName, settingsState: NexusSettingsState) => false | "providerNotAutoDetected" | "notFilledIn" | "addModel" | "needToEnableModel" | "addProvider";
export type ChatMode = 'agent' | 'gather' | 'normal';
export type GlobalSettings = {
    autoRefreshModels: boolean;
    aiInstructions: string;
    enableAutocomplete: boolean;
    syncApplyToChat: boolean;
    syncSCMToChat: boolean;
    enableFastApply: boolean;
    chatMode: ChatMode;
    autoApprove: {
        [approvalType in ToolApprovalType]?: boolean;
    };
    showInlineSuggestions: boolean;
    includeToolLintErrors: boolean;
    isOnboardingComplete: boolean;
    disableSystemMessage: boolean;
    autoAcceptLLMChanges: boolean;
    enableAgentPlan: boolean;
    enableLightAgent: boolean;
    enablePromptCache: boolean;
    enableParallelReadBatching: boolean;
    enableWebSearch: boolean;
    webSearchApiKey: string;
    maxAgentIterations: number;
    maxReadOnlyCalls: number;
    maxConsecutiveToolFails: number;
    llmStreamStallTimeoutMs: number;
    enableAutocompleteCodebaseContext: boolean;
};
export declare const defaultGlobalSettings: GlobalSettings;
export type GlobalSettingName = keyof GlobalSettings;
export declare const globalSettingNames: GlobalSettingName[];
export type ModelSelectionOptions = {
    reasoningEnabled?: boolean;
    reasoningBudget?: number;
    reasoningEffort?: string;
};
export type OptionsOfModelSelection = {
    [featureName in FeatureName]: Partial<{
        [providerName in ProviderName]: {
            [modelName: string]: ModelSelectionOptions | undefined;
        };
    }>;
};
export type OverridesOfModel = {
    [providerName in ProviderName]: {
        [modelName: string]: Partial<ModelOverrides> | undefined;
    };
};
export declare const defaultOverridesOfModel: OverridesOfModel;
export interface MCPUserStateOfName {
    [serverName: string]: MCPUserState | undefined;
}
export interface MCPUserState {
    isOn: boolean;
}
export {};
//# sourceMappingURL=settings-types.d.ts.map