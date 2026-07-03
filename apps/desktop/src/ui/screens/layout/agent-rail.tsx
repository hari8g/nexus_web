import { Coffee, FolderPlus, LayoutGrid, List, LogIn, Plus, Search, Settings } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { resolveNewAgentMount } from '../../lib/workspace-utils';
import { AgentList } from '../sidebar/agent-list';

function Chip({
  active,
  children,
  onClick,
  title,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
  title?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition-all ${
        active
          ? 'bg-nexus-blue/15 text-nexus-blue ring-1 ring-nexus-blue/20'
          : 'text-fg-tertiary hover:bg-bg-highlight hover:text-fg-secondary'
      }`}
    >
      {children}
    </button>
  );
}

export function AgentRail({ compact = false }: { compact?: boolean }) {
  const [search, setSearch] = useState('');
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const activeWorkspaceKey = useKartonState((s) => s.activeWorkspaceKey);
  const railNewAgentWorkspaceKey = useKartonState((s) => s.railNewAgentWorkspaceKey);
  const groupBy = useKartonState((s) => s.ui.agentRailGroupBy);
  const filterAgentsByActiveWorkspace = useKartonState(
    (s) => s.ui.filterAgentsByActiveWorkspace,
  );
  const [filterKey, setFilterKey] = useState<string | 'all'>(() =>
    activeWorkspaceKey && workspaceMounts.some((m) => m.key === activeWorkspaceKey)
      ? activeWorkspaceKey
      : 'all',
  );
  const { agent, workspace, ui } = useKartonProcedure();

  const newAgentMount = useMemo(() => {
    if (filterKey !== 'all') {
      return workspaceMounts.find((m) => m.key === filterKey) ?? null;
    }
    return resolveNewAgentMount(workspaceMounts, activeWorkspaceKey, railNewAgentWorkspaceKey);
  }, [filterKey, workspaceMounts, activeWorkspaceKey, railNewAgentWorkspaceKey]);

  useEffect(() => {
    if (filterKey !== 'all' && !workspaceMounts.some((m) => m.key === filterKey)) {
      setFilterKey('all');
    }
  }, [filterKey, workspaceMounts]);

  useEffect(() => {
    if (
      filterAgentsByActiveWorkspace &&
      activeWorkspaceKey &&
      workspaceMounts.some((m) => m.key === activeWorkspaceKey)
    ) {
      setFilterKey(activeWorkspaceKey);
    }
  }, [filterAgentsByActiveWorkspace, activeWorkspaceKey, workspaceMounts]);

  const hasWorkspace = workspaceMounts.length > 0;

  const handlePrimaryAction = async () => {
    if (!hasWorkspace) {
      await workspace.connectFromPicker({ createAgent: false });
      return;
    }
    if (newAgentMount) {
      await agent.create({ workspacePaths: [newAgentMount.rootPath] });
      return;
    }
    await agent.create({ workspacePaths: [workspaceMounts[0].rootPath] });
  };

  const workspaceSuffix = newAgentMount ? ` · ${newAgentMount.displayName}` : '';

  return (
    <div className="relative flex h-full min-h-0 flex-col nexus-panel-rail" data-tour="agent-rail">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-nexus-blue/[0.04] to-transparent" />

      <div className="relative shrink-0 space-y-3 px-3 pb-3 pt-3.5">
        <button
          type="button"
          data-tour="new-agent"
          onClick={() => void handlePrimaryAction()}
          title={
            hasWorkspace
              ? newAgentMount
                ? `Create agent in ${newAgentMount.rootPath}`
                : 'Create agent'
              : 'Connect a workspace before creating agents'
          }
          className={`group flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold tracking-tight transition-all active:scale-[0.99] ${
            hasWorkspace
              ? 'nexus-btn-primary'
              : 'bg-gradient-to-r from-nexus-amber to-orange-500 text-white shadow-lg shadow-nexus-amber/20 hover:opacity-95'
          } ${compact ? 'px-2 py-2' : ''}`}
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-white/20">
            {hasWorkspace ? (
              <Plus size={14} strokeWidth={2.5} />
            ) : (
              <FolderPlus size={14} strokeWidth={2.5} />
            )}
          </span>
          {!compact && (
            <span className="truncate">
              {hasWorkspace ? (
                <>
                  New agent
                  {workspaceSuffix && (
                    <span className="font-normal text-white/85">{workspaceSuffix}</span>
                  )}
                </>
              ) : (
                'Connect workspace'
              )}
            </span>
          )}
        </button>

        {!hasWorkspace && !compact && (
          <p className="px-1 text-center text-[10px] leading-snug text-fg-tertiary">
            Connect a project folder before creating agents.
          </p>
        )}

        <div className="relative">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-tertiary"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={compact ? 'Search…' : 'Search agents…'}
            className={`nexus-input shadow-sm ${compact ? 'pl-8 pr-2 py-2' : 'pl-9 pr-3 py-2'}`}
          />
        </div>

        {!compact && (
          <div className="space-y-2 rounded-xl border border-border-subtle bg-bg-elevated/60 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="nexus-section-label">View</span>
              <div className="flex rounded-lg bg-bg-surface p-0.5 ring-1 ring-border-subtle">
                <button
                  type="button"
                  onClick={() => void workspace.setAgentRailGroupBy('date')}
                  title="Group by date"
                  className={`flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium transition-colors ${
                    groupBy === 'date'
                      ? 'bg-bg-base text-fg-primary shadow-sm'
                      : 'text-fg-tertiary hover:text-fg-secondary'
                  }`}
                >
                  <List size={11} />
                  Date
                </button>
                <button
                  type="button"
                  onClick={() => void workspace.setAgentRailGroupBy('workspace')}
                  title="Group by workspace"
                  className={`flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium transition-colors ${
                    groupBy === 'workspace'
                      ? 'bg-bg-base text-fg-primary shadow-sm'
                      : 'text-fg-tertiary hover:text-fg-secondary'
                  }`}
                >
                  <LayoutGrid size={11} />
                  Workspace
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <span className="nexus-section-label">Scope</span>
              <div className="flex gap-1 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <Chip
                  active={filterKey === 'all'}
                  onClick={() => {
                    setFilterKey('all');
                    void workspace.setFilterByActiveWorkspace(false);
                    void workspace.setRailNewAgentWorkspace(null);
                  }}
                >
                  All
                </Chip>
                {workspaceMounts.map((mount) => (
                  <Chip
                    key={mount.key}
                    active={filterKey === mount.key}
                    title={mount.rootPath}
                    onClick={() => {
                      setFilterKey(mount.key);
                      void workspace.selectActive(mount.key);
                      void workspace.setRailNewAgentWorkspace(mount.key);
                      void workspace.setFilterByActiveWorkspace(true);
                    }}
                  >
                    {mount.displayName}
                  </Chip>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto" data-tour="agent-list">
        <AgentList
          searchQuery={search}
          filterWorkspaceKey={filterKey === 'all' ? null : filterKey}
        />
      </div>

      <div className="relative shrink-0 border-t border-border-subtle bg-bg-elevated/40 px-3 py-2.5 backdrop-blur-sm" data-tour="agent-rail-footer">
        <div className="flex items-center justify-between">
          <button
            type="button"
            className="flex min-w-0 items-center gap-1.5 rounded-lg px-1.5 py-1 text-[11px] text-fg-tertiary transition-colors hover:bg-bg-base/60 hover:text-fg-secondary"
          >
            <LogIn size={13} className="shrink-0 opacity-70" />
            <span className="truncate">Sign in</span>
          </button>
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              title="Run even while the lid is closed (coming soon)"
              className="rounded-lg p-1.5 text-fg-tertiary transition-colors hover:bg-bg-base/60 hover:text-fg-secondary"
            >
              <Coffee size={14} />
            </button>
            <button
              type="button"
              title="Settings"
              data-tour="settings-access"
              className="rounded-lg p-1.5 text-fg-tertiary transition-colors hover:bg-bg-base/60 hover:text-fg-primary"
              onClick={() => void ui.setActivePanel('settings')}
            >
              <Settings size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
