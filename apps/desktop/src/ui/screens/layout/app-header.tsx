import {
  FolderTree,
  Globe,
  TerminalSquare,
} from 'lucide-react';
import { MpsLogo } from '../../components/mps-logo';
import { useKartonState } from '../../hooks/use-karton';
import { useLayout } from '../../lib/layout-context';
import { getAgentDisplayName } from '@shared/agent-display-name';
import { resolveReadyPreviewUrl } from '../../lib/preview-utils';
import { resolveActiveMount } from '../../lib/workspace-utils';

function iconBtn(active: boolean) {
  return `rounded-md p-1.5 transition-colors ${
    active
      ? 'bg-bg-surface text-fg-primary ring-1 ring-border-default'
      : 'text-fg-tertiary hover:bg-bg-surface hover:text-fg-secondary'
  }`;
}

/** Global title bar — toolbar icons only when content pane is closed. */
export function AppHeader() {
  const {
    contentPaneOpen,
    toggleFileTreePane,
    fileTreePaneOpen,
    openBrowser,
    openTerminal,
    getWorkspacePreviewUrl,
    setWorkspacePreviewUrl,
  } = useLayout();
  const activeAgentId = useKartonState((s) => s.activeAgentId);
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const activeWorkspaceKey = useKartonState((s) => s.activeWorkspaceKey);
  const activeMount = resolveActiveMount(workspaceMounts, activeWorkspaceKey);
  const activeAgent = useKartonState((s) =>
    activeAgentId ? s.agents[activeAgentId] : null,
  );
  const delivery = useKartonState((s) =>
    activeAgentId ? s.agents[activeAgentId]?.delivery : null,
  );

  const handleOpenBrowser = () => {
    openBrowser();
    const mountKey = activeMount?.key;
    if (!mountKey) return;
    const readyUrl = resolveReadyPreviewUrl({
      bootstrap: activeMount?.previewBootstrap,
      delivery,
    });
    if (readyUrl && readyUrl !== getWorkspacePreviewUrl(mountKey)) {
      setWorkspacePreviewUrl(mountKey, readyUrl);
    }
  };

  const handleOpenTerminal = () => {
    openTerminal();
  };

  const activeAgentTitle = activeAgent ? getAgentDisplayName(activeAgent) : null;

  return (
    <div className="flex h-[40px] shrink-0 items-stretch border-b border-border-subtle bg-bg-elevated/80 titlebar-drag-region">
      <div className="traffic-light-gutter shrink-0 titlebar-no-drag" />

      <div className="pointer-events-none flex min-w-0 flex-1 items-center justify-center gap-2 titlebar-no-drag">
        <MpsLogo size="xs" framed className="rounded-lg" />
        <span className="text-sm font-medium text-fg-tertiary">NexusDesk</span>
        {activeAgentTitle && activeAgentTitle !== 'New agent' && (
          <>
            <span className="text-fg-tertiary">·</span>
            <span className="max-w-[280px] truncate text-sm text-fg-secondary">
              {activeAgentTitle}
            </span>
          </>
        )}
      </div>

      {!contentPaneOpen && (
        <div className="flex shrink-0 items-center gap-0.5 px-2 titlebar-no-drag" data-tour="content-tools">
          <button
            type="button"
            title="Open browser"
            className={iconBtn(false)}
            onClick={handleOpenBrowser}
          >
            <span className="relative inline-flex">
              <Globe size={15} />
              <span className="absolute -right-1 -top-1 text-[8px] font-bold text-fg-tertiary">+</span>
            </span>
          </button>
          <button
            type="button"
            title="Open terminal"
            className={iconBtn(false)}
            onClick={handleOpenTerminal}
          >
            <span className="relative inline-flex">
              <TerminalSquare size={15} />
              <span className="absolute -right-1 -top-1 text-[8px] font-bold text-fg-tertiary">+</span>
            </span>
          </button>
          <div className="mx-0.5 h-4 w-px bg-border-subtle" />
          <button
            type="button"
            title={fileTreePaneOpen ? 'Hide file tree' : 'Show file tree'}
            className={iconBtn(fileTreePaneOpen)}
            onClick={toggleFileTreePane}
          >
            <FolderTree size={15} />
          </button>
        </div>
      )}

      {contentPaneOpen && <div className="w-3 shrink-0" />}
    </div>
  );
}
