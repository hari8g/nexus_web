import type { LLMGateway } from '@nexus/llm-gateway';
import type { ChatMessage, ChatMode, FeatureName, LLMChatMessage, LLMFIMMessage, ModelSelection, NexusSettingsState } from '@nexus/shared-types';
import type { RiafService } from '@nexus/waif';
import { DirectoryStrService } from './directory-str.js';
import { type RunContextBlocks, type SimpleLLMMessage } from './convert-to-llm.js';
export type MessageConverter = {
    buildRunContext(opts: {
        chatMode: ChatMode;
        modelSelection: ModelSelection | null;
    }): Promise<RunContextBlocks>;
    prepareLLMSimpleMessages(opts: {
        simpleMessages: SimpleLLMMessage[];
        systemMessage: string;
        modelSelection: ModelSelection | null;
        featureName: FeatureName;
    }): {
        messages: LLMChatMessage[];
        separateSystemMessage: string | undefined;
    };
    prepareLLMChatMessages(opts: {
        chatMessages: ChatMessage[];
        chatMode: ChatMode;
        modelSelection: ModelSelection | null;
        precomputedRunContext?: RunContextBlocks;
        agentTailHints?: string;
        forceAggressiveTrim?: boolean;
    }): Promise<{
        messages: LLMChatMessage[];
        separateSystemMessage: string | undefined;
        volatileSystemMessage: string | undefined;
        contextWasTrimmed: boolean;
    }>;
    prepareFIMMessage(opts: {
        messages: LLMFIMMessage;
    }): {
        prefix: string;
        suffix: string;
        stopTokens: string[];
    };
};
export type MessageConverterDeps = {
    getSettings: () => NexusSettingsState;
    riafService: RiafService;
    directoryStrService: DirectoryStrService;
    getWorkspaceRoots: () => string[];
    openedPaths?: string[];
    activeFilePath?: string | null;
    persistentTerminalIds?: string[];
    mcpTools?: unknown[];
};
export declare const createMessageConverter: (deps: MessageConverterDeps) => MessageConverter;
export type { LLMGateway };
//# sourceMappingURL=message-converter.d.ts.map