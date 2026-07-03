import { AgentManager, workspaceNeedsInstall, buildAutoContext } from '@nexus/agent-core';
import {
  approvalTypeForToolName,
  findPendingToolRequest,
  formatToolApprovalDescription,
} from '@nexus/shared-types';
import { getModelCapabilities } from '@nexus/llm-gateway';
import path from 'path';
import { randomUUID } from 'node:crypto';
import type {
  AgentInstanceState,
  ChatMode,
  ContextAgent,
  ModelSelection,
  SendMessageOptions,
  StagingSelection,
  NexusSettingsState,
  AgentDeliverySummary,
  WorkspaceMemory,
  WorkspacePreviewBootstrapState,
} from '@nexus/shared-types';
import type { KartonService } from './karton-service.js';
import type { McpClientService } from './mcp-client-service.js';
import type { ThreadPersistenceService } from './thread-persistence-service.js';
import { mcpToolDefToInternalToolInfo } from './mcp-tool-utils.js';
import type { LLMGatewayService } from './llm-gateway-service.js';
import type { RiafManagerService } from './riaf-manager-service.js';
import type { SettingsService } from './settings-service.js';
import type { TerminalService } from './terminal-service.js';
import type { WorkspacePreviewService } from './workspace-preview-service.js';
import type { WorkspaceMemoryBackendService } from './workspace-memory-backend-service.js';
import { deriveStableAgentDisplayName } from '../../shared/agent-display-name.js';

export class AgentManagerService {
  private manager: AgentManager;
  private kartonService: KartonService;
  private settingsService: SettingsService;
  private llmGatewayService: LLMGatewayService;
  private contextAgents = new Map<string, ContextAgent>();
  private onMessageSent?: (
    agentId: string,
    workspacePath: string,
    query: string,
    filesAccessed: string[],
  ) => void;
  private getRulesBlock?: (workspacePath: string) => string;
  private mcpClientService?: McpClientService;
  private threadPersistence?: ThreadPersistenceService;
  private workspaceMemoryService?: WorkspaceMemoryBackendService;
  private riafManagerService?: RiafManagerService;
  /** Agents restored at boot with messages not yet loaded from SQLite. */
  private lazyMessageCounts = new Map<string, number>();

