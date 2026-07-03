import {
  Code2,
  FolderTree,
  GitCompareArrows,
  Globe,
  PanelRightClose,
  TerminalSquare,
  X,
} from 'lucide-react';
import { useKartonState } from '../../hooks/use-karton';
import { useLayout, type FocusedPane } from '../../lib/layout-context';
import { resolveReadyPreviewUrl } from '../../lib/preview-utils';
import { resolveActiveMount } from '../../lib/workspace-utils';
import { useEditor } from '../main-content/editor-context';

function iconBtn(active: boolean) {
  return `rounded-md p-1.5 transition-colors ${
    active
      ? 'bg-bg-surface text-fg-primary ring-1 ring-border-default'
      : 'text-fg-tertiary hover:bg-bg-surface hover:text-fg-secondary'
  }`;
}

function ClosablePaneTab({
  active,
  icon,
  label,
  onSelect,
  onClose,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onSelect: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className={`group relative flex h-full shrink-0 items-center border-r border-border-subtle ${
        active
          ? 'bg-bg-base text-fg-primary'
          : 'bg-bg-elevated/50 text-fg-tertiary hover:bg-bg-surface hover:text-fg-secondary'
      }`}
    >
      {active && (
        <span className="absolute inset-x-2 top-0 h-[2px] rounded-full bg-nexus-blue" />
      )}
      <button
        type="button"
        onClick={onSelect}
        className="flex max-w-[140px] items-center gap-1.5 truncate px-3 py-1 text-xs titlebar-no-drag"
      >
        <span className="shrink-0">{icon}</span>
        <span className="truncate font-medium">{label}</span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        title="Close"
        className={`mr-1 rounded p-0.5 text-fg-tertiary transition-opacity hover:bg-bg-overlay hover:text-fg-primary titlebar-no-drag ${
          active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        <X size={11} />
      </button>
    </div>
  );
}

export function ContentPaneChrome({
  onOpenDevTools,
  onOpenReviewChanges,
}: {
  onOpenDevTools?: () => void;
  onOpenReviewChanges?: () => void;
}) {
  const {
    browserPaneOpen,
    terminalPaneOpen,
    focusedPane,
    setFocusedPane,
    openBrowser,
    openTerminal,
    closeBrowser,
    closeTerminal,
    toggleContentPane,
    toggleFileTreePane,
    fileTreePaneOpen,
    openEditor,
    getWorkspacePreviewUrl,
    setWorkspacePreviewUrl,
    reloadWorkspacePreview,
  } = useLayout();
  const { tabs, activeTabId, selectTab, closeTab } = useEditor();
  const activeAgentId = useKartonState((s) => s.activeAgentId);
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const activeWorkspaceKey = useKartonState((s) => s.activeWorkspaceKey);
  const activeMount = resolveActiveMount(workspaceMounts, activeWorkspaceKey);
  const delivery = useKartonState((s) =>
    activeAgentId ? s.agents[activeAgentId]?.delivery : null,
  );
  const pendingDiffCount = delivery?.pendingDiffCount ?? 0;
  const terminals = useKartonState((s) => s.terminals);

  const previewActive = focusedPane === 'browser' && browserPaneOpen;

  const terminalTitle =
    Object.values(terminals).find((t) => t.isAlive)?.title?.toLowerCase() ?? 'zsh';

  const browserLabel = activeMount?.displayName ?? 'Home';
  const fileTabs = tabs.filter((t) => t.kind === 'file');

  const handleOpenBrowser = () => {
    if (!browserPaneOpen) {
      openBrowser();
      const mountKey = activeMount?.key;
      if (mountKey) {
    const readyUrl = resolveReadyPreviewUrl({
      bootstrap: activeMount?.previewBootstrap,
      delivery,
    });
        const existing = getWorkspacePreviewUrl(mountKey);
        if (readyUrl && existing !== readyUrl) {
          setWorkspacePreviewUrl(mountKey, readyUrl);
        } else if (delivery?.previewReady && delivery.previewUrl) {
          reloadWorkspacePreview(mountKey);
        }
      }
      return;
    }
    setFocusedPane('browser');
  };

  const handleOpenTerminal = () => {
    if (!terminalPaneOpen) {
      openTerminal();
      return;
    }
    setFocusedPane('terminal');
  };

  const handleCloseBrowser = () => {
    closeBrowser();
    if (terminalPaneOpen) setFocusedPane('terminal');
    else if (fileTabs.length > 0) {
      openEditor();
      setFocusedPane('editor');
    }
  };

  const handleCloseTerminal = () => {
    closeTerminal();
    if (browserPaneOpen) setFocusedPane('browser');
    else if (fileTabs.length > 0) {
      openEditor();
      setFocusedPane('editor');
    }
  };

  const focusPane = (pane: FocusedPane) => setFocusedPane(pane);

  return (
    <div className="flex h-9 shrink-0 items-stretch border-b border-border-subtle bg-bg-elevated/80">
      <div className="flex min-w-0 flex-1 items-stretch overflow-x-auto">
        {browserPaneOpen && (
          <ClosablePaneTab
            active={focusedPane === 'browser'}
            icon={<Globe size={13} className="text-nexus-blue" />}
            label={browserLabel}
            onSelect={() => focusPane('browser')}
            onClose={handleCloseBrowser}
          />
        )}
        {terminalPaneOpen && (
          <ClosablePaneTab
            active={focusedPane === 'terminal'}
            icon={<TerminalSquare size={13} />}
            label={activeMount ? `${activeMount.displayName} · ${terminalTitle}` : terminalTitle}
            onSelect={() => focusPane('terminal')}
            onClose={handleCloseTerminal}
          />
        )}
        {fileTabs.map((tab) => (
          <div
            key={tab.id}
            className={`group relative flex h-full shrink-0 items-center border-r border-border-subtle ${
              focusedPane === 'editor' && tab.id === activeTabId
                ? 'bg-bg-base text-fg-primary'
                : 'bg-bg-elevated/50 text-fg-tertiary hover:bg-bg-surface'
            }`}
          >
            {focusedPane === 'editor' && tab.id === activeTabId && (
              <span className="absolute inset-x-2 top-0 h-[2px] rounded-full bg-nexus-blue" />
            )}
            <button
              type="button"
              onClick={() => {
                openEditor();
                focusPane('editor');
                selectTab(tab.id);
              }}
              className="flex max-w-[140px] items-center gap-1 truncate px-3 py-1 text-xs"
            >
              {tab.isDirty && <span className="text-nexus-amber">●</span>}
              <span className="truncate">{tab.fileName}</span>
            </button>
            <button
              type="button"
              onClick={() => closeTab(tab.id)}
              className="mr-1 rounded p-0.5 opacity-0 transition-opacity hover:bg-bg-overlay group-hover:opacity-100"
            >
              <X size={11} />
            </button>
          </div>
        ))}
      </div>

      <div className="flex shrink-0 items-center gap-0.5 border-l border-border-subtle px-1.5" data-tour="content-tools">
        {pendingDiffCount > 0 && onOpenReviewChanges && (
          <button
            type="button"
            title="Review agent file changes"
            className="relative rounded-md p-1.5 text-fg-tertiary transition-colors hover:bg-bg-surface hover:text-fg-secondary"
            onClick={onOpenReviewChanges}
          >
            <GitCompareArrows size={15} />
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-nexus-amber px-1 text-[9px] font-bold text-bg-base">
              {pendingDiffCount}
            </span>
          </button>
        )}
        {previewActive && (
          <button
            type="button"
            title="Developer tools"
            className={iconBtn(false)}
            onClick={onOpenDevTools}
          >
            <Code2 size={14} />
          </button>
        )}
        <button
          type="button"
          title="Open browser"
          className={iconBtn(focusedPane === 'browser' && browserPaneOpen)}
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
          className={iconBtn(focusedPane === 'terminal' && terminalPaneOpen)}
          onClick={handleOpenTerminal}
        >
          <span className="relative inline-flex">
            <TerminalSquare size={15} />
            <span className="absolute -right-1 -top-1 text-[8px] font-bold text-fg-tertiary">+</span>
          </span>
        </button>
        <button
          type="button"
          title="Hide content pane"
          className={iconBtn(false)}
          onClick={toggleContentPane}
        >
          <PanelRightClose size={15} />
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
    </div>
  );
}
