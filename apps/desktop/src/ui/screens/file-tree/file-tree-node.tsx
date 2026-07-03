import { forwardRef, useCallback, useEffect, useRef, useState, type DragEvent, type MouseEvent } from 'react';
import {
  ChevronDown,
  ChevronRight,
  File,
  Folder,
  FolderOpen,
} from 'lucide-react';
import type { FileTreeNode as FileTreeNodeType } from '@nexus/shared-types';
import { useKartonProcedure } from '../../hooks/use-karton';
import { useLayout } from '../../lib/layout-context';
import { useEditor } from '../main-content/editor-context';
import { dispatchFileHighlight } from '../../lib/file-tree-events';
import { NEXUS_EVENTS } from '../../lib/nexus-events';
import { normalizeFilePath } from '../../lib/path-utils';

const gitStatusColors: Record<string, string> = {
  modified: 'text-nexus-amber',
  added: 'text-nexus-green',
  deleted: 'text-nexus-red',
  untracked: 'text-nexus-green',
};

type InlineEdit =
  | { mode: 'create'; parentPath: string; isDirectory: boolean }
  | { mode: 'rename'; targetPath: string; isDirectory: boolean; initialName: string };

type ContextMenuState = {
  x: number;
  y: number;
  node: FileTreeNodeType;
};

function joinPath(dir: string, name: string): string {
  const base = dir.replace(/[/\\]+$/, '');
  const clean = name.replace(/^[/\\]+/, '');
  return `${base}/${clean}`;
}

function relativePath(root: string, fullPath: string): string {
  const normRoot = root.replace(/\\/g, '/').replace(/\/+$/, '');
  const normPath = fullPath.replace(/\\/g, '/');
  if (normPath.startsWith(`${normRoot}/`)) {
    return normPath.slice(normRoot.length + 1);
  }
  return fullPath;
}

