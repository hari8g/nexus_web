import { useEffect, useMemo, useState } from 'react';
import type { ChatMessage } from '@nexus/shared-types';
import { useKartonProcedure } from '../../hooks/use-karton';
import { computeUnifiedDiff } from '../../lib/compute-unified-diff';
import { diffStats } from '../../lib/diff-stats';
import { findEditCheckpointBefore } from '../../lib/edit-diff-from-checkpoint';

type ToolMsg = Extract<ChatMessage, { role: 'tool' }>;

function pathFromParams(p: Record<string, unknown>): string | undefined {
  if (typeof p.path === 'string') return p.path;
  if (typeof p.uri === 'string') return p.uri;
  return undefined;
}

function DiffLineView({
  lines,
  maxHeight = 'max-h-48',
}: {
  lines: ReturnType<typeof computeUnifiedDiff>;
  maxHeight?: string;
}) {
  const changedOnly = lines.filter((line) => line.type !== 'context');

  if (changedOnly.length === 0) {
    return (
      <div className="px-2 py-1.5 text-xs text-fg-tertiary">No line changes detected.</div>
    );
  }

  return (
    <pre className={`overflow-y-auto px-2 pb-2 font-mono text-[11px] leading-relaxed ${maxHeight}`}>
      {changedOnly.map((line, i) => (
        <div
          key={i}
          className={
            line.type === 'add'
              ? 'bg-nexus-green/10 text-nexus-green'
              : line.type === 'remove'
                ? 'bg-nexus-red/10 text-nexus-red line-through'
                : 'text-fg-tertiary'
          }
        >
          {line.type === 'add' ? '+ ' : line.type === 'remove' ? '- ' : '  '}
          {line.text}
        </div>
      ))}
    </pre>
  );
}

export function EditToolDiffPreview({
  message,
  allMessages,
  messageIdx,
}: {
  message: ToolMsg;
  allMessages?: ChatMessage[];
  messageIdx?: number;
}) {
  const { fileSystem } = useKartonProcedure();
  const p = message.rawParams as Record<string, unknown>;
  const filePath = pathFromParams(p);
  const fileName = filePath?.split(/[/\\]/).pop() ?? 'file';

  const checkpointBefore = useMemo(() => {
    if (!allMessages || messageIdx === undefined || !filePath) return undefined;
    return findEditCheckpointBefore(allMessages, messageIdx, filePath);
  }, [allMessages, filePath, messageIdx]);

  const [afterContent, setAfterContent] = useState<string | null>(null);

  useEffect(() => {
    if (!filePath || message.type !== 'success') return;
    let cancelled = false;
    void fileSystem.readFile(filePath).then(
      (content) => {
        if (!cancelled) setAfterContent(content);
      },
      () => {
        if (!cancelled) setAfterContent(null);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [filePath, fileSystem, message.type]);

  if (message.name === 'create_file_or_folder') {
    return (
      <div className="border-t border-border-subtle px-2 py-1.5 text-xs text-fg-secondary">
        Created <span className="font-mono">{fileName}</span>
      </div>
    );
  }

  if (message.name !== 'edit_file' && message.name !== 'rewrite_file') {
    return null;
  }

  if (message.type !== 'success') {
    return null;
  }

  const before = checkpointBefore ?? '';
  const after = afterContent ?? '';
  const diffLines = computeUnifiedDiff(before, after, 80);
  const stats = diffStats(diffLines);

  return (
    <div className="border-t border-border-subtle">
      <div className="flex items-center justify-between gap-2 px-2 py-1">
        <span className="truncate font-mono text-[11px] text-fg-secondary">{fileName}</span>
        <span className="shrink-0 font-mono text-[10px] text-fg-tertiary">
          +{stats.additions} −{stats.deletions}
        </span>
      </div>
      <DiffLineView lines={diffLines} />
    </div>
  );
}
