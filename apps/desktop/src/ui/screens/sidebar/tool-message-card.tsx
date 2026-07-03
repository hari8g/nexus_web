import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import type { ChatMessage, ToolName } from '@nexus/shared-types';
import { ChevronRight, Edit, ExternalLink, File, FolderOpen, Search, Terminal, Trash2 } from 'lucide-react';
import { Badge } from '../../components/ui/badge';
import { useKartonProcedure } from '../../hooks/use-karton';
import { useLayout } from '../../lib/layout-context';
import { useEditor } from '../main-content/editor-context';
import { resolvePendingApproval, isPendingApprovalForMessage } from '../../lib/pending-approval-utils';
import { dispatchFileHighlight } from '../../lib/file-tree-events';
import { Button } from '../../components/ui/button';

import { EditToolDiffPreview } from './edit-tool-diff-preview';

type ToolMsg = Extract<ChatMessage, { role: 'tool' }>;

const toolCategoryOf = (name: ToolName): 'read' | 'edit' | 'search' | 'run' | 'delete' => {
  if (['read_file', 'get_file_outline', 'get_symbol', 'ls_dir', 'get_dir_tree'].includes(name)) {
    return 'read';
  }
  if (['edit_file', 'rewrite_file', 'create_file_or_folder'].includes(name)) {
    return 'edit';
  }
  if (
    [
      'search_codebase',
      'search_symbols',
      'search_for_files',
      'search_pathnames_only',
      'search_web',
      'search_in_file',
    ].includes(name)
  ) {
    return 'search';
  }
  if (['run_command', 'run_persistent_command', 'open_persistent_terminal'].includes(name)) {
    return 'run';
  }
  if (['delete_file_or_folder', 'kill_persistent_terminal'].includes(name)) {
    return 'delete';
  }
  return 'read';
};

