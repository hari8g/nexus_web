import { useMemo } from 'react';
import { Bot, Sparkles, Square, Trash2, Unplug } from 'lucide-react';
import { MpsLogo } from '../../components/mps-logo';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import {
  AGENT_STATUS_DOT,
  AGENT_STATUS_LABEL,
  getAgentStatus,
  isAgentRunning,
} from '../../lib/agent-status';
import {
  agentBelongsToWorkspace,
  getAgentWorkspaceLabel,
  groupAgentsByWorkspace,
  mountForAgent,
} from '../../lib/workspace-utils';
import type { AgentInstanceState } from '@nexus/shared-types';
import { getAgentDisplayName } from '@shared/agent-display-name';

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function groupLabel(updatedAt: number): string {
  const today = startOfDay(Date.now());
  const yesterday = today - 86_400_000;
  const day = startOfDay(updatedAt);
  if (day >= today) return 'Today';
  if (day >= yesterday) return 'Yesterday';
  return 'Earlier';
}

function workspaceInitial(label: string): string {
  const ch = label.trim().charAt(0);
  return ch ? ch.toUpperCase() : '?';
}

function workspaceAccent(label: string): string {
  const palette = [
    'from-nexus-blue/20 to-nexus-blue/5 text-nexus-blue',
    'from-nexus-purple/20 to-nexus-purple/5 text-nexus-purple',
    'from-nexus-green/20 to-nexus-green/5 text-nexus-green',
    'from-nexus-amber/20 to-nexus-amber/5 text-nexus-amber',
  ];
  let hash = 0;
  for (let i = 0; i < label.length; i++) {
    hash = (hash + label.charCodeAt(i) * (i + 1)) % palette.length;
  }
  return palette[hash] ?? palette[0];
}

function formatTime(updatedAt: number | undefined): string {
  if (!updatedAt) return '';
  const d = new Date(updatedAt);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  if (isToday) {
    return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function AgentRow({
  entry,
  isActive,
  workspaceBadge,
  onDelete,
  onStop,
  onSelect,
}: {
  entry: AgentInstanceState;
  isActive: boolean;
  workspaceBadge: string;
  onDelete: () => void;
  onStop?: () => void;
  onSelect: () => void;
}) {
  const status = getAgentStatus(entry);
  const running = isAgentRunning(entry);
  const preview =
    entry.thread.messages
      .slice()
      .reverse()
      .find((m) => m.role === 'user' || m.role === 'assistant') ?? null;
  const title = getAgentDisplayName(entry);
  const subtitle =
    preview && 'displayContent' in preview
      ? preview.displayContent.slice(0, 64)
      : title === 'New agent'
        ? 'Start a conversation'
        : title;
  const time = formatTime(entry.thread.updatedAt);

  return (
    <div className="group relative mx-2.5 mb-1">
      <button
        type="button"
        onClick={() => onSelect()}
        title={status !== 'idle' ? AGENT_STATUS_LABEL[status] : undefined}
        className={`relative flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2.5 text-left transition-all ${
          isActive
            ? 'bg-bg-elevated shadow-md ring-1 ring-nexus-blue/20'
            : 'hover:bg-bg-elevated/70'
        }`}
      >
        {isActive && (
          <span
            className="absolute bottom-2 left-0 top-2 w-0.5 rounded-full bg-gradient-to-b from-nexus-blue to-nexus-purple"
            aria-hidden
          />
        )}

        <div className="relative shrink-0">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ring-1 ring-border-subtle/80 ${
              isActive
                ? 'from-nexus-blue/15 to-nexus-purple/10'
                : 'from-bg-elevated to-bg-surface'
            }`}
          >
            {entry.thread.messages.length === 0 ? (
              <Sparkles size={15} className="text-nexus-blue/80" strokeWidth={1.75} />
            ) : (
              <Bot size={15} className="text-fg-secondary" strokeWidth={1.75} />
            )}
          </div>
          <span
            className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-bg-sidebar ${AGENT_STATUS_DOT[status]} ${
              status === 'working' ? 'animate-pulse' : ''
            }`}
          />
        </div>

        <div className="min-w-0 flex-1 pt-0.5">
          <div className="flex items-start justify-between gap-2">
            <span className="truncate text-[13px] font-medium leading-tight text-fg-primary">
              {title}
            </span>
            {time && (
              <span className="shrink-0 text-[10px] tabular-nums text-fg-tertiary">{time}</span>
            )}
          </div>
          <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-fg-tertiary">
            {subtitle}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-nexus-blue/8 px-1.5 py-0.5 text-[10px] font-medium text-nexus-blue/90 ring-1 ring-nexus-blue/10">
              {workspaceBadge}
            </span>
            {status !== 'idle' && status !== 'done' && (
              <span className="text-[10px] font-medium text-fg-secondary">
                {AGENT_STATUS_LABEL[status]}
              </span>
            )}
          </div>
        </div>
      </button>

      <div className="absolute right-1 top-1 flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        {running && onStop && (
          <button
            type="button"
            title="Stop agent"
            onClick={(e) => {
              e.stopPropagation();
              onStop();
            }}
            className="rounded-lg p-1.5 text-nexus-red hover:bg-nexus-red/10"
          >
            <Square size={12} fill="currentColor" />
          </button>
        )}
        <button
          type="button"
          title="Delete agent"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="rounded-lg p-1.5 text-fg-tertiary hover:bg-nexus-red/10 hover:text-nexus-red"
        >
          <Trash2 size={12} />
        </button>
      </div>
    </div>
  );
}

