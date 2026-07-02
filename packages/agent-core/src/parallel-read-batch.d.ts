import { RawToolCallObj, RawToolParamsObj } from '@nexus/shared-types';
import { BuiltinToolName, ToolName } from '@nexus/shared-types';
import { ChatMode, ModelSelection, ModelSelectionOptions, OverridesOfModel } from '@nexus/shared-types';
import type { MessageConverter } from './message-converter.js';
import type { LlmMessageAdapter } from './llm-adapter.js';
export declare const READ_ONLY_BATCH_TOOL_NAMES: ReadonlySet<BuiltinToolName>;
export declare const MAX_ADDITIONAL_READ_TOOLS = 4;
export declare const isReadOnlyBatchTool: (toolName: ToolName) => boolean;
export declare const toolCallDedupKey: (name: string, rawParams: RawToolParamsObj) => string;
export type ParsedDiscoveryToolCall = {
    name: BuiltinToolName;
    rawParams: RawToolParamsObj;
};
/** Parse discovery LLM output — one JSON tool call per line, or DONE. */
export declare const parseDiscoveryToolLines: (text: string) => ParsedDiscoveryToolCall[];
export declare const discoverAdditionalReadTools: (opts: {
    llmMessageService: LlmMessageAdapter;
    convertToLLMMessageService: MessageConverter;
    modelSelection: ModelSelection;
    modelSelectionOptions: ModelSelectionOptions | undefined;
    overridesOfModel: OverridesOfModel | undefined;
    chatMode: ChatMode;
    primaryToolCall: RawToolCallObj;
    recentMessages: {
        role: string;
        content?: string;
        displayContent?: string;
    }[];
    excludeKeys: Set<string>;
}) => Promise<RawToolCallObj[]>;
export declare const buildReadToolBatch: (primary: RawToolCallObj, additional: RawToolCallObj[]) => RawToolCallObj[];
//# sourceMappingURL=parallel-read-batch.d.ts.map