  constructor(opts: {
    llmGatewayService: LLMGatewayService;
    riafManagerService: RiafManagerService;
    terminalService: TerminalService;
    settingsService: SettingsService;
    kartonService: KartonService;
    previewService: WorkspacePreviewService;
    onMessageSent?: (
      agentId: string,
      workspacePath: string,
      query: string,
      filesAccessed: string[],
    ) => void;
    getRulesBlock?: (workspacePath: string) => string;
    mcpClientService?: McpClientService;
    threadPersistence?: ThreadPersistenceService;
    workspaceMemoryService?: WorkspaceMemoryBackendService;
  }) {
    this.kartonService = opts.kartonService;
    this.settingsService = opts.settingsService;
    this.llmGatewayService = opts.llmGatewayService;
    this.onMessageSent = opts.onMessageSent;
    this.getRulesBlock = opts.getRulesBlock;
    this.mcpClientService = opts.mcpClientService;
    this.threadPersistence = opts.threadPersistence;
    this.workspaceMemoryService = opts.workspaceMemoryService;
    this.riafManagerService = opts.riafManagerService;

    const previewService = opts.previewService;
    const terminalService = opts.terminalService;

    this.manager = new AgentManager({
      llmGateway: opts.llmGatewayService.gateway,
      riafService: opts.riafManagerService.service,
      ptyManager: {
        runCommand: async (command, cwd, _terminalId, onOutput) => {
          return terminalService.runCommand(command, cwd, onOutput);
        },
        openPersistentTerminal: (cwd) => {
          const { terminalId } = terminalService.create({ cwd });
          return terminalId;
        },
        runPersistentCommand: async (id, command, _onOutput) => {
          terminalService.write(id, `${command}\n`);
        },
        killTerminal: (id) => terminalService.kill(id),
      },
      settings: opts.settingsService.agentSettings,
      previewAdapter: {
        probePreviewUrl: (url, timeoutMs) => previewService.probePreviewUrl(url, timeoutMs),
        openPreview: (url) => previewService.openPreview(url),
        tryOpenFromTerminalOutput: (output, command) =>
          previewService.tryOpenFromTerminalOutput(output, command),
        getActivePreviewUrl: () => previewService.getActivePreviewUrl(),
      },
      terminalAdapter: {
        persistentTerminalExists: (id) => terminalService.hasSession(id),
        listPersistentTerminalIds: () => terminalService.listPersistentTerminalIds(),
        createPersistentTerminal: async (cwd) => {
          const { terminalId } = terminalService.create({ cwd: cwd ?? undefined });
          return terminalId;
        },
        runPersistentCommand: async (id, command) => {
          terminalService.write(id, `${command}\n`);
        },
        runSyncCommand: async (command, cwd) => {
          return terminalService.runCommand(command, cwd ?? null);
        },
        shouldRunInstall: async (cwd) => {
          if (!cwd) return true;
          return workspaceNeedsInstall(cwd);
        },
      },
      onDeliveryNotify: (message, level) => {
        this.kartonService.setState((draft) => {
          draft.notifications.push({
            id: randomUUID(),
            type: level === 'warning' ? 'warning' : 'info',
            title: message,
          });
        });
      },
      getMcpTools: () =>
        (this.mcpClientService?.getEnabledTools() ?? []).map(mcpToolDefToInternalToolInfo),
      mcpToolCaller: (namespacedName, args, signal, agentId) => {
        if (!this.mcpClientService) {
          return Promise.resolve({
            event: 'error' as const,
            toolName: namespacedName,
            text: 'MCP client is not initialized.',
          });
        }
        return this.mcpClientService.callTool(namespacedName, args, signal, { agentId });
      },
      getMcpToolMeta: (namespacedName) => {
        const tool = this.mcpClientService?.getToolDef(namespacedName);
        if (!tool) return null;
        const serverConfig = this.mcpClientService?.getServerConfig(tool.serverId);
        return {
          serverName: tool.serverName,
          serverId: tool.serverId,
          readOnlyHint: tool.readOnlyHint,
          trustLevel: serverConfig?.trustLevel ?? 'always_ask',
        };
      },
      onMcpCallRejected: (details) => {
        this.mcpClientService?.logRejectedCall(details);
      },
      callbacks: {
        onAgentStateChange: (agentId, snapshot) => {
          this.kartonService.setState((draft) => {
            const existing = draft.agents[agentId];
            const pendingApproval = snapshot.pendingApproval
              ? {
                  type:
                    snapshot.streamState.type === 'awaiting_user'
                      ? snapshot.streamState.approvalType
                      : ('edits' as const),
                  toolId: snapshot.pendingApproval.toolId,
                  toolName: snapshot.pendingApproval.toolName,
                  description: snapshot.pendingApproval.description,
                }
              : null;

            const stableName = deriveStableAgentDisplayName({
              displayName: existing?.displayName ?? null,
              threadDisplayName: snapshot.thread.displayName,
              messages: snapshot.thread.messages,
            });

            if (!existing) {
              draft.agents[agentId] = {
                id: agentId,
                displayName: stableName,
                thread: {
                  ...snapshot.thread,
                  displayName: stableName ?? snapshot.thread.displayName,
                },
                streamState: snapshot.streamState,
                idleStatus: snapshot.idleStatus,
                pendingApproval,
                mountedWorkspacePaths: snapshot.workspaceRoots.slice(0, 1),
                workspaceMountKey: this.resolveMountKey(snapshot.workspaceRoots[0]),
                chatMode: draft.settings.chatMode,
                modelSelection: draft.settings.chatModelSelection,
                delivery: snapshot.delivery,
              };
            } else {
              existing.thread = snapshot.thread;
              existing.streamState = snapshot.streamState;
              existing.idleStatus = snapshot.idleStatus;
              existing.pendingApproval = pendingApproval;
              if (!existing.displayName && stableName) {
                existing.displayName = stableName;
                existing.thread.displayName = stableName;
              }
              if (snapshot.workspaceRoots[0]) {
                existing.mountedWorkspacePaths = [snapshot.workspaceRoots[0]];
                if (!existing.workspaceMountKey) {
                  existing.workspaceMountKey = this.resolveMountKey(snapshot.workspaceRoots[0]);
                }
              }
              if (snapshot.delivery !== undefined) {
                existing.delivery = snapshot.delivery;
              }
            }
          });
        },
        onAgentDeliveryChange: (agentId, delivery) => {
          this.kartonService.setState((draft) => {
            const agent = draft.agents[agentId];
            if (agent) {
              agent.delivery = delivery;
            }
          });
        },
        onFileChanged: (filePath, changeType, beforeContent) => {
          previewService.scheduleReloadAfterWebChange(filePath);
          void this.kartonService.clientProcedures.fileSystem
            .onFileChanged('ui-main', filePath, changeType, beforeContent)
            .catch(() => {});
        },
        onTurnComplete: (agentId, thread) => {
          this.persistAgentThread(agentId, thread);
        },
      },
    });
  }

