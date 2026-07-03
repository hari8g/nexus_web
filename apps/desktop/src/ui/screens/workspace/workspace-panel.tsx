import {
  ClipboardList,
  FolderOpen,
  MessageSquare,
  Plus,
  Settings,
} from 'lucide-react';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { cn } from '../../lib/utils';
import { ScrollPane } from '../../components/layout/scroll-pane';
import { MpsLogo } from '../../components/mps-logo';
import { MemoryStatusDot } from '../workspace/memory-status-dot';

export function WorkspacePanel({ compact = false }: { compact?: boolean }) {
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const activePanel = useKartonState((s) => s.ui.activePanel);
  const activeWorkspaceKey = useKartonState((s) => s.activeWorkspaceKey);
  const workspaceMemories = useKartonState((s) => s.workspaceMemories);
  const { workspace, ui } = useKartonProcedure();

  const navItems = [
    { id: 'chat' as const, icon: MessageSquare, label: 'Chat' },
    { id: 'meeting' as const, icon: ClipboardList, label: 'Meetings' },
    { id: 'settings' as const, icon: Settings, label: 'Settings' },
  ];

  const showLabels = !compact;

  const selectWorkspace = (mountKey: string) => {
    void workspace.selectActive(mountKey);
    if (activePanel !== 'chat') {
      void ui.setActivePanel('chat');
    }
  };

  return (
    <aside className="nexus-panel-sidebar h-full min-h-0 shrink-0 border-r">
      <ScrollPane
        className="h-full"
        header={
          <div className="flex w-full items-center gap-2.5 px-3 py-3.5">
            <MpsLogo size="md" interactive framed={false} />
            {showLabels && (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold tracking-tight text-fg-primary">
                  NexusDesk
                </p>
                <p className="truncate text-[10px] text-fg-tertiary">Navigation</p>
              </div>
            )}
          </div>
        }
        footer={
          <div className="flex w-full flex-col gap-0.5 px-2 py-2.5">
            {navItems.map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => void ui.setActivePanel(id)}
                title={label}
                className={cn(
                  'nexus-nav-item',
                  activePanel === id && 'nexus-nav-item-active',
                  !showLabels && 'justify-center px-2',
                )}
              >
                <Icon size={16} className="shrink-0" strokeWidth={1.75} />
                {showLabels && <span className="truncate">{label}</span>}
              </button>
            ))}
          </div>
        }
        bodyClassName="flex flex-col gap-4 px-2 py-1"
      >
        <section className="w-full">
          {showLabels && (
            <div className="mb-2 px-1">
              <p className="nexus-section-label">Projects</p>
              <p className="mt-0.5 text-[10px] leading-snug text-fg-tertiary">
                Folders you work in. Chat agents live in the panel beside this one.
              </p>
            </div>
          )}
          <div className="space-y-0.5">
            {workspaceMounts.length === 0 && showLabels && (
              <p className="rounded-lg border border-border-subtle/80 bg-bg-elevated/40 px-2.5 py-2 text-[11px] leading-snug text-fg-tertiary">
                Add a project folder to start chatting with an agent.
              </p>
            )}
            {workspaceMounts.map((mount) => {
              const memory = workspaceMemories[mount.rootPath];
              const isActive = mount.key === activeWorkspaceKey;
              return (
                <button
                  key={mount.key}
                  type="button"
                  title={mount.displayName}
                  className={cn(
                    'nexus-nav-item',
                    isActive && 'nexus-nav-item-active',
                    !showLabels && 'justify-center px-2',
                  )}
                  onClick={() => selectWorkspace(mount.key)}
                >
                  <FolderOpen
                    size={15}
                    className={cn(
                      'shrink-0',
                      isActive ? 'text-nexus-blue' : 'text-fg-tertiary',
                    )}
                    strokeWidth={1.75}
                  />
                  {showLabels && (
                    <>
                      <span className="min-w-0 flex-1 truncate">{mount.displayName}</span>
                      {memory && <MemoryStatusDot lastUpdated={memory.lastUpdated} />}
                    </>
                  )}
                </button>
              );
            })}
            <button
              type="button"
              title="Add project folder"
              onClick={() => void workspace.connectFromPicker({ createAgent: false })}
              className={cn(
                'nexus-nav-item text-fg-tertiary hover:text-fg-primary',
                !showLabels && 'justify-center px-2',
              )}
            >
              <Plus size={14} className="shrink-0" />
              {showLabels && <span className="text-xs">Add project folder</span>}
            </button>
          </div>
        </section>
      </ScrollPane>
    </aside>
  );
}
