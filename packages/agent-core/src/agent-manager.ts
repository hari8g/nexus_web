import { AgentLoop, type AgentStreamState } from './agent-loop.js';
import type { NexusSettingsState, ChatThread, AgentDeliverySummary, WorkspaceProfile, RawMCPToolCall, InternalToolInfo, McpTrustLevel } from '@nexus/shared-types';
import type { LLMGateway } from '@nexus/llm-gateway';
import type { RiafService } from '@nexus/waif';
import path from 'path';
import { ToolsService, type PtyManager } from './tools-service.js';
import { createMessageConverter } from './message-converter.js';
import { createLlmMessageAdapter } from './llm-adapter.js';
import { DirectoryStrService } from './directory-str.js';
import { createNoopUsageMetering, type UsageMeteringService } from './usage-metering.js';
import {
  AgentDeliveryService,
  type AgentDeliveryDeps,
  type PtyRestartAdapter,
  type WorkspacePreviewAdapter,
} from './agent-delivery.js';
import {
  canBootstrapPreview,
  inferDefaultPreviewUrl,
  readPackageJsonProfile,
} from './preview-bootstrap.js';

export type AgentStateSnapshot = {
  id: string;
  thread: ChatThread;
  streamState: AgentStreamState;
  idleStatus: { title: string; detail?: string } | null;
  pendingApproval: { toolName: string; toolId: string; description: string } | null;
  workspaceRoots: string[];
  delivery: AgentDeliverySummary | null;
};

export type AgentManagerCallbacks = {
  onAgentStateChange: (agentId: string, snapshot: AgentStateSnapshot) => void;
  onAgentDeliveryChange?: (agentId: string, delivery: AgentDeliverySummary | null) => void;
  onTurnComplete?: (agentId: string, thread: ChatThread) => void;
  onFileChanged?: (
    filePath: string,
    changeType: 'edit' | 'create' | 'delete',
    beforeContent?: string,
  ) => void;
};

type AgentRuntime = {
  loop: AgentLoop;
  deliveryService: AgentDeliveryService;
  workspaceRoots: string[];
  streamState: AgentStreamState;
  idleStatus: { title: string; detail?: string } | null;
  pendingApproval: AgentStateSnapshot['pendingApproval'];
  delivery: AgentDeliverySummary | null;
};