  hydrateThreadsFromDisk(): number {
    if (!this.threadPersistence) return 0;
    const summaries = this.threadPersistence.listThreadSummaries(50);
    let hydrated = 0;
    for (const summary of summaries) {
      if (this.kartonService.state.agents[summary.agentId]) continue;
      this.createAgent({
        workspacePaths: summary.workspacePaths,
        chatMode: summary.chatMode,
        select: false,
        thread: {
          id: summary.id,
          displayName: summary.displayName,
          messages: [],
          createdAt: summary.createdAt,
          updatedAt: summary.updatedAt,
        },
      });
      if (summary.messageCount > 0) {
        this.lazyMessageCounts.set(summary.agentId, summary.messageCount);
      }
      hydrated += 1;
    }
    if (hydrated > 0) {
      const mostRecent = summaries[0];
      this.kartonService.setState((draft) => {
        draft.ui = { ...draft.ui, hydratedThreadCount: hydrated };
        if (!draft.activeAgentId && mostRecent) {
          draft.activeAgentId = mostRecent.agentId;
        }
      });
      if (mostRecent && this.kartonService.state.activeAgentId === mostRecent.agentId) {
        this.ensureThreadLoaded(mostRecent.agentId);
      }
    }
    return hydrated;
  }

  /** Remove duplicate empty agents per workspace left from older connect flows. */
  dedupeEmptyAgents(): number {
    const emptyByWorkspace = new Map<string, string[]>();

    for (const [id, agent] of Object.entries(this.kartonService.state.agents)) {
      if (!this.isEmptyReusableAgent(id, agent)) continue;
      const root = agent.mountedWorkspacePaths[0]
        ? path.resolve(agent.mountedWorkspacePaths[0])
        : '__none__';
      const ids = emptyByWorkspace.get(root) ?? [];
      ids.push(id);
      emptyByWorkspace.set(root, ids);
    }

    let removed = 0;
    for (const ids of emptyByWorkspace.values()) {
      if (ids.length <= 1) continue;
      const sorted = [...ids].sort((a, b) => {
        const ua = this.kartonService.state.agents[a]?.thread.updatedAt ?? 0;
        const ub = this.kartonService.state.agents[b]?.thread.updatedAt ?? 0;
        return ub - ua;
      });
      for (const id of sorted.slice(1)) {
        this.deleteAgent(id);
        removed += 1;
      }
    }
    return removed;
  }

  private isEmptyReusableAgent(agentId: string, agent: AgentInstanceState): boolean {
    if (this.lazyMessageCounts.get(agentId)) return false;
    if (agent.thread.messages.length > 0) return false;
    if (agent.streamState.type !== 'idle') return false;
    if (agent.pendingApproval) return false;
    if (agent.displayName || agent.thread.displayName) return false;
    if (
      deriveStableAgentDisplayName({
        displayName: agent.displayName,
        threadDisplayName: agent.thread.displayName,
        messages: agent.thread.messages,
        idleStatus: agent.idleStatus,
        streamState: agent.streamState,
      })
    ) {
      return false;
    }
    return true;
  }

  private findReusableEmptyAgentForWorkspace(rootPath: string | null): string | null {
    const normalized = rootPath ? path.resolve(rootPath) : null;
    let best: { id: string; updatedAt: number } | null = null;

    for (const [id, agent] of Object.entries(this.kartonService.state.agents)) {
      if (!this.isEmptyReusableAgent(id, agent)) continue;
      const agentRoot = agent.mountedWorkspacePaths[0]
        ? path.resolve(agent.mountedWorkspacePaths[0])
        : null;
      if (normalized) {
        if (agentRoot !== normalized) continue;
      } else if (agentRoot) {
        continue;
      }

      const updatedAt = agent.thread.updatedAt ?? 0;
      if (!best || updatedAt > best.updatedAt) {
        best = { id, updatedAt };
      }
    }

    return best?.id ?? null;
  }