function WorkspaceGroupHeader({
  label,
  count,
  interactive = false,
  mountKey,
  onSelect,
  onDisconnect,
}: {
  label: string;
  count: number;
  interactive?: boolean;
  mountKey: string | null;
  onSelect?: () => void;
  onDisconnect?: () => void;
}) {
  const accent = workspaceAccent(label);

  const content = (
    <>
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-[11px] font-semibold ${accent}`}
      >
        {workspaceInitial(label)}
      </span>
      <span className="min-w-0 flex-1 truncate text-xs font-medium text-fg-secondary">
        {label}
      </span>
      <span className="shrink-0 rounded-full bg-bg-base/70 px-2 py-0.5 text-[10px] tabular-nums text-fg-tertiary">
        {count}
      </span>
    </>
  );

  if (!interactive) {
    return (
      <div className="mx-2.5 mb-1.5 mt-2 flex items-center gap-2 px-1.5 py-1 first:mt-1">
        {content}
      </div>
    );
  }

  return (
    <div className="group/header mx-2.5 mb-1.5 mt-2 flex items-center gap-1 first:mt-1">
      <button
        type="button"
        onClick={onSelect}
        disabled={!mountKey}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-bg-base/50 disabled:cursor-default"
      >
        {content}
      </button>
      {mountKey && onDisconnect && (
        <button
          type="button"
          title={`Disconnect ${label}`}
          onClick={onDisconnect}
          className="rounded-lg p-1.5 text-fg-tertiary opacity-0 transition-all hover:bg-bg-base/60 hover:text-nexus-red group-hover/header:opacity-100"
        >
          <Unplug size={11} />
        </button>
      )}
    </div>
  );
}

function DateGroupHeader({ label }: { label: string }) {
  return (
    <div className="mx-3 mb-1 mt-3 flex items-center gap-2 first:mt-1">
      <span className="text-[11px] font-medium text-fg-tertiary">{label}</span>
      <span className="h-px flex-1 bg-border-subtle/80" />
    </div>
  );
}

function EmptyAgentsState({ filtered }: { filtered: boolean }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-4">
        <MpsLogo size="lg" interactive framed />
      </div>
      <p className="text-sm font-medium text-fg-primary">
        {filtered ? 'No matching agents' : 'No agents yet'}
      </p>
      <p className="mt-1 max-w-[200px] text-[11px] leading-relaxed text-fg-tertiary">
        {filtered
          ? 'Try a different search or scope filter.'
          : 'Create your first agent to start building.'}
      </p>
    </div>
  );
}

export function AgentList({
  searchQuery = '',
  filterWorkspaceKey = null,
  onSelectWorkspace,
}: {
  searchQuery?: string;
  filterWorkspaceKey?: string | null;
  onSelectWorkspace?: (mountKey: string) => void;
}) {
  const agents = useKartonState((s) => s.agents);
  const activeAgentId = useKartonState((s) => s.activeAgentId);
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const groupBy = useKartonState((s) => s.ui.agentRailGroupBy);
  const { agent, workspace } = useKartonProcedure();

  const filterRootPath = filterWorkspaceKey
    ? workspaceMounts.find((m) => m.key === filterWorkspaceKey)?.rootPath ?? null
    : null;

  const entries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return Object.values(agents)
      .filter((entry) => {
        if (filterRootPath && !agentBelongsToWorkspace(entry, filterRootPath)) return false;
        if (!q) return true;
        const name = getAgentDisplayName(entry).toLowerCase();
        const ws = getAgentWorkspaceLabel(entry, workspaceMounts).toLowerCase();
        const preview = entry.thread.messages
          .slice()
          .reverse()
          .find((m) => m.role === 'user' || m.role === 'assistant');
        const text =
          preview && 'displayContent' in preview ? preview.displayContent.toLowerCase() : '';
        return name.includes(q) || text.includes(q) || ws.includes(q);
      })
      .sort((a, b) => (b.thread.updatedAt ?? 0) - (a.thread.updatedAt ?? 0));
  }, [agents, searchQuery, filterRootPath, workspaceMounts]);

  const handleDelete = (agentId: string, name: string) => {
    const label = name || 'this agent';
    if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;
    void agent.delete(agentId);
  };

  const scopeAll = filterWorkspaceKey === null;

  const handleSelectAgent = (entry: AgentInstanceState) => {
    void agent.select(entry.id);
    const mount = mountForAgent(entry, workspaceMounts);
    if (mount) {
      void workspace.selectActive(mount.key);
      void workspace.setRailNewAgentWorkspace(mount.key);
    }
  };

  const renderAgentRow = (entry: AgentInstanceState) => (
    <AgentRow
      key={entry.id}
      entry={entry}
      isActive={entry.id === activeAgentId}
      workspaceBadge={getAgentWorkspaceLabel(entry, workspaceMounts)}
      onSelect={() => handleSelectAgent(entry)}
      onDelete={() =>
        handleDelete(entry.id, getAgentDisplayName(entry))
      }
      onStop={
        isAgentRunning(entry) ? () => void agent.cancelRun(entry.id) : undefined
      }
    />
  );

  const handleDisconnectWorkspace = (displayName: string, mountKey: string) => {
    if (
      !window.confirm(
        `Disconnect "${displayName}"? The folder will be removed from NexusDesk but agents are kept.`,
      )
    ) {
      return;
    }
    void workspace.disconnect(mountKey);
  };

  const dateGroups = useMemo(() => {
    const map = new Map<string, typeof entries>();
    for (const entry of entries) {
      const label = groupLabel(entry.thread.updatedAt ?? Date.now());
      const list = map.get(label) ?? [];
      list.push(entry);
      map.set(label, list);
    }
    const order = ['Today', 'Yesterday', 'Earlier'];
    return order
      .filter((k) => map.has(k))
      .map((k) => ({ label: k, items: map.get(k)! }));
  }, [entries]);

  const workspaceGroups = useMemo(
    () => groupAgentsByWorkspace(entries, workspaceMounts),
    [entries, workspaceMounts],
  );

  if (entries.length === 0) {
    return (
      <EmptyAgentsState filtered={Boolean(searchQuery || filterWorkspaceKey)} />
    );
  }

  if (groupBy === 'workspace') {
    return (
      <div className="pb-2 pt-0.5">
        {workspaceGroups.map((group) => {
          const isMounted = group.key !== '__none__' && workspaceMounts.some((m) => m.key === group.key);
          const mountKey = isMounted ? group.key : null;

          return (
            <div key={group.key}>
              <WorkspaceGroupHeader
                label={group.label}
                count={group.items.length}
                interactive={!scopeAll}
                mountKey={mountKey}
                onSelect={
                  !scopeAll && mountKey ? () => onSelectWorkspace?.(mountKey) : undefined
                }
                onDisconnect={
                  !scopeAll && mountKey
                    ? () => handleDisconnectWorkspace(group.label, mountKey)
                    : undefined
                }
              />
              {group.items.map((entry) => renderAgentRow(entry))}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="pb-2 pt-0.5">
      {dateGroups.map((group) => (
        <div key={group.label}>
          <DateGroupHeader label={group.label} />
          {group.items.map((entry) => renderAgentRow(entry))}
        </div>
      ))}
    </div>
  );
}
