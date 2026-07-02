import type { LLMGateway } from '@nexus/llm-gateway';
import type { RiafService } from '@nexus/waif';
import type { ChatThread, ToolName, NexusSettingsState } from '@nexus/shared-types';
import { type AgentDeliverySummary } from '@nexus/shared-types';
import { ToolsService } from './tools-service.js';
import { MessageConverter } from './message-converter.js';
import type { LlmMessageAdapter } from './llm-adapter.js';
import type { UsageMeteringService } from './usage-metering.js';
import { AgentDeliveryService } from './agent-delivery.js';
export type AgentStreamState = {
    type: 'idle';
} | {
    type: 'llm';
    requestId: string;
} | {
    type: 'tool';
    toolName: ToolName;
    toolId: string;
} | {
    type: 'awaiting_user';
    approvalType: 'edits' | 'terminal' | 'MCP tools';
};
export type AgentCallbacks = {
    onStateChange: (thread: ChatThread) => void;
    onStreamStateChange: (state: AgentStreamState) => void;
    onIdleStatusChange: (status: {
        title: string;
        detail?: string;
    } | null) => void;
    onDeliveryChange: (delivery: AgentDeliverySummary | null) => void;
    onError: (error: string) => void;
    onApprovalRequired: (toolName: ToolName, toolId: string, description: string) => Promise<void>;
};
export declare class AgentLoop {
    readonly id: string;
    private thread;
    private settings;
    private toolsService;
    private messageConverter;
    private llmAdapter;
    private callbacks;
    private riafService;
    private usageMetering;
    private deliveryService;
    private filesChangedThisRun;
    private currentRequestId;
    private isCancelled;
    private isRunningAgent;
    private interruptedWhenIdle;
    private streamPhase;
    private llmStreamInfo;
    private contextWasTrimmed;
    private toolInterrupt;
    private pendingToolApproval;
    private pendingApprovalType;
    private forceAgentPlanNextRun;
    private readonly toolErrMsgs;
    constructor(opts: {
        id?: string;
        thread?: ChatThread;
        settings: NexusSettingsState;
        llmGateway: LLMGateway;
        toolsService: ToolsService;
        messageConverter: MessageConverter;
        llmAdapter: LlmMessageAdapter;
        callbacks: AgentCallbacks;
        riafService?: RiafService;
        usageMetering?: UsageMeteringService;
        deliveryService: AgentDeliveryService;
    });
    get currentThread(): ChatThread;
    updateSettings(settings: NexusSettingsState): void;
    mergeWorkspaceRoots(paths: string[]): void;
    setWorkspaceRoot(rootPath: string): void;
    rewindToCheckpoint(checkpointIdx: number): Promise<void>;
    private _addUserCheckpoint;
    editUserMessage(messageIdx: number, content: string): Promise<void>;
    private _showError;
    sendMessage(content: string, stagingSelections?: unknown[], options?: {
        forceAgentPlan?: boolean;
    }): Promise<void>;
    cancel(): void;
    clearDelivery(): void;
    approvePendingTool(): Promise<void>;
    rejectPendingTool(): void;
    private _currentModelSelectionProps;
    private _appendMessage;
    private _editMessageAt;
    private _swapOutStreamingToolWithResult;
    private _updateLatestTool;
    private _setIdleStatus;
    private _setStreamStateLlm;
    private _setStreamStateTool;
    private _setStreamStateAwaitingUser;
    private _finishRun;
    private _trackFileChangeForDelivery;
    private _finalizeDeliveryAtEndOfRun;
    private _markPlanItemDone;
    private _skipRemainingPlanItems;
    private _completeRemainingPlanItems;
    private _rejectToolMessage;
    private _runToolCall;
    private _runReadOnlyToolBatch;
    private _runChatAgent;
}
//# sourceMappingURL=agent-loop.d.ts.map