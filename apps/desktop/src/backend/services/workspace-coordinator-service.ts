import path from 'path';
import type { KartonService } from './karton-service.js';
import type { AgentManagerService } from './agent-manager-service.js';
import type { FileSystemService } from './file-system-service.js';
import type { RecentWorkspacesStore } from './recent-workspaces-store.js';
import type { WindowService } from './window-service.js';

export class WorkspaceCoordinatorService {
  private kartonService: KartonService;
  private fileSystemService: FileSystemService;
  private agentManagerService: AgentManagerService;
  private recentWorkspaces: RecentWorkspacesStore;
  private windowService: WindowService | null = null;

  constructor(opts: {
    kartonService: KartonService;
    fileSystemService: FileSystemService;
    agentManagerService: AgentManagerService;
    recentWorkspaces: RecentWorkspacesStore;
  }) {
    this.kartonService = opts.kartonService;
    this.fileSystemService = opts.fileSystemService;
    this.agentManagerService = opts.agentManagerService;
    this.recentWorkspaces = opts.recentWorkspaces;
  }

  setWindowService(windowService: WindowService): void {
    this.windowService = windowService;
  }

  async getRecentWorkspaces(): Promise<string[]> {
    const stored = await this.recentWorkspaces.load();
    const mounted = this.kartonService.state.workspaceMounts.map((m) => m.rootPath);
    return [...new Set([...mounted, ...stored])];
  }

  async connect(opts: { rootPath: string; createAgent?: boolean }): Promise<{
    mountKey: string;
    agentId: string | null;
  }> {
    const normalized = path.resolve(opts.rootPath);
    const mountKey = await this.fileSystemService.mountWorkspace(normalized);
    await this.recentWorkspaces.add(normalized);

    this.kartonService.setState((draft) => {
      draft.activeWorkspaceKey = mountKey;
      draft.railNewAgentWorkspaceKey = mountKey;
      draft.ui.filterAgentsByActiveWorkspace = true;
    });
    this.agentManagerService.syncActiveAgentToWorkspace(normalized);

    if (opts.createAgent) {
      const agentId = this.agentManagerService.ensureAgentForWorkspace([normalized]);
      await this.fileSystemService.mountWorkspace(normalized, agentId);
      return { mountKey, agentId };
    }

    return { mountKey, agentId: this.kartonService.state.activeAgentId };
  }

  async connectFromPicker(opts?: { createAgent?: boolean }): Promise<{
    mountKey: string | null;
    agentId: string | null;
  }> {
    if (!this.windowService) {
      return { mountKey: null, agentId: null };
    }
    const picked = await this.windowService.openFolderPicker();
    if (!picked) return { mountKey: null, agentId: null };
    const result = await this.connect({
      rootPath: picked,
      createAgent: opts?.createAgent ?? false,
    });
    return result;
  }

  selectActive(mountKey: string): void {
    const mount = this.kartonService.state.workspaceMounts.find((m) => m.key === mountKey);
    if (!mount) return;
    this.kartonService.setState((draft) => {
      draft.activeWorkspaceKey = mountKey;
      draft.railNewAgentWorkspaceKey = mountKey;
      draft.ui.filterAgentsByActiveWorkspace = true;
    });
    this.agentManagerService.syncActiveAgentToWorkspace(mount.rootPath);
  }

  disconnect(mountKey: string): void {
    this.fileSystemService.disconnectWorkspace(mountKey);
  }

  setAgentRailGroupBy(mode: 'date' | 'workspace'): void {
    this.kartonService.setState((draft) => {
      draft.ui.agentRailGroupBy = mode;
    });
  }

  setFilterByActiveWorkspace(enabled: boolean): void {
    this.kartonService.setState((draft) => {
      draft.ui.filterAgentsByActiveWorkspace = enabled;
    });
  }

  setRailNewAgentWorkspace(mountKey: string | null): void {
    this.kartonService.setState((draft) => {
      draft.railNewAgentWorkspaceKey = mountKey;
      if (mountKey) {
        draft.activeWorkspaceKey = mountKey;
      }
    });
  }
}
