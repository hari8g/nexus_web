import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ChatMessage } from '@nexus/shared-types';
import { Check, FilePlus, FilePen, FileX, RotateCcw, X } from 'lucide-react';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { Button } from '../../components/ui/button';
import { MonacoDiffEditor } from './monaco-diff-editor';
import {
  findLatestCheckpointSnapshot,
  inferFileChangeKind,
  type FileChangeKind,
} from '../../lib/review-changes-utils';

type FileReview = {
  path: string;
  before: string;
  after: string;
  kind: FileChangeKind;
};

function fileName(path: string): string {
  return path.split(/[/\\]/).pop() ?? path;
}

function ChangeIcon({ kind }: { kind: FileChangeKind }) {
  if (kind === 'added') return <FilePlus size={13} className="text-nexus-green" />;
  if (kind === 'deleted') return <FileX size={13} className="text-nexus-red" />;
  return <FilePen size={13} className="text-nexus-amber" />;
}

export function ReviewChangesDrawer({
  agentId,
  open,
  onClose,
}: {
  agentId: string;
  open: boolean;
  onClose: () => void;
}) {
  const { agent, fileSystem } = useKartonProcedure();
  const delivery = useKartonState((s) => s.agents[agentId]?.delivery);
  const messages = useKartonState((s) => s.agents[agentId]?.thread.messages ?? []);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [reviews, setReviews] = useState<FileReview[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyPath, setBusyPath] = useState<string | null>(null);

  const paths = delivery?.filesChanged ?? [];

  const loadReviews = useCallback(async () => {
    if (!open || paths.length === 0) {
      setReviews([]);
      return;
    }
    setLoading(true);
    try {
      const rows: FileReview[] = [];
      for (const path of paths) {
        const before = findLatestCheckpointSnapshot(messages as ChatMessage[], path) ?? '';
        let after = '';
        try {
          after = await fileSystem.readFile(path);
        } catch {
          after = '';
        }
        rows.push({
          path,
          before,
          after,
          kind: inferFileChangeKind(before, after),
        });
      }
      setReviews(rows);
      setSelectedPath((current) => {
        if (current && rows.some((r) => r.path === current)) return current;
        return rows[0]?.path ?? null;
      });
    } finally {
      setLoading(false);
    }
  }, [fileSystem, messages, open, paths]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  const selected = useMemo(
    () => reviews.find((r) => r.path === selectedPath) ?? null,
    [reviews, selectedPath],
  );

  const handleAccept = async (path: string) => {
    setBusyPath(path);
    try {
      await agent.clearDeliveryPendingDiffs(agentId, path);
      if (selectedPath === path) {
        const remaining = paths.filter((p) => p !== path);
        setSelectedPath(remaining[0] ?? null);
      }
      if (paths.length <= 1) onClose();
    } finally {
      setBusyPath(null);
    }
  };

  const handleRevert = async (review: FileReview) => {
    setBusyPath(review.path);
    try {
      if (review.kind !== 'deleted') {
        await fileSystem.writeFile(review.path, review.before);
      } else {
        await fileSystem.deleteEntry(review.path, false);
      }
      await agent.clearDeliveryPendingDiffs(agentId, review.path);
      if (paths.length <= 1) onClose();
    } finally {
      setBusyPath(null);
    }
  };

  if (!open) return null;

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-bg-base/95 backdrop-blur-sm">
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-border-subtle px-3">
        <div className="text-[13px] font-medium text-fg-primary">
          Review changes
          {paths.length > 0 && (
            <span className="ml-2 text-[11px] font-normal text-fg-tertiary">
              {paths.length} file{paths.length === 1 ? '' : 's'}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-fg-tertiary hover:bg-bg-overlay hover:text-fg-primary"
        >
          <X size={14} />
        </button>
      </div>

      {loading ? (
        <div className="flex flex-1 items-center justify-center text-sm text-fg-tertiary">
          Loading diffs…
        </div>
      ) : reviews.length === 0 ? (
        <div className="flex flex-1 items-center justify-center text-sm text-fg-tertiary">
          No pending file changes.
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          <div className="flex w-56 shrink-0 flex-col border-r border-border-subtle bg-bg-elevated/50">
            <div className="flex-1 overflow-y-auto p-1.5">
              {reviews.map((review) => (
                <button
                  key={review.path}
                  type="button"
                  onClick={() => setSelectedPath(review.path)}
                  className={`mb-0.5 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[11px] ${
                    selectedPath === review.path
                      ? 'bg-bg-base text-fg-primary ring-1 ring-border-subtle'
                      : 'text-fg-secondary hover:bg-bg-overlay'
                  }`}
                >
                  <ChangeIcon kind={review.kind} />
                  <span className="truncate font-mono">{fileName(review.path)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex min-w-0 flex-1 flex-col">
            {selected && (
              <>
                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border-subtle px-3 py-2">
                  <span className="truncate font-mono text-[11px] text-fg-secondary">{selected.path}</span>
                  <div className="flex shrink-0 gap-1.5">
                    <Button
                      variant="accept"
                      size="xs"
                      className="gap-1"
                      disabled={busyPath === selected.path}
                      onClick={() => void handleAccept(selected.path)}
                    >
                      <Check size={12} />
                      Accept
                    </Button>
                    <Button
                      variant="reject"
                      size="xs"
                      className="gap-1"
                      disabled={busyPath === selected.path}
                      onClick={() => void handleRevert(selected)}
                    >
                      <RotateCcw size={12} />
                      Revert
                    </Button>
                  </div>
                </div>
                <div className="min-h-0 flex-1">
                  <MonacoDiffEditor
                    key={selected.path}
                    filePath={selected.path}
                    original={selected.before}
                    modified={selected.after}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
