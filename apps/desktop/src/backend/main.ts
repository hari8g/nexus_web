import { app, shell } from 'electron';
import path from 'path';
import type { ModelSelection, SendMessageOptions, StagingSelection } from '@nexus/shared-types';
import { buildNativeMacOSMenu } from './services/app-menu-service.js';
import { AgentManagerService } from './services/agent-manager-service.js';
import { AttachmentBackendService } from './services/attachment-backend-service.js';
import { FileSystemService } from './services/file-system-service.js';
import { KartonService } from './services/karton-service.js';
import { LLMGatewayService } from './services/llm-gateway-service.js';
import { MeetingMinutesBackendService } from './services/meeting-minutes-backend-service.js';
import { RulesEngineService } from './services/rules-engine-service.js';
import { WorkspaceMemoryBackendService } from './services/workspace-memory-backend-service.js';
import { RiafManagerService } from './services/riaf-manager-service.js';
import { SettingsService } from './services/settings-service.js';
import { TerminalService } from './services/terminal-service.js';
import { WindowService } from './services/window-service.js';
import { WorkspacePreviewService } from './services/workspace-preview-service.js';
import { RecentWorkspacesStore } from './services/recent-workspaces-store.js';
import { WorkspaceCoordinatorService } from './services/workspace-coordinator-service.js';
import { McpClientService } from './services/mcp-client-service.js';
import { McpConfigLoaderService, mapImportedMcpServers, parseMcpJsonContent } from './services/mcp-config-loader.js';
import { normalizeBuiltinMcpServer, repairBuiltinMcpServers } from './services/mcp-config-normalize.js';
import { resolveMcpPresetConfig } from './services/mcp-preset-resolver.js';
import { ThreadPersistenceService } from './services/thread-persistence-service.js';
import { McpAuditStore } from '@nexus/waif';