  private persistAgentThread(agentId: string, thread: import('@nexus/shared-types').ChatThread): void {
    if (!this.threadPersistence) return;
    const agent = this.kartonService.state.agents[agentId];
    if (!agent) return;
    this.threadPersistence.scheduleSave(agentId, () =>
      this.threadPersistence!.buildRecord(
        agentId,
        thread,
        agent.mountedWorkspacePaths,
        agent.chatMode,
      ),
    );
  }

  private flushAgentThread(agentId: string): void {
    if (!this.threadPersistence) return;
    const loop = this.manager.getAgent(agentId);
    const agent = this.kartonService.state.agents[agentId];
    if (!loop || !agent) return;
    this.threadPersistence.flushAgent(agentId, () =>
      this.threadPersistence!.buildRecord(
        agentId,
        loop.currentThread,
        agent.mountedWorkspacePaths,
        agent.chatMode,
      ),
    );
  }

  private ensureThreadLoaded(agentId: string): void {
    const pendingCount = this.lazyMessageCounts.get(agentId);
    if (!pendingCount) return;

    const loop = this.manager.getAgent(agentId);
    if (!loop) return;

    const loaded = this.threadPersistence?.loadThread(agentId);
    if (!loaded) {
      this.lazyMessageCounts.delete(agentId);
      return;
    }

    loop.replaceThread(loaded);
    this.lazyMessageCounts.delete(agentId);
    this.kartonService.setState((draft) => {
      const agent = draft.agents[agentId];
      if (!agent) return;
      agent.thread = loaded;
      if (loaded.displayName) {
        agent.displayName = loaded.displayName;
        agent.thread.displayName = loaded.displayName;
      }

      const pendingTool = findPendingToolRequest(loaded.messages);
      if (pendingTool) {
        const params = (
          'params' in pendingTool && pendingTool.params
            ? pendingTool.params
            : pendingTool.rawParams
        ) as Record<string, unknown>;
        agent.pendingApproval = {
          type: approvalTypeForToolName(pendingTool.name),
          toolId: pendingTool.id,
          toolName: pendingTool.name,
          description: formatToolApprovalDescription(pendingTool.name, params),
        };
        agent.streamState = {
          type: 'awaiting_user',
          approvalType: agent.pendingApproval.type,
        };
        agent.idleStatus = null;
      }
    });
  }

  ensureAgentForWorkspace(workspacePaths: string[]): string {
    const root = workspacePaths[0] ? path.resolve(workspacePaths[0]) : null;
    const existing = this.findReusableEmptyAgentForWorkspace(root);
    if (existing) {
      this.selectAgent(existing);
      return existing;
    }
    return this.createAgent({ workspacePaths: root ? [root] : [] });
  }

  mountWorkspaceOnAgent(agentId: string, rootPath: string): void {
    this.setAgentWorkspace(agentId, rootPath);
  }

  private setAgentWorkspace(agentId: string, rootPath: string): void {
    const normalized = path.resolve(rootPath);
    this.manager.setAgentWorkspaceRoot(agentId, normalized);
    this.kartonService.setState((draft) => {
      const agent = draft.agents[agentId];
      if (!agent) return;
      agent.mountedWorkspacePaths = [normalized];
      agent.workspaceMountKey =
        draft.workspaceMounts.find((m) => m.rootPath === normalized)?.key ?? null;
    });
  }

  private resolveMountKey(rootPath: string | undefined): string | null {
    if (!rootPath) return null;
    const normalized = path.resolve(rootPath);
    return (
      this.kartonService.state.workspaceMounts.find((m) => m.rootPath === normalized)?.key ?? null
    );
  }