export function ToolMessageCard({
  message,
  allMessages,
  messageIdx,
  agentId,
  pendingApproval,
}: {
  message: ToolMsg;
  agentId: string;
  allMessages?: ChatMessage[];
  messageIdx?: number;
  pendingApproval?: ReturnType<typeof resolvePendingApproval>;
}) {
  const { fileSystem, agent } = useKartonProcedure();
  const { openFile } = useEditor();
  const { openEditor } = useLayout();
  const [expanded, setExpanded] = useState(false);
  const category = toolCategoryOf(message.name);
  const isRunning = message.type === 'running_now';
  const isAwaitingApproval = message.type === 'tool_request';
  const showApprovalActions =
    isAwaitingApproval && isPendingApprovalForMessage(pendingApproval ?? null, message);
  const isError = message.type === 'tool_error' || message.type === 'invalid_params';
  const isRejected = message.type === 'rejected';
  const isSuccess = message.type === 'success';
  const isEditTool = ['edit_file', 'rewrite_file', 'create_file_or_folder'].includes(message.name);
  const showInlineDiff =
    isEditTool &&
    message.name !== 'create_file_or_folder' &&
    (isSuccess || isAwaitingApproval);
  const showDetails = expanded && (isSuccess || isError);
  const createdPath =
    message.name === 'create_file_or_folder' && isSuccess
      ? String((message.params as { path?: string }).path ?? (message.rawParams as { path?: string }).path ?? '')
      : '';

  useEffect(() => {
    if (createdPath) dispatchFileHighlight(createdPath);
  }, [createdPath]);

  return (
    <div
      className={`mb-0.5 overflow-hidden rounded-md border ${
        showApprovalActions
          ? 'border-nexus-amber/40 bg-nexus-amber/5'
          : isError
          ? 'border-red-500/20 bg-red-500/5'
          : isRejected
            ? 'border-border-subtle bg-bg-base'
            : 'border-border-subtle bg-bg-surface'
      }`}
    >
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="flex w-full items-center gap-2 px-2 py-1.5 text-left transition-colors hover:bg-bg-overlay/50"
      >
        <Badge variant={category}>{categoryIcon(category)}</Badge>
        <span className="flex-1 truncate font-mono text-xs text-fg-secondary">
          {toolSummaryLabel(message)}
        </span>
        {isRunning && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-nexus-blue" />}
        {showApprovalActions && <span className="text-[10px] font-medium text-nexus-amber">Needs approval</span>}
        {isError && <span className="text-xs text-red-400">error</span>}
        {isRejected && <span className="text-xs text-fg-tertiary">rejected</span>}
        <ChevronRight
          size={12}
          className={`text-fg-tertiary transition-transform ${expanded ? 'rotate-90' : ''}`}
        />
      </button>

      {isSuccess && message.name === 'create_file_or_folder' && createdPath && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle px-2 py-1.5">
          <span className="truncate font-mono text-[11px] text-fg-secondary">{createdPath}</span>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-border-subtle px-2 py-0.5 text-[10px] text-fg-secondary hover:bg-bg-overlay"
            onClick={() => {
              openEditor();
              void openFile(createdPath);
            }}
          >
            <ExternalLink size={10} /> Open
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-border-subtle px-2 py-0.5 text-[10px] text-fg-secondary hover:bg-bg-overlay"
            onClick={() => {
              dispatchFileHighlight(createdPath);
              void fileSystem.openInFinder(createdPath);
            }}
          >
            <FolderOpen size={10} /> Reveal
          </button>
        </div>
      )}

      {showApprovalActions && pendingApproval && (
        <div className="flex flex-col gap-2 border-t border-nexus-amber/20 px-2 py-2">
          <p className="text-[11px] font-medium text-nexus-amber">
            Approval required ({pendingApproval.type})
          </p>
          <p className="font-mono text-[11px] text-fg-secondary">{pendingApproval.description}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="accept"
              size="sm"
              onClick={() => void agent.approveAction(agentId, pendingApproval.toolId)}
            >
              Approve
            </Button>
            <Button
              variant="reject"
              size="sm"
              onClick={() => void agent.rejectAction(agentId, pendingApproval.toolId)}
            >
              Reject
            </Button>
          </div>
        </div>
      )}

      {showInlineDiff && (
        <EditToolDiffPreview
          message={message}
          allMessages={allMessages}
          messageIdx={messageIdx}
        />
      )}

      {showDetails && (
        <div className="border-t border-border-subtle px-2 py-1.5">
          <pre
            className={`max-h-48 overflow-y-auto whitespace-pre-wrap break-words font-mono text-xs ${
              isError ? 'text-red-300' : 'text-fg-secondary'
            }`}
          >
            {message.content}
          </pre>
        </div>
      )}
    </div>
  );
}

function toolSummaryLabel(msg: ToolMsg): string {
  const p = msg.rawParams as Record<string, unknown>;
  const rawPath = typeof p.path === 'string' ? p.path : typeof p.uri === 'string' ? p.uri : undefined;
  const path = rawPath?.split('/').pop();
  switch (msg.name) {
    case 'read_file':
      return `Read ${path ?? 'file'}`;
    case 'edit_file':
      return `Edit ${path ?? 'file'}`;
    case 'rewrite_file':
      return `Rewrite ${path ?? 'file'}`;
    case 'create_file_or_folder':
      return `Create ${path ?? 'path'}`;
    case 'delete_file_or_folder':
      return `Delete ${path ?? 'path'}`;
    case 'run_command':
    case 'run_persistent_command':
      return `$ ${String(p.command ?? '')}`;
    case 'search_codebase':
      return `Search codebase: "${String(p.query ?? '')}"`;
    case 'search_web':
      return `Web: "${String(p.query ?? '')}"`;
    default:
      return msg.name.replace(/_/g, ' ');
  }
}

function categoryIcon(cat: string): ReactNode {
  const icons: Record<string, ReactNode> = {
    read: <File size={10} />,
    edit: <Edit size={10} />,
    search: <Search size={10} />,
    run: <Terminal size={10} />,
    delete: <Trash2 size={10} />,
  };
  return icons[cat] ?? null;
}