export function FileTreeNode({
  node,
  depth,
  mountKey,
  mountRoot,
  onRefreshTree,
  highlightPath,
}: {
  node: FileTreeNodeType;
  depth: number;
  mountKey: string;
  mountRoot: string;
  onRefreshTree: () => Promise<void>;
  highlightPath?: string | null;
}) {
  const { fileSystem } = useKartonProcedure();
  const { openFile } = useEditor();
  const { openEditor } = useLayout();
  const [expanded, setExpanded] = useState(depth === 0 && node.isDirectory);
  const [children, setChildren] = useState<FileTreeNodeType[] | undefined>(node.children);
  const [loading, setLoading] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [inlineEdit, setInlineEdit] = useState<InlineEdit | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const gitColor = node.gitStatus ? gitStatusColors[node.gitStatus] : '';
  const isHighlighted = highlightPath != null && node.path === highlightPath;

  const loadChildren = useCallback(async () => {
    if (children !== undefined) return;
    setLoading(true);
    try {
      const loaded = await fileSystem.listDirectory(node.path);
      setChildren(loaded);
    } finally {
      setLoading(false);
    }
  }, [children, fileSystem, node.path]);

  const toggleDirectory = useCallback(async () => {
    if (!expanded) {
      await loadChildren();
      setExpanded(true);
    } else {
      setExpanded(false);
    }
  }, [expanded, loadChildren]);

  useEffect(() => {
    if (depth === 0 && node.isDirectory && children === undefined) {
      void loadChildren();
    }
  }, [children, depth, loadChildren, node.isDirectory]);

  useEffect(() => {
    const onReload = (e: Event) => {
      const dirPath = (e as CustomEvent<{ dirPath: string }>).detail?.dirPath;
      if (!dirPath || !node.isDirectory) return;
      if (normalizeFilePath(node.path) !== normalizeFilePath(dirPath)) return;
      setExpanded(true);
      setLoading(true);
      void fileSystem
        .listDirectory(node.path)
        .then((loaded) => {
          setChildren(loaded);
        })
        .finally(() => {
          setLoading(false);
        });
    };
    window.addEventListener(NEXUS_EVENTS.fileTreeReload, onReload);
    return () => window.removeEventListener(NEXUS_EVENTS.fileTreeReload, onReload);
  }, [fileSystem, node.isDirectory, node.path]);

  useEffect(() => {
    if (!contextMenu) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      setContextMenu(null);
    };
    window.addEventListener('mousedown', close as unknown as EventListener);
    return () => window.removeEventListener('mousedown', close as unknown as EventListener);
  }, [contextMenu]);

  const commitInlineEdit = async (name: string, edit: InlineEdit) => {
    const trimmed = name.trim();
    if (!trimmed) {
      setInlineEdit(null);
      return;
    }

    try {
      if (edit.mode === 'create') {
        const fullPath = joinPath(edit.parentPath, trimmed);
        await fileSystem.createEntry(fullPath, edit.isDirectory);
        dispatchFileHighlight(fullPath);
        if (!edit.isDirectory) {
          openEditor();
          await openFile(fullPath);
        }
      } else {
        const parent = edit.targetPath.replace(/[/\\][^/\\]+$/, '');
        const newPath = joinPath(parent || mountRoot, trimmed);
        await fileSystem.renameEntry(edit.targetPath, newPath);
        dispatchFileHighlight(newPath);
      }
      await onRefreshTree();
      if (node.isDirectory) {
        setChildren(undefined);
        if (expanded) void loadChildren();
      }
    } finally {
      setInlineEdit(null);
    }
  };

  const handleContextAction = async (action: string) => {
    const target = contextMenu?.node;
    setContextMenu(null);
    if (!target) return;

    switch (action) {
      case 'new-file':
        if (target.isDirectory) {
          setExpanded(true);
          void loadChildren();
          setInlineEdit({ mode: 'create', parentPath: target.path, isDirectory: false });
        }
        break;
      case 'new-folder':
        if (target.isDirectory) {
          setExpanded(true);
          void loadChildren();
          setInlineEdit({ mode: 'create', parentPath: target.path, isDirectory: true });
        }
        break;
      case 'rename':
        setInlineEdit({
          mode: 'rename',
          targetPath: target.path,
          isDirectory: target.isDirectory,
          initialName: target.name,
        });
        break;
      case 'duplicate':
        if (!target.isDirectory) {
          const content = await fileSystem.readFile(target.path);
          const parent = target.path.replace(/[/\\][^/\\]+$/, '') || mountRoot;
          const copyPath = joinPath(parent, `copy-${target.name}`);
          await fileSystem.createEntry(copyPath, false);
          await fileSystem.writeFile(copyPath, content);
          await onRefreshTree();
          dispatchFileHighlight(copyPath);
        }
        break;
      case 'delete':
        if (
          window.confirm(
            `Delete "${target.name}"${target.isDirectory ? ' and its contents' : ''}?`,
          )
        ) {
          await fileSystem.deleteEntry(target.path, target.isDirectory);
          await onRefreshTree();
        }
        break;
      case 'copy-path':
        await navigator.clipboard.writeText(target.path);
        break;
      case 'copy-relative':
        await navigator.clipboard.writeText(relativePath(mountRoot, target.path));
        break;
      case 'reveal':
        await fileSystem.openInFinder(target.path);
        break;
      default:
        break;
    }
  };

  const onContextMenu = (e: MouseEvent, target: FileTreeNodeType) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, node: target });
  };

  const onDragStart = (e: DragEvent, filePath: string) => {
    e.dataTransfer.setData('text/plain', filePath);
    e.dataTransfer.effectAllowed = 'move';
  };

  const onDrop = async (e: DragEvent, targetDir: string) => {
    e.preventDefault();
    const sourcePath = e.dataTransfer.getData('text/plain');
    if (!sourcePath || sourcePath === targetDir) return;
    const baseName = sourcePath.split(/[/\\]/).pop();
    if (!baseName) return;
    const dest = joinPath(targetDir, baseName);
    if (dest === sourcePath) return;
    await fileSystem.renameEntry(sourcePath, dest);
    await onRefreshTree();
    dispatchFileHighlight(dest);
  };

  const renderInlineInput = (edit: InlineEdit, padLeft: number) => (
    <div style={{ paddingLeft: padLeft }} className="px-2 py-0.5">
      <input
        autoFocus
        defaultValue={edit.mode === 'rename' ? edit.initialName : ''}
        placeholder={edit.isDirectory ? 'folder-name or a/b/c' : 'path/to/file.ts'}
        className="w-full rounded border border-nexus-blue/40 bg-bg-base px-1.5 py-0.5 font-mono text-xs text-fg-primary outline-none"
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            void commitInlineEdit((e.target as HTMLInputElement).value, edit);
          }
          if (e.key === 'Escape') {
            setInlineEdit(null);
          }
        }}
        onBlur={(e) => {
          if (e.relatedTarget && menuRef.current?.contains(e.relatedTarget as Node)) return;
          void commitInlineEdit(e.target.value, edit);
        }}
      />
    </div>
  );

  if (node.isDirectory) {
    const showChildren = expanded && children !== undefined;
    const pad = 8 + depth * 12;
    const showCreateInput =
      inlineEdit?.mode === 'create' && inlineEdit.parentPath === node.path;

    return (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
        }}
        onDrop={(e) => void onDrop(e, node.path)}
      >
        {inlineEdit?.mode === 'rename' && inlineEdit.targetPath === node.path ? (
          renderInlineInput(inlineEdit, pad)
        ) : (
          <button
            type="button"
            onClick={() => void toggleDirectory()}
            onContextMenu={(e) => onContextMenu(e, node)}
            className={`flex w-full items-center gap-1 px-2 py-0.5 text-left hover:bg-bg-overlay titlebar-no-drag ${
              isHighlighted ? 'animate-pulse bg-nexus-green/15' : ''
            }`}
            style={{ paddingLeft: `${pad}px` }}
          >
            {expanded ? (
              <ChevronDown size={10} className="flex-none text-fg-tertiary" />
            ) : (
              <ChevronRight size={10} className="flex-none text-fg-tertiary" />
            )}
            {expanded ? (
              <FolderOpen size={12} className="flex-none text-nexus-blue/70" />
            ) : (
              <Folder size={12} className="flex-none text-nexus-blue/70" />
            )}
            <span className={`truncate text-xs ${gitColor || 'text-fg-secondary'}`}>
              {node.name}
              {loading ? ' …' : ''}
            </span>
          </button>
        )}

        {expanded && showCreateInput && renderInlineInput(inlineEdit, pad + 12)}

        {showChildren &&
          children.map((child) => (
            <FileTreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              mountKey={mountKey}
              mountRoot={mountRoot}
              onRefreshTree={onRefreshTree}
              highlightPath={highlightPath}
            />
          ))}
        {expanded && !loading && children?.length === 0 && !showCreateInput && (
          <p className="py-0.5 text-[10px] text-fg-tertiary" style={{ paddingLeft: `${pad + 12}px` }}>
            Empty
          </p>
        )}

        {contextMenu?.node.path === node.path && (
          <ContextMenu
            ref={menuRef}
            x={contextMenu.x}
            y={contextMenu.y}
            isDirectory={node.isDirectory}
            onAction={(action) => void handleContextAction(action)}
          />
        )}
      </div>
    );
  }

  const pad = 8 + depth * 12;

  return (
    <>
      {inlineEdit?.mode === 'rename' && inlineEdit.targetPath === node.path ? (
        renderInlineInput(inlineEdit, pad)
      ) : (
        <button
          type="button"
          draggable
          onDragStart={(e) => onDragStart(e, node.path)}
          onClick={() => {
            openEditor();
            void openFile(node.path);
          }}
          onContextMenu={(e) => onContextMenu(e, node)}
          className={`flex w-full items-center gap-1 px-2 py-0.5 text-left hover:bg-bg-overlay titlebar-no-drag ${
            isHighlighted ? 'animate-pulse bg-nexus-green/15' : ''
          }`}
          style={{ paddingLeft: `${pad}px` }}
          title={node.path}
        >
          <span className="w-2.5 flex-none" />
          <File size={11} className="flex-none text-fg-tertiary" />
          <span className={`truncate text-xs ${gitColor || 'text-fg-secondary'}`}>{node.name}</span>
        </button>
      )}

      {contextMenu?.node.path === node.path && (
        <ContextMenu
          ref={menuRef}
          x={contextMenu.x}
          y={contextMenu.y}
          isDirectory={false}
          onAction={(action) => void handleContextAction(action)}
        />
      )}
    </>
  );
}

