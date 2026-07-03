import { useEffect, useState, type MutableRefObject } from 'react';
import { useKartonState } from '../../hooks/use-karton';
import { useLayout } from '../../lib/layout-context';
import { useEditor } from '../main-content/editor-context';
import { EditorFilePane } from '../main-content/editor-file-pane';
import { ReviewChangesDrawer } from '../main-content/review-changes-drawer';
import { TerminalPanel } from '../terminal/terminal-panel';
import { ContentPaneChrome } from './content-pane-chrome';
import { BrowserPaneBlock, PaneBlock } from './pane-blocks';

function paneVisibility(visible: boolean) {
  return visible
    ? 'absolute inset-0 z-10 flex min-h-0 flex-col'
    : 'pointer-events-none absolute inset-0 z-0 flex min-h-0 flex-col opacity-0';
}

export function ContentPane({
  devToolsRef,
}: {
  devToolsRef: MutableRefObject<(() => void) | null>;
}) {
  const {
    browserPaneOpen,
    terminalPaneOpen,
    browserSessionActive,
    terminalSessionActive,
    focusedPane,
    setFocusedPane,
    setContentPaneOpen,
  } = useLayout();
  const { tabs } = useEditor();
  const activeAgentId = useKartonState((s) => s.activeAgentId);
  const [reviewOpen, setReviewOpen] = useState(false);

  const hasFileTabs = tabs.some((t) => t.kind === 'file');

  const showBrowser = focusedPane === 'browser' && browserPaneOpen;
  const showTerminal = focusedPane === 'terminal' && terminalPaneOpen;
  const showEditor = focusedPane === 'editor' && hasFileTabs;

  useEffect(() => {
    if (!browserPaneOpen && !terminalPaneOpen && !hasFileTabs) {
      setContentPaneOpen(false);
    }
  }, [browserPaneOpen, terminalPaneOpen, hasFileTabs, setContentPaneOpen]);

  useEffect(() => {
    if (focusedPane === 'browser' && !browserPaneOpen) {
      if (terminalPaneOpen) setFocusedPane('terminal');
      else if (hasFileTabs) setFocusedPane('editor');
    }
    if (focusedPane === 'terminal' && !terminalPaneOpen) {
      if (browserPaneOpen) setFocusedPane('browser');
      else if (hasFileTabs) setFocusedPane('editor');
    }
    if (focusedPane === 'editor' && !hasFileTabs) {
      if (browserPaneOpen) setFocusedPane('browser');
      else if (terminalPaneOpen) setFocusedPane('terminal');
    }
  }, [browserPaneOpen, terminalPaneOpen, focusedPane, hasFileTabs, setFocusedPane]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-bg-surface/40">
      <ContentPaneChrome
        onOpenDevTools={() => devToolsRef.current?.()}
        onOpenReviewChanges={() => setReviewOpen(true)}
      />

      <div className="relative min-h-0 flex-1 overflow-hidden p-2">
        <PaneBlock focused className="relative h-full min-h-0 flex-1">
          {browserSessionActive && (
            <div className={paneVisibility(showBrowser)}>
              <BrowserPaneBlock devToolsRef={devToolsRef} contentVisible={showBrowser} />
            </div>
          )}
          {terminalSessionActive && showTerminal && (
            <div className={paneVisibility(showTerminal)}>
              <TerminalPanel embedded compact />
            </div>
          )}
          {hasFileTabs && (
            <div className={paneVisibility(showEditor)}>
              <EditorFilePane />
            </div>
          )}
        </PaneBlock>
        {activeAgentId && (
          <ReviewChangesDrawer
            agentId={activeAgentId}
            open={reviewOpen}
            onClose={() => setReviewOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
