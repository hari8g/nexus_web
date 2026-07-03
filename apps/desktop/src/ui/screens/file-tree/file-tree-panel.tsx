import { useCallback, useEffect, useState } from 'react';
import type { FileTreeNode as FileTreeNodeType, NexusAppState, WorkspaceMount } from '@nexus/shared-types';
import { ChevronDown, ChevronRight, FolderOpen, RefreshCw, Unplug } from 'lucide-react';
import { useKartonConnected, useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { useNexusEventListeners } from '../../hooks/use-nexus-events';
import { dispatchFileHighlight, dispatchFileTreeReload } from '../../lib/file-tree-events';
import { normalizeFilePath } from '../../lib/path-utils';
import { Button } from '../../components/ui/button';
import { Spinner } from '../../components/ui/spinner';
import { FileTreeNode } from './file-tree-node';

function getMountNodes(
  fileTree: NexusAppState['fileTree'],
  key: string,
): FileTreeNodeType[] {
  const value = fileTree[key];
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object' && 'path' in value) {
    return [value as FileTreeNodeType];
  }
  return [];
}

export function FileTreePanel() {
  const connected = useKartonConnected();
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const fileTree = useKartonState((s) => s.fileTree);
  const { workspace } = useKartonProcedure();
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [highlightPath, setHighlightPath] = useState<string | null>(null);

  useNexusEventListeners({
    onFileChanged: (detail) => {
      const normalized = normalizeFilePath(detail.filePath);
      const mount = workspaceMounts.find((m) => {
        const root = normalizeFilePath(m.rootPath);
        return normalized === root || normalized.startsWith(`${root}/`);
      });
      if (mount) {
        void workspace.refreshTree(mount.key);
      }
      dispatchFileTreeReload(detail.filePath);
      if (detail.changeType === 'create') {
        setHighlightPath(detail.filePath);
      }
    },
  });

  useEffect(() => {
    if (!highlightPath) return;
    const timer = setTimeout(() => setHighlightPath(null), 2500);
    return () => clearTimeout(timer);
  }, [highlightPath]);

  useEffect(() => {
    const onHighlight = (e: Event) => {
      const detail = (e as CustomEvent<{ filePath: string }>).detail;
      if (detail?.filePath) setHighlightPath(detail.filePath);
    };
    window.addEventListener('nexus:file-highlight', onHighlight);
    return () => window.removeEventListener('nexus:file-highlight', onHighlight);
  }, []);

  const handleAddWorkspace = async () => {
    if (!connected) {
      setError('Not connected to the app backend yet.');
      return;
    }
    setOpening(true);
    setError(null);
    try {
      const picked = await workspace.openPicker();
      if (!picked) {
        setError(null);
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open folder');
    } finally {
      setOpening(false);
    }
  };

  const handleRefresh = async (mountKey: string) => {
    await workspace.refreshTree(mountKey);
  };

  const handleDisconnect = async (mount: WorkspaceMount) => {
    if (
      !window.confirm(
        `Disconnect "${mount.displayName}"? The folder will be removed from the explorer.`,
      )
    ) {
      return;
    }
    await workspace.disconnect(mount.key);
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-bg-elevated/30">
      <div className="shrink-0 border-b border-border-subtle px-3 py-3">
        <p className="nexus-section-label mb-2.5">Explorer</p>
        <Button
          variant="secondary"
          size="sm"
          className="w-full justify-center gap-1.5 rounded-xl shadow-sm"
          onClick={() => void handleAddWorkspace()}
          disabled={opening || !connected}
          title="Open a folder on disk"
        >
          {opening ? <Spinner size={14} /> : <FolderOpen size={14} />}
          Open Folder
        </Button>
        {error && <p className="mt-1.5 text-[11px] text-nexus-red">{error}</p>}
        {!connected && (
          <p className="mt-1.5 text-[11px] text-nexus-amber">Connecting to backend…</p>
        )}
      </div>

      {workspaceMounts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-4 text-center">
          <p className="text-xs text-fg-tertiary">No workspace open</p>
          <p className="text-[11px] text-fg-tertiary">
            Use Open Folder above to add a project directory.
          </p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto py-1">
          {workspaceMounts.map((mount) => {
            const nodes = getMountNodes(fileTree, mount.key);
            return (
              <WorkspaceTree
                key={mount.key}
                mount={mount}
                nodes={nodes}
                highlightPath={highlightPath}
                onRefresh={() => void handleRefresh(mount.key)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function WorkspaceTree({
  mount,
  nodes,
  highlightPath,
  onRefresh,
}: {
  mount: WorkspaceMount;
  nodes: FileTreeNodeType[];
  highlightPath: string | null;
  onRefresh: () => void;
}) {
  const { workspace } = useKartonProcedure();
  const [expanded, setExpanded] = useState(true);

  const refreshTree = useCallback(async () => {
    await workspace.refreshTree(mount.key);
    onRefresh();
  }, [mount.key, onRefresh, workspace]);

  return (
    <div className="border-b border-border-subtle/50 last:border-b-0">
      <div className="flex items-center gap-0.5 pr-1">
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="flex min-w-0 flex-1 items-center gap-1 px-2 py-1.5 text-left text-xs font-semibold text-fg-secondary hover:bg-bg-overlay"
          title={mount.rootPath}
        >
          {expanded ? (
            <ChevronDown size={10} className="shrink-0 text-fg-tertiary" />
          ) : (
            <ChevronRight size={10} className="shrink-0 text-fg-tertiary" />
          )}
          <span className="truncate">{mount.displayName}</span>
        </button>
        <button
          type="button"
          onClick={() => void refreshTree()}
          className="rounded p-1 text-fg-tertiary hover:bg-bg-overlay hover:text-fg-primary"
          title="Refresh"
        >
          <RefreshCw size={12} />
        </button>
        <button
          type="button"
          onClick={() => void workspace.disconnect(mount.key)}
          className="rounded p-1 text-fg-tertiary hover:bg-bg-overlay hover:text-nexus-red"
          title={`Disconnect ${mount.displayName}`}
        >
          <Unplug size={12} />
        </button>
      </div>

      {expanded && (
        <>
          {nodes.length === 0 ? (
            <p className="px-3 pb-2 text-[11px] text-fg-tertiary">Empty folder or load failed.</p>
          ) : (
            nodes.map((node) => (
              <FileTreeNode
                key={node.path}
                node={node}
                depth={0}
                mountKey={mount.key}
                mountRoot={mount.rootPath}
                onRefreshTree={refreshTree}
                highlightPath={highlightPath}
              />
            ))
          )}
        </>
      )}
    </div>
  );
}