const ContextMenu = forwardRef<
  HTMLDivElement,
  {
    x: number;
    y: number;
    isDirectory: boolean;
    onAction: (action: string) => void;
  }
>(function ContextMenu({ x, y, isDirectory, onAction }, ref) {
  const itemClass =
    'block w-full px-3 py-1.5 text-left text-xs text-fg-secondary hover:bg-bg-overlay hover:text-fg-primary';

  return (
    <div
      ref={ref}
      className="fixed z-50 min-w-[180px] overflow-hidden rounded-lg border border-border-subtle bg-bg-elevated py-1 shadow-lg"
      style={{ left: x, top: y }}
    >
      {isDirectory ? (
        <>
          <button type="button" className={itemClass} onClick={() => onAction('new-file')}>
            New File
          </button>
          <button type="button" className={itemClass} onClick={() => onAction('new-folder')}>
            New Folder
          </button>
        </>
      ) : null}
      <button type="button" className={itemClass} onClick={() => onAction('rename')}>
        Rename
      </button>
      {!isDirectory ? (
        <button type="button" className={itemClass} onClick={() => onAction('duplicate')}>
          Duplicate
        </button>
      ) : null}
      <button type="button" className={itemClass} onClick={() => onAction('delete')}>
        Delete
      </button>
      <div className="my-1 border-t border-border-subtle" />
      <button type="button" className={itemClass} onClick={() => onAction('copy-path')}>
        Copy Path
      </button>
      <button type="button" className={itemClass} onClick={() => onAction('copy-relative')}>
        Copy Relative Path
      </button>
      <button type="button" className={itemClass} onClick={() => onAction('reveal')}>
        Reveal in Finder
      </button>
    </div>
  );
});
