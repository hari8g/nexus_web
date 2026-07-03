import { useCallback, useEffect, useMemo, useState } from 'react';
import { Command } from 'cmdk';
import {
  Bot,
  File,
  FilePlus,
  FolderOpen,
  Moon,
  Search,
  Settings,
  Sun,
  ToggleLeft,
  UserPlus,
} from 'lucide-react';
import type { NexusAppState } from '@nexus/shared-types';
import { useKartonProcedure, useKartonState } from '../hooks/use-karton';
import { useThemeModeControl } from '../hooks/use-theme-mode';
import { useLayout } from '../lib/layout-context';
import { useEditor } from '../screens/main-content/editor-context';
import { collectWorkspaceEntries } from '../lib/chat-staging';
import { resolveActiveMount } from '../lib/workspace-utils';

type SettingsSectionId =
  | 'appearance'
  | 'models'
  | 'agent'
  | 'mcp'
  | 'network'
  | 'rules'
  | 'meeting-minutes'
  | 'nexusdesk'
  | 'about';

function flattenFileTree(
  fileTree: NexusAppState['fileTree'],
  mountKey: string | null | undefined,
): { path: string; name: string }[] {
  if (!mountKey) return [];
  const nodes = fileTree[mountKey];
  if (!Array.isArray(nodes)) return [];
  return collectWorkspaceEntries(nodes)
    .filter((e) => e.kind === 'file')
    .map((e) => ({ path: e.path, name: e.name }));
}

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { agent, ui, fileSystem, workspace } = useKartonProcedure();
  const agents = useKartonState((s) => s.agents);
  const activeAgentId = useKartonState((s) => s.activeAgentId);
  const fileTree = useKartonState((s) => s.fileTree);
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const activeWorkspaceKey = useKartonState((s) => s.activeWorkspaceKey);
  const chatMode = useKartonState((s) =>
    activeAgentId ? (s.agents[activeAgentId]?.chatMode ?? s.settings.chatMode) : s.settings.chatMode,
  );
  const { openEditor, setContentPaneOpen } = useLayout();
  const { openFile } = useEditor();
  const { themeMode, setThemeMode } = useThemeModeControl();
  const [query, setQuery] = useState('');

  const activeMount = resolveActiveMount(workspaceMounts, activeWorkspaceKey);
  const files = useMemo(
    () => flattenFileTree(fileTree, activeMount?.key),
    [activeMount?.key, fileTree],
  );

  const agentRows = useMemo(
    () =>
      Object.values(agents)
        .sort((a, b) => (b.thread.updatedAt ?? 0) - (a.thread.updatedAt ?? 0))
        .map((a) => ({
          id: a.id,
          label: a.displayName ?? a.thread.displayName ?? 'Untitled chat',
        })),
    [agents],
  );

  const close = useCallback(() => {
    onOpenChange(false);
    setQuery('');
  }, [onOpenChange]);

  const openSettingsSection = (section: SettingsSectionId) => {
    void ui.setActivePanel('settings');
    window.dispatchEvent(
      new CustomEvent('nexus:open-settings-section', { detail: { section } }),
    );
    close();
  };

  const runAction = async (action: () => void | Promise<void>) => {
    await action();
    close();
  };

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/40 px-4 pt-[12vh]">
      <button type="button" className="absolute inset-0" aria-label="Close palette" onClick={close} />
      <Command
        className="relative z-10 w-full max-w-xl overflow-hidden rounded-xl border border-border-subtle bg-bg-elevated shadow-2xl"
        shouldFilter
      >
        <div className="flex items-center gap-2 border-b border-border-subtle px-3">
          <Search size={14} className="shrink-0 text-fg-tertiary" />
          <Command.Input
            value={query}
            onValueChange={setQuery}
            placeholder="Search files, agents, actions…"
            className="h-11 w-full bg-transparent text-sm text-fg-primary outline-none placeholder:text-fg-tertiary"
            autoFocus
          />
        </div>
        <Command.List className="max-h-[min(420px,50vh)] overflow-y-auto p-1.5">
          <Command.Empty className="px-3 py-6 text-center text-[12px] text-fg-tertiary">
            No results.
          </Command.Empty>

          <Command.Group heading="Files" className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-tertiary">
            {files.map((file) => (
              <Command.Item
                key={file.path}
                value={`file ${file.name} ${file.path}`}
                onSelect={() =>
                  void runAction(async () => {
                    setContentPaneOpen(true);
                    openEditor();
                    await openFile(file.path);
                  })
                }
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[12px] text-fg-secondary aria-selected:bg-bg-overlay aria-selected:text-fg-primary"
              >
                <File size={13} className="shrink-0 text-fg-tertiary" />
                <span className="truncate font-mono">{file.name}</span>
              </Command.Item>
            ))}
          </Command.Group>

          <Command.Group heading="Agents" className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-tertiary">
            {agentRows.map((row) => (
              <Command.Item
                key={row.id}
                value={`agent ${row.label} ${row.id}`}
                onSelect={() => void runAction(() => agent.select(row.id))}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[12px] text-fg-secondary aria-selected:bg-bg-overlay aria-selected:text-fg-primary"
              >
                <Bot size={13} className="shrink-0 text-nexus-blue" />
                <span className="truncate">{row.label}</span>
              </Command.Item>
            ))}
          </Command.Group>

          <Command.Group heading="Actions" className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-tertiary">
            <Command.Item
              value="action new agent"
              onSelect={() =>
                void runAction(async () => {
                  const root = activeMount?.rootPath;
                  if (root) {
                    await agent.create({ workspacePaths: [root] });
                  } else {
                    await workspace.connectFromPicker({ createAgent: true });
                  }
                })
              }
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[12px] aria-selected:bg-bg-overlay"
            >
              <UserPlus size={13} /> New Agent
            </Command.Item>
            <Command.Item
              value="action new file workspace"
              onSelect={() =>
                void runAction(async () => {
                  const root = activeMount?.rootPath;
                  if (!root) return;
                  const name = window.prompt('New file path (relative to workspace)', 'untitled.ts');
                  if (!name?.trim()) return;
                  const full = `${root.replace(/\\/g, '/').replace(/\/+$/, '')}/${name.trim().replace(/^\/+/, '')}`;
                  await fileSystem.createEntry(full, false);
                  setContentPaneOpen(true);
                  openEditor();
                  await openFile(full);
                })
              }
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[12px] aria-selected:bg-bg-overlay"
            >
              <FilePlus size={13} /> New File in workspace
            </Command.Item>
            <Command.Item
              value="action toggle mode chat build"
              onSelect={() =>
                void runAction(async () => {
                  if (!activeAgentId) return;
                  const next = chatMode === 'agent' ? 'gather' : 'agent';
                  await agent.setMode(activeAgentId, next);
                })
              }
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[12px] aria-selected:bg-bg-overlay"
            >
              <ToggleLeft size={13} /> Toggle Chat / Build mode
            </Command.Item>
            <Command.Item
              value="action open settings"
              onSelect={() => openSettingsSection('models')}
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[12px] aria-selected:bg-bg-overlay"
            >
              <Settings size={13} /> Open Settings
            </Command.Item>
            <Command.Item
              value="action toggle theme light dark"
              onSelect={() =>
                void runAction(async () => {
                  setThemeMode(themeMode === 'dark' ? 'light' : 'dark');
                })
              }
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[12px] aria-selected:bg-bg-overlay"
            >
              {themeMode === 'dark' ? <Sun size={13} /> : <Moon size={13} />} Toggle theme
            </Command.Item>
            <Command.Item
              value="action open workspace picker"
              onSelect={() =>
                void runAction(async () => {
                  await workspace.connectFromPicker({ createAgent: false });
                })
              }
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[12px] aria-selected:bg-bg-overlay"
            >
              <FolderOpen size={13} /> Open workspace folder
            </Command.Item>
          </Command.Group>

          <Command.Group heading="Settings" className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-tertiary">
            {(
              [
                ['models', 'Models & Providers'],
                ['mcp', 'MCP Servers'],
                ['network', 'Network'],
                ['agent', 'Agent Behavior'],
                ['appearance', 'Appearance'],
              ] as const
            ).map(([id, label]) => (
              <Command.Item
                key={id}
                value={`settings ${label}`}
                onSelect={() => openSettingsSection(id)}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[12px] aria-selected:bg-bg-overlay"
              >
                <Settings size={13} /> {label}
              </Command.Item>
            ))}
          </Command.Group>
        </Command.List>
      </Command>
    </div>
  );
}

export function useCommandPaletteShortcut(onToggle: () => void): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onToggle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onToggle]);
}
