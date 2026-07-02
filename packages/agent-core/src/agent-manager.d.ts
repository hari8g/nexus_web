import { AgentLoop, type AgentStreamState } from './agent-loop.js';
import type { NexusSettingsState, ChatThread, AgentDeliverySummary, WorkspaceProfile } from '@nexus/shared-types';
import type { LLMGateway } from '@nexus/llm-gateway';
import type { RiafService } from '@nexus/waif';
import { type PtyManager } from './tools-service.js';
import { type UsageMeteringService } from './usage-metering.js';
import { AgentDeliveryService, type AgentDeliveryDeps, type PtyRestartAdapter, type WorkspacePreviewAdapter } from './agent-delivery.js';
export type AgentStateSnapshot = {
    id: string;
    thread: ChatThread;
    streamState: AgentStreamState;
    idleStatus: {
        title: string;
        detail?: string;
    } | null;
    pendingApproval: {
        toolName: string;
        toolId: string;
        description: string;
    } | null;
    workspaceRoots: string[];
    delivery: AgentDeliverySummary | null;
};
export type AgentManagerCallbacks = {
    onAgentStateChange: (agentId: string, snapshot: AgentStateSnapshot) => void;
    onAgentDeliveryChange?: (agentId: string, delivery: AgentDeliverySummary | null) => void;
    onFileChanged?: (filePath: string, changeType: 'edit' | 'create' | 'delete', beforeContent?: string) => void;
};
export declare class AgentManager {
    private agents;
    private workspaceDeliveries;
    private llmGateway;
    private riafService;
    private ptyManager;
    private callbacks;
    private settings;
    private usageMetering;
    private previewAdapter?;
    private terminalAdapter?;
    private onDeliveryNotify?;
    constructor(opts: {
        llmGateway: LLMGateway;
        riafService: RiafService;
        ptyManager: PtyManager;
        callbacks: AgentManagerCallbacks;
        settings: NexusSettingsState;
        usageMetering?: UsageMeteringService;
        previewAdapter?: WorkspacePreviewAdapter;
        terminalAdapter?: PtyRestartAdapter;
        onDeliveryNotify?: AgentDeliveryDeps['onNotify'];
    });
    createAgent(opts: {
        workspaceRoots: string[];
    }): string;
    ensurePreviewLive(agentId: string): Promise<{
        opened: boolean;
        restartedServer: boolean;
    }>;
    resolveWorkspaceProfileForPreview(rootPath: string): Promise<WorkspaceProfile | null>;
    getOrCreateWorkspaceDelivery(rootPath: string, onChange?: AgentDeliveryDeps['onChange']): AgentDeliveryService;
    bootstrapWorkspacePreview(rootPath: string, sessionId: string, onChange?: AgentDeliveryDeps['onChange']): Promise<{
        opened: boolean;
        previewUrl?: string;
        profileFound: boolean;
    }>;
    clearDeliveryPendingDiffs(agentId: string): void;
    getAgent(id: string): AgentLoop | undefined;
    deleteAgent(id: string): void;
    updateSettings(settings: NexusSettingsState): void;
    mergeAgentWorkspaceRoots(agentId: string, paths: string[]): void;
    setAgentWorkspaceRoot(agentId: string, rootPath: string): void;
    rewindToCheckpoint(agentId: string, checkpointIdx: number): Promise<void>;
    editUserMessage(agentId: string, messageIdx: number, content: string): Promise<void>;
    private _notify;
}
//# sourceMappingURL=agent-manager.d.ts.map