export class AgentManager {
  private agents = new Map<string, AgentRuntime>();
  private workspaceDeliveries = new Map<string, AgentDeliveryService>();
  private llmGateway: LLMGateway;
  private riafService: RiafService;
  private ptyManager: PtyManager;
  private callbacks: AgentManagerCallbacks;
  private settings: NexusSettingsState;
  private usageMetering: UsageMeteringService;
  private previewAdapter?: WorkspacePreviewAdapter;
  private terminalAdapter?: PtyRestartAdapter;
  private onDeliveryNotify?: AgentDeliveryDeps['onNotify'];
  private getMcpTools?: () => InternalToolInfo[];
  private mcpToolCaller?: (
    namespacedName: string,
    args: Record<string, unknown>,
    signal?: AbortSignal,
    agentId?: string,
  ) => Promise<RawMCPToolCall>;
  private getMcpToolMeta?: (namespacedName: string) => {
    serverName: string;
    serverId: string;
    readOnlyHint?: boolean;
    trustLevel?: McpTrustLevel;
  } | null;
  private onMcpCallRejected?: (details: {
    serverId: string;
    serverName: string;
    toolName: string;
    args: Record<string, unknown>;
    agentId: string;
  }) => void;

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
    getMcpTools?: () => InternalToolInfo[];
    mcpToolCaller?: (
      namespacedName: string,
      args: Record<string, unknown>,
      signal?: AbortSignal,
      agentId?: string,
    ) => Promise<RawMCPToolCall>;
    getMcpToolMeta?: (namespacedName: string) => {
      serverName: string;
      serverId: string;
      readOnlyHint?: boolean;
      trustLevel?: McpTrustLevel;
    } | null;
    onMcpCallRejected?: (details: {
      serverId: string;
      serverName: string;
      toolName: string;
      args: Record<string, unknown>;
      agentId: string;
    }) => void;
  }) {
    this.llmGateway = opts.llmGateway;
    this.riafService = opts.riafService;
    this.ptyManager = opts.ptyManager;
    this.callbacks = opts.callbacks;
    this.settings = opts.settings;
    this.usageMetering = opts.usageMetering ?? createNoopUsageMetering();
    this.previewAdapter = opts.previewAdapter;
    this.terminalAdapter = opts.terminalAdapter;
    this.onDeliveryNotify = opts.onDeliveryNotify;
    this.getMcpTools = opts.getMcpTools;
    this.mcpToolCaller = opts.mcpToolCaller;
    this.getMcpToolMeta = opts.getMcpToolMeta;
    this.onMcpCallRejected = opts.onMcpCallRejected;
  }

  createAgent(opts: { workspaceRoots: string[]; thread?: ChatThread }): string {
    const workspaceRoots = opts.workspaceRoots.map((p) => path.resolve(p));
    const directoryStrService = new DirectoryStrService(workspaceRoots);
    const toolsService = new ToolsService({
      ptyManager: this.ptyManager,
      riafService: this.riafService,
      workspaceRoots,
      directoryStrService,
      settings: this.settings,
      onFileChanged: this.callbacks.onFileChanged,
    });
    const messageConverter = createMessageConverter({
      getSettings: () => this.settings,
      riafService: this.riafService,
      directoryStrService,
      getWorkspaceRoots: () => workspaceRoots,
      getMcpTools: () => this.getMcpTools?.() ?? [],
    });
    const llmAdapter = createLlmMessageAdapter(
      this.llmGateway,
      () => this.settings.settingsOfProvider,
      () => this.getMcpTools?.() ?? [],
    );

    const runtime: Partial<AgentRuntime> = {
      workspaceRoots,
      streamState: { type: 'idle' },
      idleStatus: null,
      pendingApproval: null,
      delivery: null,
    };

    const deliveryService = new AgentDeliveryService({
      getWorkspaceProfile: async () => {
        const root = workspaceRoots[0];
        if (!root) return null;
        try {
          return await this.riafService.getWorkspaceProfile(root);
        } catch {
          return null;
        }
      },
      preview: this.previewAdapter,
      terminal: this.terminalAdapter,
      onNotify: this.onDeliveryNotify,
    });

    const agent = new AgentLoop({
      id: opts.thread?.id,
      thread: opts.thread,
      settings: this.settings,
      llmGateway: this.llmGateway,
      toolsService,
      messageConverter,
      llmAdapter,
      riafService: this.riafService,
      usageMetering: this.usageMetering,
      deliveryService,
      mcpToolCaller: this.mcpToolCaller,
      getMcpToolMeta: this.getMcpToolMeta,
      getMcpTools: () => this.getMcpTools?.() ?? [],
      onMcpCallRejected: this.onMcpCallRejected,
      callbacks: {
        onStateChange: (thread) => {
          const rt = this.agents.get(agent.id);
          if (rt) this._notify(agent.id, rt, thread);
        },
        onStreamStateChange: (state) => {
          const rt = this.agents.get(agent.id);
          if (rt) {
            rt.streamState = state;
            // Idle is used for progress labels mid-run — do not clear a pending approval.
            if (state.type === 'tool' || state.type === 'llm') {
              rt.pendingApproval = null;
            } else if (state.type !== 'awaiting_user' && state.type !== 'idle') {
              rt.pendingApproval = null;
            }
            this._notify(agent.id, rt, agent.currentThread);
          }
        },
        onIdleStatusChange: (status) => {
          const rt = this.agents.get(agent.id);
          if (rt) {
            rt.idleStatus = status;
            this._notify(agent.id, rt, agent.currentThread);
          }
        },
        onDeliveryChange: (delivery) => {
          const rt = this.agents.get(agent.id);
          if (!rt) return;
          rt.delivery = delivery;
          this.callbacks.onAgentDeliveryChange?.(agent.id, delivery);
        },
        onError: () => {
          const rt = this.agents.get(agent.id);
          if (rt) this._notify(agent.id, rt, agent.currentThread);
        },
        onTurnComplete: (thread) => {
          this.callbacks.onTurnComplete?.(agent.id, thread);
        },
        onApprovalRequired: async (toolName, toolId, description, approvalType) => {
          const rt = this.agents.get(agent.id);
          if (rt) {
            rt.pendingApproval = { toolName, toolId, description };
            rt.streamState = { type: 'awaiting_user', approvalType };
            this._notify(agent.id, rt, agent.currentThread);
          }
        },
      },
    });

    runtime.loop = agent;
    runtime.deliveryService = deliveryService;
    this.agents.set(agent.id, runtime as AgentRuntime);
    return agent.id;
  }

  async ensurePreviewLive(
    agentId: string,
  ): Promise<{ opened: boolean; restartedServer: boolean }> {
    const rt = this.agents.get(agentId);
    if (!rt) return { opened: false, restartedServer: false };
    return rt.deliveryService.ensurePreviewLive(rt.loop.currentThread.id);
  }

  async resolveWorkspaceProfileForPreview(
    rootPath: string,
  ): Promise<WorkspaceProfile | null> {
    const normalized = path.resolve(rootPath);
    try {
      const fromRiaf = await this.riafService.getWorkspaceProfile(normalized);
      if (fromRiaf && canBootstrapPreview(fromRiaf)) {
        return fromRiaf;
      }
    } catch {
      // fall through to package.json
    }

    try {
      await this.riafService.indexWorkspace(normalized);
      const scanned = await this.riafService.getWorkspaceProfile(normalized);
      if (scanned && canBootstrapPreview(scanned)) {
        return scanned;
      }
    } catch {
      // fall through to package.json
    }

    return readPackageJsonProfile(normalized);
  }

  getOrCreateWorkspaceDelivery(
    rootPath: string,
    onChange?: AgentDeliveryDeps['onChange'],
  ): AgentDeliveryService {
    const normalized = path.resolve(rootPath);
    const existing = this.workspaceDeliveries.get(normalized);
    if (existing) {
      if (onChange) {
        existing.setOnChange(onChange);
      }
      return existing;
    }

    const deliveryService = new AgentDeliveryService({
      getWorkspaceProfile: () => this.resolveWorkspaceProfileForPreview(normalized),
      preview: this.previewAdapter,
      terminal: this.terminalAdapter,
      onNotify: this.onDeliveryNotify,
      onChange,
    });
    this.workspaceDeliveries.set(normalized, deliveryService);
    return deliveryService;
  }

  async bootstrapWorkspacePreview(
    rootPath: string,
    sessionId: string,
    onChange?: AgentDeliveryDeps['onChange'],
  ): Promise<{ opened: boolean; previewUrl?: string; profileFound: boolean }> {
    const profile = await this.resolveWorkspaceProfileForPreview(rootPath);
    if (!profile || !canBootstrapPreview(profile)) {
      return { opened: false, profileFound: false };
    }

    const previewUrl = inferDefaultPreviewUrl(profile);
    const deliveryService = this.getOrCreateWorkspaceDelivery(rootPath, onChange);
    const result = await deliveryService.ensurePreviewLive(sessionId);
    const delivery = deliveryService.getDelivery(sessionId);
    return {
      opened: result.opened,
      previewUrl: delivery?.previewUrl ?? previewUrl,
      profileFound: true,
    };
  }

  clearDeliveryPendingDiffs(agentId: string, filePath?: string): void {
    const rt = this.agents.get(agentId);
    if (!rt) return;
    rt.deliveryService.clearPendingDiffs(rt.loop.currentThread.id, filePath);
  }

  getAgent(id: string): AgentLoop | undefined {
    return this.agents.get(id)?.loop;
  }

  async compactThreadIfNeeded(
    agentId: string,
    opts: {
      enabled: boolean;
      contextWindow: number;
      summarize: (prompt: string) => Promise<string>;
    },
  ): Promise<boolean> {
    const loop = this.getAgent(agentId);
    if (!loop) return false;
    const didCompact = await loop.compactHistoryIfNeeded(opts);
    if (didCompact) {
      const rt = this.agents.get(agentId);
      if (rt) this._notify(agentId, rt, loop.currentThread);
    }
    return didCompact;
  }

  async resumeAfterModeEscalation(agentId: string): Promise<void> {
    const rt = this.agents.get(agentId);
    if (!rt) throw new Error(`Agent ${agentId} not found`);
    await rt.loop.resumeAfterModeEscalation();
    this._notify(agentId, rt, rt.loop.currentThread);
  }

  deleteAgent(id: string): void {
    const rt = this.agents.get(id);
    if (rt) {
      rt.loop.clearDelivery();
      rt.loop.cancel();
      this.agents.delete(id);
    }
  }

  updateSettings(settings: NexusSettingsState): void {
    this.settings = settings;
    for (const rt of this.agents.values()) {
      rt.loop.updateSettings(settings);
    }
  }

  mergeAgentWorkspaceRoots(agentId: string, paths: string[]): void {
    const root = paths[0];
    if (!root) return;
    this.setAgentWorkspaceRoot(agentId, root);
  }

  setAgentWorkspaceRoot(agentId: string, rootPath: string): void {
    const rt = this.agents.get(agentId);
    if (!rt) return;
    const normalized = path.resolve(rootPath);
    rt.workspaceRoots = [normalized];
    rt.loop.setWorkspaceRoot(normalized);
    this._notify(agentId, rt, rt.loop.currentThread);
  }

  async rewindToCheckpoint(agentId: string, checkpointIdx: number): Promise<void> {
    const rt = this.agents.get(agentId);
    if (!rt) throw new Error(`Agent ${agentId} not found`);
    await rt.loop.rewindToCheckpoint(checkpointIdx);
    this._notify(agentId, rt, rt.loop.currentThread);
  }

  async editUserMessage(agentId: string, messageIdx: number, content: string): Promise<void> {
    const rt = this.agents.get(agentId);
    if (!rt) throw new Error(`Agent ${agentId} not found`);
    await rt.loop.editUserMessage(messageIdx, content);
    this._notify(agentId, rt, rt.loop.currentThread);
  }

  private _notify(agentId: string, rt: AgentRuntime, thread: ChatThread): void {
    this.callbacks.onAgentStateChange(agentId, {
      id: agentId,
      thread,
      streamState: rt.streamState,
      idleStatus: rt.idleStatus,
      pendingApproval: rt.pendingApproval,
      workspaceRoots: rt.workspaceRoots,
      delivery: rt.delivery,
    });
  }
}
