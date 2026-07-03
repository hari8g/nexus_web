import { useCallback, useEffect, useRef, useState } from 'react';
import { CommandPalette, useCommandPaletteShortcut } from '../../components/command-palette';
import { ResizeHandle } from '../../components/layout/resize-handle';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { LayoutProvider } from '../../lib/layout-context';
import { NexusDeskChatPanel } from '../chat/nexusdesk-chat-panel';
import { FileTreePanel } from '../file-tree/file-tree-panel';
import { PreviewLayoutBridge } from '../layout/preview-layout-bridge';
import { WorkspacePreviewBootstrapBridge } from '../layout/workspace-preview-bootstrap-bridge';
import { WorkspaceSessionBridge } from '../layout/workspace-session-bridge';
import { EditorProvider } from '../main-content/editor-context';
import { MeetingPanel } from '../meeting/meeting-panel';
import { SettingsScreen } from '../settings/settings-screen';
import { RulesEditor } from '../settings/rules-editor';
import { TitleBar } from '../title-bar/title-bar';
import { WorkspacePanel } from '../workspace/workspace-panel';

const WORKSPACE_MIN = 64;
const WORKSPACE_MAX = 280;
const WORKSPACE_DEFAULT = 224;
const FILE_TREE_MIN = 180;
const FILE_TREE_MAX = 420;
const FILE_TREE_DEFAULT = 240;

function CommandPaletteLayer() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const togglePalette = useCallback(() => setPaletteOpen((open) => !open), []);
  useCommandPaletteShortcut(togglePalette);

  return <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />;
}

export function NexusDeskShell() {
  const activePanel = useKartonState((s) => s.ui.activePanel);
  const rulesEditorOpen = useKartonState((s) => s.ui.rulesEditorOpen);
  const fileTreeOpen = useKartonState((s) => s.ui.fileTreeOpen);
  const { ui } = useKartonProcedure();
  const layoutRef = useRef<HTMLDivElement>(null);

  const [workspaceWidth, setWorkspaceWidth] = useState(WORKSPACE_DEFAULT);
  const [fileTreeWidth, setFileTreeWidth] = useState(FILE_TREE_DEFAULT);
  const [layoutAspect, setLayoutAspect] = useState<'wide' | 'balanced' | 'compact'>('balanced');

  useEffect(() => {
    const unsubscribe = window.electron?.onMenuAction?.((action) => {
      if (action === 'open-settings') void ui.setActivePanel('settings');
      if (action === 'save-file') {
        window.dispatchEvent(new CustomEvent('nexus:save-file'));
      }
    });
    return () => unsubscribe?.();
  }, [ui]);

  useEffect(() => {
    const el = layoutRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width <= 0 || height <= 0) return;
      const ratio = width / height;
      if (ratio >= 1.65 || width >= 1280) {
        setLayoutAspect('wide');
      } else if (ratio <= 1.05 || width < 900) {
        setLayoutAspect('compact');
      } else {
        setLayoutAspect('balanced');
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const workspaceCompact = layoutAspect === 'compact' || workspaceWidth <= WORKSPACE_MIN + 16;
  const effectiveWorkspaceWidth = workspaceCompact
    ? WORKSPACE_MIN
    : Math.max(WORKSPACE_MIN, workspaceWidth);

  return (
    <EditorProvider>
      <LayoutProvider>
        <PreviewLayoutBridge />
        <WorkspaceSessionBridge />
        <WorkspacePreviewBootstrapBridge />

        <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-bg-base nexus-shell">
          <TitleBar />

          <div
            ref={layoutRef}
            className="@container/nexusdesk flex min-h-0 min-w-0 flex-1 overflow-hidden"
          >
            <div
              className="flex h-full min-h-0 shrink-0 flex-col overflow-hidden"
              style={{
                width: effectiveWorkspaceWidth,
                minWidth: WORKSPACE_MIN,
                maxWidth: workspaceCompact ? WORKSPACE_MIN : WORKSPACE_MAX,
              }}
            >
              <WorkspacePanel compact={workspaceCompact} />
            </div>

            {!workspaceCompact && (
              <ResizeHandle
                axis="horizontal"
                onResize={setWorkspaceWidth}
                min={WORKSPACE_MIN}
                max={WORKSPACE_MAX}
              />
            )}

            {fileTreeOpen && (
              <>
                <div
                  className="flex h-full min-h-0 shrink-0 flex-col overflow-hidden border-r border-border-subtle bg-bg-elevated/50"
                  style={{
                    width: fileTreeWidth,
                    minWidth: FILE_TREE_MIN,
                    maxWidth: FILE_TREE_MAX,
                  }}
                >
                  <FileTreePanel />
                </div>
                <ResizeHandle
                  axis="horizontal"
                  onResize={setFileTreeWidth}
                  min={FILE_TREE_MIN}
                  max={FILE_TREE_MAX}
                />
              </>
            )}

            <main className="flex min-h-0 min-w-0 flex-1 basis-0 flex-col overflow-hidden">
              {activePanel === 'chat' && (
                <NexusDeskChatPanel layoutAspect={layoutAspect} />
              )}
              {activePanel === 'meeting' && (
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
                  <MeetingPanel />
                </div>
              )}
              {activePanel === 'settings' && (
                <SettingsScreen onClose={() => void ui.setActivePanel('chat')} embedded />
              )}
            </main>
          </div>

          {rulesEditorOpen && (
            <RulesEditor onClose={() => void ui.setRulesEditorOpen(false)} />
          )}
        </div>
        <CommandPaletteLayer />
      </LayoutProvider>
    </EditorProvider>
  );
}