export async function main(): Promise<void> {
  const kartonService = new KartonService();

  const settingsService = await SettingsService.create(
    path.join(app.getPath('userData'), 'settings.json'),
    kartonService,
  );

  const mcpRepair = repairBuiltinMcpServers(settingsService.webSettings.mcpServers);
  if (mcpRepair.changed) {
    await settingsService.update({ mcpServers: mcpRepair.servers });
  }

  const llmGatewayService = new LLMGatewayService();

  const workspaceMemoryService = new WorkspaceMemoryBackendService(
    path.join(app.getPath('userData'), 'nexusdesk-memory.db'),
    kartonService,
    llmGatewayService,
    settingsService,
  );

  const rulesEngineService = new RulesEngineService(
    path.join(app.getPath('userData'), 'nexusdesk-rules.db'),
  );

  const attachmentService = new AttachmentBackendService(kartonService);

  const meetingMinutesService = new MeetingMinutesBackendService(
    llmGatewayService,
    settingsService,
    kartonService,
  );

  const riafManagerService = new RiafManagerService({
    dbPath: path.join(app.getPath('userData'), 'riaf.db'),
    kartonService,
  });

  const terminalService = new TerminalService({ kartonService });

  const previewService = new WorkspacePreviewService({ kartonService });

  const threadDbPath = path.join(app.getPath('userData'), 'nexusdesk-waif.db');
  const mcpAuditStore = new McpAuditStore(threadDbPath);

  const mcpClientService = new McpClientService({
    kartonService,
    getNetworkSettings: () => settingsService.webSettings.network,
    auditStore: mcpAuditStore,
  });

  const syncMcpServers = async (): Promise<void> => {
    const mountedRoots = kartonService.state.workspaceMounts.map((m) => m.rootPath);
    const effective = mcpConfigLoader
      .getEffectiveServers(settingsService.webSettings.mcpServers, mountedRoots)
      .map(normalizeBuiltinMcpServer);
    await mcpClientService.syncServers(effective);
  };

  const mcpConfigLoader = new McpConfigLoaderService({
    onConfigsChanged: () => {
      void syncMcpServers();
    },
  });
  await mcpConfigLoader.start();

  const threadPersistenceService = new ThreadPersistenceService(threadDbPath);

  const agentManagerService = new AgentManagerService({
    llmGatewayService,
    riafManagerService,
    terminalService,
    settingsService,
    kartonService,
    previewService,
    mcpClientService,
    threadPersistence: threadPersistenceService,
    workspaceMemoryService,
    onMessageSent: (agentId, workspacePath, query, filesAccessed) => {
      workspaceMemoryService.recordQueryEvent({
        workspacePath,
        queryText: query,
        filesAccessed,
        agentId,
      });
    },
    getRulesBlock: (workspacePath) => rulesEngineService.injectIntoPrompt(workspacePath),
  });
  agentManagerService.onSettingsUpdated(settingsService.agentSettings);

  void syncMcpServers();

  const hydratedCount = agentManagerService.hydrateThreadsFromDisk();
  if (hydratedCount > 0) {
    console.log(`[NexusDesk] Restored ${hydratedCount} conversation(s) from disk`);
  }
  const dedupedCount = agentManagerService.dedupeEmptyAgents();
  if (dedupedCount > 0) {
    console.log(`[NexusDesk] Removed ${dedupedCount} duplicate empty agent(s)`);
  }

  const fileSystemService = new FileSystemService({ kartonService });
  const recentWorkspacesStore = new RecentWorkspacesStore();
  const workspaceCoordinator = new WorkspaceCoordinatorService({
    kartonService,
    fileSystemService,
    agentManagerService,
    recentWorkspaces: recentWorkspacesStore,
  });

  for (const mount of kartonService.state.workspaceMounts) {
    await mcpConfigLoader.watchWorkspace(mount.rootPath);
  }

  let windowService!: WindowService;

  // Agent procedures
  kartonService.registerProcedureHandler('agent.create', async (_cid, opts) => {
    const agentId = agentManagerService.createAgent(opts as { workspacePaths: string[] });
    return { agentId };
  });

  kartonService.registerProcedureHandler('agent.delete', async (_cid, agentId) => {
    agentManagerService.deleteAgent(agentId as string);
  });

  kartonService.registerProcedureHandler('agent.select', async (_cid, agentId) => {
    agentManagerService.selectAgent(agentId as string);
  });

  kartonService.registerProcedureHandler('agent.setMode', async (_cid, agentId, mode) => {
    agentManagerService.setAgentMode(agentId as string, mode as 'agent' | 'gather' | 'normal');
  });

  kartonService.registerProcedureHandler('agent.setModel', async (_cid, agentId, selection) => {
    agentManagerService.setAgentModel(agentId as string, selection as ModelSelection);
  });

  kartonService.registerProcedureHandler(
    'agent.sendMessage',
    (_cid, agentId, content, selections, options) => {
      // Agent runs can take minutes — return before starting work so Karton RPC
      // does not hit the 30s client timeout ("Connection lost").
      setImmediate(() => {
        void agentManagerService
          .sendMessage(
            agentId as string,
            content as string,
            selections as StagingSelection[] | undefined,
            options as SendMessageOptions | undefined,
          )
          .catch((err) => {
            console.error('[agent.sendMessage]', err);
          });
      });
      return Promise.resolve();
    },
  );

  kartonService.registerProcedureHandler('agent.cancelRun', async (_cid, agentId) => {
    agentManagerService.cancelAgent(agentId as string);
  });

  kartonService.registerProcedureHandler('agent.resumeAfterModeEscalation', async (_cid, agentId) => {
    await agentManagerService.resumeAfterModeEscalation(agentId as string);
  });

  kartonService.registerProcedureHandler('agent.ensurePreviewLive', async (_cid, agentId) => {
    return agentManagerService.ensurePreviewLive(agentId as string);
  });

  kartonService.registerProcedureHandler(
    'agent.clearDeliveryPendingDiffs',
    async (_cid, agentId, filePath) => {
      agentManagerService.clearDeliveryPendingDiffs(
        agentId as string,
        filePath as string | undefined,
      );
    },
  );

  kartonService.registerProcedureHandler('agent.approveAction', async (_cid, agentId, toolId) => {
    agentManagerService.resolveApproval(agentId as string, toolId as string, 'approved');
  });

  kartonService.registerProcedureHandler('agent.rejectAction', async (_cid, agentId, toolId) => {
    agentManagerService.resolveApproval(agentId as string, toolId as string, 'rejected');
  });

  kartonService.registerProcedureHandler(
    'agent.rewindToCheckpoint',
    async (_cid, agentId, checkpointIdx) => {
      await agentManagerService.rewindToCheckpoint(agentId as string, checkpointIdx as number);
    },
  );

  kartonService.registerProcedureHandler(
    'agent.editUserMessage',
    async (_cid, agentId, messageIdx, content) => {
      await agentManagerService.editUserMessage(
        agentId as string,
        messageIdx as number,
        content as string,
      );
    },
  );

  // File system procedures
  kartonService.registerProcedureHandler('fileSystem.listDirectory', async (_cid, dirPath) => {
    return fileSystemService.listDirectory(dirPath as string);
  });

  kartonService.registerProcedureHandler('fileSystem.readFile', async (_cid, filePath) => {
    return fileSystemService.readFile(filePath as string);
  });

  kartonService.registerProcedureHandler(
    'fileSystem.writeFile',
    async (_cid, filePath, content) => {
      return fileSystemService.writeFile(filePath as string, content as string);
    },
  );

  kartonService.registerProcedureHandler(
    'fileSystem.searchFiles',
    async (_cid, query, roots, opts) => {
      return fileSystemService.searchFiles(
        query as string,
        roots as string[],
        opts as { isRegex?: boolean; includeGitignored?: boolean } | undefined,
      );
    },
  );

  kartonService.registerProcedureHandler(
    'fileSystem.createEntry',
    async (_cid, entryPath, isDirectory) => {
      return fileSystemService.createEntry(entryPath as string, isDirectory as boolean);
    },
  );

  kartonService.registerProcedureHandler(
    'fileSystem.deleteEntry',
    async (_cid, entryPath, recursive) => {
      return fileSystemService.deleteEntry(entryPath as string, recursive as boolean);
    },
  );

  kartonService.registerProcedureHandler(
    'fileSystem.renameEntry',
    async (_cid, oldPath, newPath) => {
      return fileSystemService.renameEntry(oldPath as string, newPath as string);
    },
  );

  kartonService.registerProcedureHandler('fileSystem.getGitStatus', async (_cid, workspacePath) => {
    return fileSystemService.getGitStatus(workspacePath as string);
  });

  kartonService.registerProcedureHandler('fileSystem.openInFinder', async (_cid, entryPath) => {
    await shell.showItemInFolder(entryPath as string);
  });

  // RIAF procedures
  kartonService.registerProcedureHandler('riaf.indexWorkspace', async (_cid, rootPath) => {
    const root = rootPath as string;
    await riafManagerService.indexWorkspace(root);
    const profile = await riafManagerService.getWorkspaceProfile(root);
    kartonService.setState((draft) => {
      draft.riaf[root] = {
        status: 'ready',
        profile,
        lastIndexedAt: Date.now(),
      };
    });
  });

  kartonService.registerProcedureHandler(
    'riaf.searchCodebase',
    async (_cid, workspacePath, query, maxResults) => {
      return riafManagerService.searchCodebase(
        workspacePath as string,
        query as string,
        maxResults as number,
      );
    },
  );

  kartonService.registerProcedureHandler(
    'riaf.searchSymbols',
    async (_cid, workspacePath, query, maxResults) => {
      return riafManagerService.searchSymbols(
        workspacePath as string,
        query as string,
        maxResults as number,
      );
    },
  );

  kartonService.registerProcedureHandler('riaf.getFileOutline', async (_cid, filePath) => {
    const workspacePath = path.dirname(filePath as string);
    return riafManagerService.getFileOutline(workspacePath, filePath as string);
  });

  kartonService.registerProcedureHandler('riaf.getWorkspaceProfile', async (_cid, rootPath) => {
    return riafManagerService.getWorkspaceProfile(rootPath as string);
  });

  // Terminal procedures
  kartonService.registerProcedureHandler('terminal.create', async (_cid, opts) => {
    return terminalService.create(opts as { cwd?: string; agentId?: string });
  });

  kartonService.registerProcedureHandler('terminal.write', async (_cid, terminalId, data) => {
    terminalService.write(terminalId as string, data as string);
  });

  kartonService.registerProcedureHandler(
    'terminal.resize',
    async (_cid, terminalId, cols, rows) => {
      terminalService.resize(terminalId as string, cols as number, rows as number);
    },
  );

  kartonService.registerProcedureHandler('terminal.kill', async (_cid, terminalId) => {
    terminalService.kill(terminalId as string);
  });

  kartonService.registerProcedureHandler('terminal.getOutputBuffer', async (_cid, terminalId) => {
    return terminalService.getOutputBuffer(terminalId as string);
  });

  kartonService.registerProcedureHandler('preview.probeUrl', async (_cid, url) => {
    return previewService.probePreviewUrl(url as string);
  });

  // Settings procedures
  kartonService.registerProcedureHandler('settings.get', async () => {
    return settingsService.webSettings;
  });

  kartonService.registerProcedureHandler('settings.update', async (_cid, partial) => {
    await settingsService.update(partial as Partial<typeof settingsService.webSettings>);
    agentManagerService.onSettingsUpdated(settingsService.agentSettings);
    if (
      partial !== null &&
      typeof partial === 'object' &&
      ('mcpServers' in partial || 'network' in partial)
    ) {
      void syncMcpServers();
    }
  });

  kartonService.registerProcedureHandler(
    'settings.getAvailableModels',
    async (_cid, providerName) => {
      return llmGatewayService.listModels(
        providerName as Parameters<typeof llmGatewayService.listModels>[0],
        settingsService.webSettings.settingsOfProvider,
      );
    },
  );

  kartonService.registerProcedureHandler(
    'settings.testProviderConnection',
    async (_cid, providerName) => {
      try {
        const models = await llmGatewayService.listModels(
          providerName as Parameters<typeof llmGatewayService.listModels>[0],
          settingsService.webSettings.settingsOfProvider,
        );
        return { ok: models.length >= 0 };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) };
      }
    },
  );

  kartonService.registerProcedureHandler('settings.importMcpConfig', async () => {
    const filePath = await windowService.openJsonFilePicker();
    if (!filePath) return { imported: 0, skipped: 0 };
    const content = await import('fs/promises').then((fs) => fs.readFile(filePath, 'utf-8'));
    const parsed = parseMcpJsonContent(content, { configSource: 'global' });
    const existingNames = new Set(
      settingsService.webSettings.mcpServers.map((s) => s.name.toLowerCase()),
    );
    const toImport = mapImportedMcpServers(
      parsed.filter((s) => !existingNames.has(s.name.toLowerCase())),
    );
    const skipped = parsed.length - toImport.length;
    if (toImport.length > 0) {
      await settingsService.update({
        mcpServers: [...settingsService.webSettings.mcpServers, ...toImport],
      });
      void syncMcpServers();
    }
    return { imported: toImport.length, skipped };
  });

  kartonService.registerProcedureHandler(
    'settings.resolveMcpPreset',
    async (_cid, presetId, options) => {
      const opts = (options ?? {}) as { filesystemRoots?: string[] };
      return resolveMcpPresetConfig(presetId as string, {
        offlineResolution: settingsService.webSettings.network.mcpOfflineResolution,
        userDataPath: app.getPath('userData'),
        filesystemRoots: opts.filesystemRoots,
      });
    },
  );

  // MCP procedures
  kartonService.registerProcedureHandler('mcp.testServer', async (_cid, cfg) => {
    return mcpClientService.testServer(cfg as Parameters<typeof mcpClientService.testServer>[0]);
  });

  kartonService.registerProcedureHandler('mcp.getServerLogs', async (_cid, serverId) => {
    return mcpClientService.getServerLogs(serverId as string);
  });

  kartonService.registerProcedureHandler('mcp.listTools', async (_cid, serverId) => {
    return mcpClientService.listToolsForServer(serverId as string);
  });

  // Workspace procedures
  kartonService.registerProcedureHandler('workspace.openPicker', async () => {
    const picked = await windowService.openFolderPicker();
    if (picked) {
      const agentId = agentManagerService.ensureAgentForWorkspace([picked]);
      await fileSystemService.mountWorkspace(picked, agentId);
      await recentWorkspacesStore.add(picked);
      await mcpConfigLoader.watchWorkspace(picked);
      void syncMcpServers();
    }
    return picked;
  });

  kartonService.registerProcedureHandler('workspace.refreshTree', async (_cid, mountKey) => {
    await fileSystemService.refreshWorkspaceTree(mountKey as string);
  });

  kartonService.registerProcedureHandler(
    'workspace.connect',
    async (_cid, opts) => {
      const result = await workspaceCoordinator.connect(
        opts as { rootPath: string; createAgent?: boolean },
      );
      const mount = kartonService.state.workspaceMounts.find((m) => m.key === result.mountKey);
      if (mount) {
        await mcpConfigLoader.watchWorkspace(mount.rootPath);
        void syncMcpServers();
      }
      return result;
    },
  );

  kartonService.registerProcedureHandler(
    'workspace.connectFromPicker',
    async (_cid, opts) => {
      const result = await workspaceCoordinator.connectFromPicker(
        opts as { createAgent?: boolean } | undefined,
      );
      if (result.mountKey) {
        const mount = kartonService.state.workspaceMounts.find((m) => m.key === result.mountKey);
        if (mount) {
          await mcpConfigLoader.watchWorkspace(mount.rootPath);
          void syncMcpServers();
        }
      }
      return result;
    },
  );

  kartonService.registerProcedureHandler('workspace.selectActive', async (_cid, mountKey) => {
    workspaceCoordinator.selectActive(mountKey as string);
  });

  kartonService.registerProcedureHandler('workspace.disconnect', async (_cid, mountKey) => {
    const mount = kartonService.state.workspaceMounts.find((m) => m.key === mountKey);
    workspaceCoordinator.disconnect(mountKey as string);
    if (mount) {
      mcpConfigLoader.unwatchWorkspace(mount.rootPath);
      void syncMcpServers();
    }
  });

  kartonService.registerProcedureHandler(
    'workspace.setAgentRailGroupBy',
    async (_cid, mode) => {
      workspaceCoordinator.setAgentRailGroupBy(mode as 'date' | 'workspace');
    },
  );

  kartonService.registerProcedureHandler(
    'workspace.setFilterByActiveWorkspace',
    async (_cid, enabled) => {
      workspaceCoordinator.setFilterByActiveWorkspace(enabled as boolean);
    },
  );

  kartonService.registerProcedureHandler(
    'workspace.setRailNewAgentWorkspace',
    async (_cid, mountKey) => {
      workspaceCoordinator.setRailNewAgentWorkspace(mountKey as string | null);
    },
  );

  kartonService.registerProcedureHandler('workspace.getRecentWorkspaces', async () => {
    return workspaceCoordinator.getRecentWorkspaces();
  });

  kartonService.registerProcedureHandler(
    'workspace.bootstrapPreview',
    async (_cid, opts) => {
      return agentManagerService.bootstrapWorkspacePreview(
        opts as { rootPath: string; mountKey: string },
      );
    },
  );

  kartonService.registerProcedureHandler('agent.mountWorkspace', async (_cid, agentId, rootPath) => {
    agentManagerService.mountWorkspaceOnAgent(agentId as string, rootPath as string);
    const key = await fileSystemService.mountWorkspace(rootPath as string, agentId as string);
    return { key };
  });

  kartonService.registerProcedureHandler('agent.unmountWorkspace', async (_cid, agentId, key) => {
    fileSystemService.unmountWorkspace(key as string, agentId as string);
  });

  // NexusDesk: Context Agent procedures
  kartonService.registerProcedureHandler('contextAgent.create', async (_cid, workspacePath, role) => {
    const agentId = agentManagerService.createContextAgent(
      workspacePath as string,
      role as import('@nexus/shared-types').ContextAgent['role'],
    );
    return { agentId };
  });

  kartonService.registerProcedureHandler('contextAgent.updateSystemPrompt', async (_cid, agentId, systemPrompt) => {
    agentManagerService.updateContextAgentPrompt(agentId as string, systemPrompt as string);
  });

  kartonService.registerProcedureHandler('contextAgent.getMemory', async (_cid, workspacePath) => {
    return workspaceMemoryService.getMemory(workspacePath as string);
  });

  kartonService.registerProcedureHandler('contextAgent.refreshMemory', async (_cid, workspacePath) => {
    await workspaceMemoryService.refreshMemory(workspacePath as string);
  });

  // NexusDesk: Rules procedures
  kartonService.registerProcedureHandler('rules.list', async (_cid, workspacePath) => {
    return rulesEngineService.listRules(workspacePath as string | undefined);
  });

  kartonService.registerProcedureHandler('rules.create', async (_cid, rule) => {
    return rulesEngineService.createRule(rule as Parameters<typeof rulesEngineService.createRule>[0]);
  });

  kartonService.registerProcedureHandler('rules.update', async (_cid, id, partial) => {
    rulesEngineService.updateRule(id as string, partial as Parameters<typeof rulesEngineService.updateRule>[1]);
  });

  kartonService.registerProcedureHandler('rules.delete', async (_cid, id) => {
    rulesEngineService.deleteRule(id as string);
  });

  kartonService.registerProcedureHandler('rules.injectIntoPrompt', async (_cid, workspacePath) => {
    return rulesEngineService.injectIntoPrompt(workspacePath as string);
  });

  // NexusDesk: Attachment procedures
  kartonService.registerProcedureHandler('attachment.process', async (_cid, filePath) => {
    return attachmentService.processFile(filePath as string);
  });

  kartonService.registerProcedureHandler('attachment.processBase64', async (_cid, base64, fileName) => {
    return attachmentService.processBase64(base64 as string, fileName as string);
  });

  kartonService.registerProcedureHandler('attachment.delete', async (_cid, id) => {
    attachmentService.deleteAttachment(id as string);
  });

  // NexusDesk: Meeting minutes procedures
  kartonService.registerProcedureHandler('meeting.generateMinutes', async (_cid, request) => {
    const jobId = meetingMinutesService.startGeneration(
      request as import('@nexus/shared-types').MeetingMinutesRequest,
    );
    return { jobId };
  });

  kartonService.registerProcedureHandler('meeting.getResult', async (_cid, jobId) => {
    return meetingMinutesService.getResult(jobId as string);
  });

  kartonService.registerProcedureHandler('meeting.exportMarkdown', async (_cid, resultId) => {
    return meetingMinutesService.exportMarkdown(resultId as string);
  });

  kartonService.registerProcedureHandler('meeting.exportDocx', async (_cid, resultId) => {
    return meetingMinutesService.exportMarkdown(resultId as string);
  });

  // NexusDesk: Workspace memory procedures
  kartonService.registerProcedureHandler('workspace.getMemory', async (_cid, workspacePath) => {
    return workspaceMemoryService.getMemory(workspacePath as string);
  });

  kartonService.registerProcedureHandler('workspace.indexWorkspace', async (_cid, workspacePath) => {
    await riafManagerService.indexWorkspace(workspacePath as string);
  });

  kartonService.registerProcedureHandler('ui.setActivePanel', async (_cid, panel) => {
    kartonService.setState((draft) => {
      draft.ui.activePanel = panel as 'chat' | 'workspace' | 'meeting' | 'settings';
    });
  });

  kartonService.registerProcedureHandler('ui.setRulesEditorOpen', async (_cid, open) => {
    kartonService.setState((draft) => {
      draft.ui.rulesEditorOpen = open as boolean;
    });
  });

  kartonService.registerProcedureHandler('ui.setFileTreeOpen', async (_cid, open) => {
    kartonService.setState((draft) => {
      draft.ui.fileTreeOpen = open as boolean;
    });
  });

  kartonService.registerProcedureHandler('ui.setThemeMode', async (_cid, mode) => {
    kartonService.setState((draft) => {
      draft.ui.themeMode = mode as 'light' | 'dark' | 'system';
    });
  });

  windowService = await WindowService.create({ kartonService });
  workspaceCoordinator.setWindowService(windowService);

  buildNativeMacOSMenu({
    onNewAgent: () => {
      const activeKey = kartonService.state.activeWorkspaceKey;
      const mount =
        kartonService.state.workspaceMounts.find((m) => m.key === activeKey) ??
        kartonService.state.workspaceMounts[0];
      if (mount) {
        agentManagerService.createAgent({ workspacePaths: [mount.rootPath] });
      }
    },
    onOpenFolder: () => {
      void (async () => {
        const picked = await windowService.openFolderPicker();
        if (picked) {
          const agentId = agentManagerService.ensureAgentForWorkspace([picked]);
          await fileSystemService.mountWorkspace(picked, agentId);
          void rulesEngineService.watchNexusRulesFile(picked);
        }
      })();
    },
    onOpenSettings: () => windowService.sendMenuAction('open-settings'),
    onAnalyseRepository: () => {
      void (async () => {
        const root =
          kartonService.state.workspaceMounts[0]?.rootPath ??
          Object.values(kartonService.state.agents)[0]?.mountedWorkspacePaths[0];
        if (!root) return;
        await riafManagerService.indexWorkspace(root);
        const profile = await riafManagerService.getWorkspaceProfile(root);
        kartonService.setState((draft) => {
          draft.riaf[root] = {
            status: 'ready',
            profile,
            lastIndexedAt: Date.now(),
          };
        });
      })();
    },
    onCancelRun: () => {
      const activeId = kartonService.state.activeAgentId;
      if (activeId) agentManagerService.cancelAgent(activeId);
    },
    onSave: () => windowService.sendMenuAction('save-file'),
    getWindow: () => windowService.getBrowserWindow(),
  });

  app.on('will-quit', async (event) => {
    event.preventDefault();
    await mcpClientService.stopAll(3000);
    await mcpConfigLoader.stop();
    threadPersistenceService.close();
    workspaceMemoryService.teardown();
    rulesEngineService.close();
    await Promise.all([terminalService.teardown(), riafManagerService.teardown()]);
    await kartonService.teardown();
    app.exit(0);
  });
}
