import { ChevronDown, Folder, FolderPlus, Plus, Unplug } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useKartonConnected, useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import {
  agentBelongsToWorkspace,
  resolveActiveMount,
  workspaceLabel,
} from '../../lib/workspace-utils';

export function WorkspaceBar() {
  const connected = useKartonConnected();
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const activeWorkspaceKey = useKartonState((s) => s.activeWorkspaceKey);
  const agents = useKartonState((s) => s.agents);
  const { workspace, agent } = useKartonProcedure();
  const [menuOpen, setMenuOpen] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [recentPaths, setRecentPaths] = useState<string[]>([]);

  const activeMount = resolveActiveMount(workspaceMounts, activeWorkspaceKey);
  const label = activeMount?.displayName ?? 'Connect workspace';

  const loadRecent = useCallback(async () => {
    try {
      const paths = await workspace.getRecentWorkspaces();
      setRecentPaths(paths);
    } catch {
      setRecentPaths([]);
    }
  }, [workspace]);

  useEffect(() => {
    if (menuOpen) void loadRecent();
  }, [menuOpen, loadRecent]);

  const selectWorkspace = async (mountKey: string, rootPath: string) => {
    await workspace.selectActive(mountKey);
    const match = Object.values(agents)
      .filter((entry) => agentBelongsToWorkspace(entry, rootPath))
      .sort((a, b) => (b.thread.updatedAt ?? 0) - (a.thread.updatedAt ?? 0))[0];
    if (match) {
      await agent.select(match.id);
    }
    setMenuOpen(false);
  };

  const handleConnectNew = async () => {
    if (!connected || connecting) return;
    setConnecting(true);
    try {
      await workspace.connectFromPicker({ createAgent: false });
      setMenuOpen(false);
    } finally {
      setConnecting(false);
    }
  };

  const handleConnectRecent = async (rootPath: string) => {
    if (!connected || connecting) return;
    setConnecting(true);
    try {
      const existing = workspaceMounts.find((m) => m.rootPath === rootPath);
      if (existing) {
        await selectWorkspace(existing.key, existing.rootPath);
        return;
      }
      const { mountKey } = await workspace.connect({ rootPath, createAgent: false });
      if (mountKey) setMenuOpen(false);
    } finally {
      setConnecting(false);
    }
  };

  const handleNewAgentInWorkspace = async () => {
    if (!activeMount) {
      await handleConnectNew();
      return;
    }
    await agent.create({ workspacePaths: [activeMount.rootPath] });
    setMenuOpen(false);
  };

  const handleDisconnect = async (mountKey: string, displayName: string) => {
    if (
      !window.confirm(
        `Disconnect "${displayName}"? The folder will be removed from NexusDesk but your agents and recent list are kept.`,
      )
    ) {
      return;
    }
    await workspace.disconnect(mountKey);
    if (workspaceMounts.length <= 1) {
      setMenuOpen(false);
    }
  };

  const mountedPaths = new Set(workspaceMounts.map((m) => m.rootPath));
  const recentNotMounted = recentPaths.filter((p) => !mountedPaths.has(p));

  return (
    <div className="flex shrink-0 items-center gap-1 border-t border-border-subtle bg-bg-elevated/40 px-3 py-2 backdrop-blur-sm">
      <div className="relative flex min-w-0 flex-1 items-center gap-1" data-tour="workspace-connect">
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-2.5 py-1.5 text-left text-xs text-fg-secondary shadow-sm transition-colors hover:bg-bg-overlay hover:text-fg-primary"
          title={activeMount?.rootPath ?? 'Select workspace'}
        >
          <Folder size={13} className="shrink-0 text-fg-tertiary" />
          <span className="truncate font-medium">{label}</span>
          <ChevronDown size={12} className="shrink-0 text-fg-tertiary" />
        </button>

        {menuOpen && (
          <>
            <button
              type="button"
              className="fixed inset-0 z-10 cursor-default"
              aria-label="Close workspace menu"
              onClick={() => setMenuOpen(false)}
            />
            <div className="absolute bottom-full left-0 z-20 mb-1 w-[min(320px,calc(100vw-2rem))] rounded-lg border border-border-default bg-bg-base py-1 shadow-lg">
              {workspaceMounts.length > 0 && (
                <>
                  <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-fg-tertiary">
                    Connected workspaces
                  </p>
                  {workspaceMounts.map((mount) => (
                    <div
                      key={mount.key}
                      className={`group flex items-center gap-0.5 pr-1 hover:bg-bg-surface ${
                        mount.key === activeMount?.key ? 'bg-bg-surface/80' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void selectWorkspace(mount.key, mount.rootPath)}
                        className="flex min-w-0 flex-1 flex-col gap-0.5 px-3 py-2 text-left"
                      >
                        <span className="text-xs font-medium text-fg-primary">{mount.displayName}</span>
                        <span className="truncate text-[10px] text-fg-tertiary">{mount.rootPath}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDisconnect(mount.key, mount.displayName)}
                        className="mr-1 rounded p-1.5 text-fg-tertiary opacity-60 transition-opacity hover:bg-bg-base hover:text-nexus-red group-hover:opacity-100"
                        title={`Disconnect ${mount.displayName}`}
                      >
                        <Unplug size={12} />
                      </button>
                    </div>
                  ))}
                </>
              )}

              {recentNotMounted.length > 0 && (
                <>
                  <div className="my-1 border-t border-border-subtle" />
                  <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-fg-tertiary">
                    Recent workspaces
                  </p>
                  {recentNotMounted.map((rootPath) => (
                    <button
                      key={rootPath}
                      type="button"
                      onClick={() => void handleConnectRecent(rootPath)}
                      className="flex w-full flex-col gap-0.5 px-3 py-2 text-left hover:bg-bg-surface"
                    >
                      <span className="text-xs font-medium text-fg-primary">
                        {workspaceLabel(rootPath)}
                      </span>
                      <span className="truncate text-[10px] text-fg-tertiary">{rootPath}</span>
                    </button>
                  ))}
                </>
              )}

              {workspaceMounts.length === 0 && recentNotMounted.length === 0 && (
                <p className="px-3 py-2 text-[11px] text-fg-tertiary">No workspaces connected yet</p>
              )}

              <div className="my-1 border-t border-border-subtle" />

              {activeMount && (
                <button
                  type="button"
                  onClick={() => void handleNewAgentInWorkspace()}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-fg-secondary hover:bg-bg-surface"
                >
                  <Plus size={12} className="shrink-0" />
                  New agent in {activeMount.displayName}
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleConnectNew()}
                disabled={connecting}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-nexus-blue hover:bg-bg-surface disabled:opacity-50"
              >
                <FolderPlus size={12} className="shrink-0" />
                Connect new workspace
              </button>
            </div>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={() => void handleConnectNew()}
        disabled={!connected || connecting}
        className="rounded-md p-1.5 text-fg-tertiary transition-colors hover:bg-bg-surface hover:text-fg-primary disabled:opacity-40"
        title="Connect new workspace"
      >
        <FolderPlus size={14} />
      </button>
    </div>
  );
}