  createAgent(opts: {
    workspacePaths: string[];
    chatMode?: ChatMode;
    thread?: import('@nexus/shared-types').ChatThread;
    select?: boolean;
  }): string {
    const chatMode = opts.chatMode ?? this.kartonService.state.settings.chatMode;
    const rootPath = opts.workspacePaths[0] ? path.resolve(opts.workspacePaths[0]) : null;
    const workspacePaths = rootPath ? [rootPath] : [];
    const id = this.manager.createAgent({
      workspaceRoots: workspacePaths,
      thread: opts.thread,
    });
    const loop = this.manager.getAgent(id);
    if (loop) {
      loop.updateSettings(this.settingsForAgent(chatMode, undefined, workspacePaths));
    }

    this.kartonService.setState((draft) => {
      draft.agents[id] = {
        id,
        displayName: null,
        thread: opts.thread ?? {
          id,
          displayName: null,
          messages: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
        streamState: { type: 'idle' },
        idleStatus: null,
        pendingApproval: null,
        mountedWorkspacePaths: workspacePaths,
        workspaceMountKey: this.resolveMountKey(rootPath ?? undefined),
        chatMode,
        modelSelection: draft.settings.chatModelSelection,
        delivery: null,
      };
      if (opts.select !== false) {
        draft.activeAgentId = id;
      }
    });
    return id;
  }

  deleteAgent(agentId: string): void {
    this.threadPersistence?.deleteThread(agentId);
    this.lazyMessageCounts.delete(agentId);
    this.manager.deleteAgent(agentId);
    this.kartonService.setState((draft) => {
      delete draft.agents[agentId];
      if (draft.activeAgentId === agentId) {
        draft.activeAgentId = Object.keys(draft.agents)[0] ?? null;
      }
    });
  }

  selectAgent(agentId: string): void {
    this.ensureThreadLoaded(agentId);
    this.kartonService.setState((draft) => {
      if (draft.agents[agentId]) {
        draft.activeAgentId = agentId;
      }
    });
  }

  /** Keep chat/rail focused on an agent in the given workspace (prefer running, then most recent). */
  syncActiveAgentToWorkspace(rootPath: string): void {
    const normalized = path.resolve(rootPath);
    const { agents, activeAgentId } = this.kartonService.state;
    const current = activeAgentId ? agents[activeAgentId] : null;
    if (current && this.agentBelongsToWorkspace(current, normalized)) {
      return;
    }

    const candidates = Object.values(agents)
      .filter((entry) => this.agentBelongsToWorkspace(entry, normalized))
      .sort((a, b) => {
        const aRunning = this.isAgentRunning(a) ? 1 : 0;
        const bRunning = this.isAgentRunning(b) ? 1 : 0;
        if (aRunning !== bRunning) return bRunning - aRunning;
        return (b.thread.updatedAt ?? 0) - (a.thread.updatedAt ?? 0);
      });

    const pick = candidates[0];
    if (pick) {
      this.selectAgent(pick.id);
      return;
    }

    this.kartonService.setState((draft) => {
      draft.activeAgentId = null;
    });
  }

  private agentBelongsToWorkspace(entry: AgentInstanceState, rootPath: string): boolean {
    const root = entry.mountedWorkspacePaths[0];
    if (!root) return false;
    return path.resolve(root) === path.resolve(rootPath);
  }

  private isAgentRunning(entry: AgentInstanceState): boolean {
    if (entry.pendingApproval) return true;
    if (entry.streamState.type !== 'idle') return true;
    if (entry.idleStatus !== null) return true;
    return false;
  }

  setAgentMode(agentId: string, mode: ChatMode): void {
    const loop = this.manager.getAgent(agentId);
    if (loop) {
      const agent = this.kartonService.state.agents[agentId];
      loop.updateSettings(
        this.settingsForAgent(mode, undefined, agent?.mountedWorkspacePaths),
      );
    }
    this.kartonService.setState((draft) => {
      const agent = draft.agents[agentId];
      if (agent) {
        agent.chatMode = mode;
      }
    });
  }

  setAgentModel(agentId: string, selection: ModelSelection): void {
    const loop = this.manager.getAgent(agentId);
    const agentState = this.kartonService.state.agents[agentId];
    const chatMode = agentState?.chatMode ?? this.kartonService.state.settings.chatMode;
    if (loop) {
      const base = this.settingsService.agentSettings;
      loop.updateSettings({
        ...base,
        modelSelectionOfFeature: {
          ...base.modelSelectionOfFeature,
          Chat: selection,
        },
        globalSettings: {
          ...base.globalSettings,
          chatMode,
        },
      });
    }
    this.kartonService.setState((draft) => {
      const agent = draft.agents[agentId];
      if (agent) {
        agent.modelSelection = selection;
      }
    });
  }

  async sendMessage(
    agentId: string,
    content: string,
    stagingSelections?: StagingSelection[],
    options?: SendMessageOptions,
  ): Promise<void> {
    this.ensureThreadLoaded(agentId);
    const agent = this.manager.getAgent(agentId);
    if (!agent) throw new Error(`Agent ${agentId} not found`);
    const agentState = this.kartonService.state.agents[agentId];
    const rootPath = agentState?.mountedWorkspacePaths[0];
    if (rootPath) {
      this.manager.setAgentWorkspaceRoot(agentId, rootPath);
    } else {
      const activeKey = this.kartonService.state.activeWorkspaceKey;
      const mount = this.kartonService.state.workspaceMounts.find((m) => m.key === activeKey);
      if (mount) {
        this.setAgentWorkspace(agentId, mount.rootPath);
      }
    }
    agent.updateSettings(
      this.settingsForAgent(agentState?.chatMode, undefined, agentState?.mountedWorkspacePaths),
    );

    const workspaceRoot = this.kartonService.state.agents[agentId]?.mountedWorkspacePaths[0];
    let sendOptions: SendMessageOptions = { ...options };

    const enableCompaction =
      this.settingsService.webSettings.enableConversationCompaction === true;
    if (enableCompaction) {
      const modelSelection =
        agentState?.modelSelection ?? this.settingsService.webSettings.chatModelSelection;
      if (modelSelection) {
        const { contextWindow } = getModelCapabilities(
          modelSelection.providerName,
          modelSelection.modelName,
          this.settingsService.agentSettings.overridesOfModel,
        );
        const didCompact = await this.manager.compactThreadIfNeeded(agentId, {
          enabled: true,
          contextWindow,
          summarize: (prompt) => this.summarizeForCompaction(prompt, modelSelection),
        });
        if (didCompact) {
          this.persistAgentThread(agentId, agent.currentThread);
        }
      }
    }

    const enableAutoContext = this.settingsService.webSettings.enableAutoContext !== false;
    if (enableAutoContext && workspaceRoot && this.workspaceMemoryService && this.riafManagerService) {
      const auto = await buildAutoContext({
        workspacePath: workspaceRoot,
        userMessage: content,
        getMemory: (p) => this.workspaceMemoryService!.getMemory(p),
        searchCodebase: (p, q, n) => this.riafManagerService!.service.searchCodebase(p, q, n),
        getFileOutline: (ws, fp) => this.riafManagerService!.service.getFileOutline(ws, fp),
        getRulesBlock: (p) => this.getRulesBlock?.(p) ?? '',
      });
      if (auto.injectedBlock) {
        sendOptions = {
          ...sendOptions,
          autoContext: { injectedBlock: auto.injectedBlock, sources: auto.sources },
        };
      }
    }

    await agent.sendMessage(content, stagingSelections, sendOptions);
  }

  private summarizeForCompaction(
    prompt: string,
    modelSelection: ModelSelection,
  ): Promise<string> {
    const settings = this.settingsService.webSettings;
    return new Promise((resolve) => {
      let text = '';
      this.llmGatewayService.gateway.sendChat(randomUUID(), {
        messages: [{ role: 'user', content: prompt }],
        separateSystemMessage: undefined,
        chatMode: 'normal',
        providerName: modelSelection.providerName,
        modelName: modelSelection.modelName,
        settingsOfProvider: settings.settingsOfProvider,
        onText: ({ fullText }) => {
          text = fullText;
        },
        onFinalMessage: () => resolve(text),
        onError: () => resolve(''),
      });
    });
  }

  cancelAgent(agentId: string): void {
    this.manager.getAgent(agentId)?.cancel();
  }

  resolveApproval(agentId: string, _toolId: string, result: 'approved' | 'rejected'): void {
    const loop = this.manager.getAgent(agentId);
    if (!loop) return;
    if (result === 'approved') {
      void loop.approvePendingTool();
    } else {
      loop.rejectPendingTool();
    }
    this.kartonService.setState((draft) => {
      const agent = draft.agents[agentId];
      if (agent) {
        agent.pendingApproval = null;
      }
    });
  }

  async rewindToCheckpoint(agentId: string, checkpointIdx: number): Promise<void> {
    await this.manager.rewindToCheckpoint(agentId, checkpointIdx);
    this.flushAgentThread(agentId);
  }

  async editUserMessage(agentId: string, messageIdx: number, content: string): Promise<void> {
    await this.manager.editUserMessage(agentId, messageIdx, content);
    this.flushAgentThread(agentId);
  }

  async ensurePreviewLive(
    agentId: string,
  ): Promise<{ opened: boolean; restartedServer: boolean }> {
    return this.manager.ensurePreviewLive(agentId);
  }

  async bootstrapWorkspacePreview(opts: {
    rootPath: string;
    mountKey: string;
  }): Promise<{ opened: boolean; previewUrl: string | null; profileFound: boolean; started: boolean }> {
    const normalized = path.resolve(opts.rootPath);
    const sessionId = `workspace:${opts.mountKey}`;

    this.patchWorkspaceBootstrap(opts.mountKey, {
      phase: 'detecting',
      statusMessage: 'Detecting package.json and dev scripts…',
    });

    const profile = await this.manager.resolveWorkspaceProfileForPreview(normalized);
    if (!profile) {
      this.patchWorkspaceBootstrap(opts.mountKey, {
        phase: 'failed',
        statusMessage:
          'No package.json with a dev/start script found. Add scripts like "dev" or "start", then try again.',
      });
      return { opened: false, previewUrl: null, profileFound: false, started: false };
    }

    const onChange = (delivery: AgentDeliverySummary | null) => {
      if (!delivery) {
        this.patchWorkspaceBootstrap(opts.mountKey, { phase: 'idle' });
        return;
      }
      const phase: WorkspacePreviewBootstrapState['phase'] =
        delivery.previewPhase ??
        (delivery.previewReady ? 'ready' : delivery.bootstrapError ? 'failed' : 'starting');
      const patch: WorkspacePreviewBootstrapState = {
        phase,
        statusMessage: delivery.previewStatusMessage,
        error: delivery.bootstrapError,
      };
      if (phase === 'ready' && delivery.previewUrl) {
        patch.previewUrl = delivery.previewUrl;
      }
      this.patchWorkspaceBootstrap(opts.mountKey, patch);
    };

    this.patchWorkspaceBootstrap(opts.mountKey, {
      phase: 'installing',
      statusMessage: 'Installing dependencies and starting dev server…',
    });

    void this.manager
      .bootstrapWorkspacePreview(normalized, sessionId, onChange)
      .then((result) => {
        if (!result.previewUrl) return;
        this.patchWorkspaceBootstrap(opts.mountKey, {
          phase: result.opened ? 'ready' : 'failed',
          statusMessage: result.opened
            ? 'Live preview ready'
            : 'Dev server did not respond — check the terminal for errors',
          previewUrl: result.opened ? result.previewUrl : undefined,
          error: result.opened ? undefined : 'Preview probe failed',
        });
      })
      .catch((err) => {
        this.patchWorkspaceBootstrap(opts.mountKey, {
          phase: 'failed',
          statusMessage: 'Failed to start preview',
          error: err instanceof Error ? err.message : 'Unknown error',
        });
      });

    return {
      opened: false,
      previewUrl: null,
      profileFound: true,
      started: true,
    };
  }

  private patchWorkspaceBootstrap(
    mountKey: string,
    patch: WorkspacePreviewBootstrapState,
  ): void {
    this.kartonService.setState((draft) => {
      const mount = draft.workspaceMounts.find((m) => m.key === mountKey);
      if (!mount) return;
      mount.previewBootstrap = {
        ...mount.previewBootstrap,
        ...patch,
      };
    });
  }

  clearDeliveryPendingDiffs(agentId: string, filePath?: string): void {
    this.manager.clearDeliveryPendingDiffs(agentId, filePath);
  }

  onSettingsUpdated(settings: NexusSettingsState): void {
    this.manager.updateSettings(settings);
    for (const [agentId, agentState] of Object.entries(this.kartonService.state.agents)) {
      const loop = this.manager.getAgent(agentId);
      if (loop) {
        loop.updateSettings(
          this.settingsForAgent(agentState.chatMode, settings, agentState.mountedWorkspacePaths),
        );
      }
    }
    this.kartonService.setState((draft) => {
      for (const agent of Object.values(draft.agents)) {
        agent.modelSelection = draft.settings.chatModelSelection;
      }
    });
  }

  private settingsForAgent(
    chatMode?: ChatMode,
    base: NexusSettingsState = this.settingsService.agentSettings,
    workspacePaths?: string[],
  ): NexusSettingsState {
    const hasWorkspace = Boolean(workspacePaths?.[0]);
    const effectiveMode: ChatMode = !hasWorkspace
      ? 'normal'
      : (chatMode ?? base.globalSettings.chatMode);
    if (effectiveMode === base.globalSettings.chatMode) {
      return base;
    }
    return {
      ...base,
      globalSettings: {
        ...base.globalSettings,
        chatMode: effectiveMode,
      },
    };
  }

  async resumeAfterModeEscalation(agentId: string): Promise<void> {
    this.ensureThreadLoaded(agentId);
    const agentState = this.kartonService.state.agents[agentId];
    const loop = this.manager.getAgent(agentId);
    if (!loop || !agentState) throw new Error(`Agent ${agentId} not found`);
    loop.updateSettings(
      this.settingsForAgent('agent', undefined, agentState.mountedWorkspacePaths),
    );
    this.kartonService.setState((draft) => {
      const agent = draft.agents[agentId];
      if (agent) {
        agent.chatMode = 'agent';
      }
    });
    await this.manager.resumeAfterModeEscalation(agentId);
  }

  createContextAgent(workspacePath: string, role: ContextAgent['role']): string {
    const normalizedPath = path.resolve(workspacePath);
    const existing = [...this.contextAgents.values()].find(
      (a) => path.resolve(a.workspacePath) === normalizedPath && a.role === role,
    );
    if (existing) return existing.id;

    const id = randomUUID();
    const ROLE_PERSONAS: Record<ContextAgent['role'], string> = {
      read: `You are a Read Agent for this workspace. Your job is to deeply understand the files and structures in this workspace and answer questions about them accurately. You have persistent memory of what the user has explored. Proactively suggest related files or context the user might be missing.`,
      compose: `You are a Compose Agent for this workspace. Your job is to help the user write, draft, and refine content — whether that's documents, emails, code comments, or reports. You remember the user's writing style and preferences from past sessions.`,
      meeting: `You are a Meeting Agent. You help process, summarize, and extract action items from meeting transcripts. You remember past meetings in this workspace and can reference decisions made previously.`,
      custom: `You are a custom assistant for this workspace. Follow the instructions in your system prompt precisely.`,
    };

    const agent: ContextAgent = {
      id,
      workspacePath,
      name: `${role.charAt(0).toUpperCase() + role.slice(1)} Agent`,
      role,
      systemPrompt: ROLE_PERSONAS[role]!,
      memory: {
        workspacePath,
        summary: '',
        queryStyles: [],
        frequentFiles: [],
        lastUpdated: 0,
      },
      isActive: true,
    };

    this.contextAgents.set(id, agent);
    this.kartonService.setState(draft => {
      draft.contextAgents[id] = agent;
    });
    return id;
  }

  updateContextAgentPrompt(agentId: string, systemPrompt: string): void {
    const agent = this.contextAgents.get(agentId);
    if (!agent) return;
    agent.systemPrompt = systemPrompt;
    this.kartonService.setState(draft => {
      if (draft.contextAgents[agentId]) {
        draft.contextAgents[agentId]!.systemPrompt = systemPrompt;
      }
    });
  }

  buildContextAgentSystemBlock(workspacePath: string, memory: WorkspaceMemory | null): string {
    const agents = [...this.contextAgents.values()]
      .filter(a => a.workspacePath === workspacePath && a.isActive);
    if (agents.length === 0) return '';

    const agentBlocks = agents.map(a => {
      const memBlock = memory
        ? `\nYour memory of this workspace:\n- Summary: ${memory.summary}\n- Frequent files: ${memory.frequentFiles.slice(0, 5).join(', ')}\n- User's typical query patterns: ${memory.queryStyles.join(', ')}`
        : '';
      return `<context_agent role="${a.role}">\n${a.systemPrompt}${memBlock}\n</context_agent>`;
    });

    return `<context_agents>\n${agentBlocks.join('\n')}\n</context_agents>`;
  }
}
