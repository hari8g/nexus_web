import { Check, RotateCcw, Save } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '../../components/ui/button';
import { Spinner } from '../../components/ui/spinner';
import { computeUnifiedDiff } from '../../lib/compute-unified-diff';
import { diffStats } from '../../lib/diff-stats';
import { useEditor } from './editor-context';
import { InlineDiffView } from './inline-diff-view';
import { MonacoDiffEditor } from './monaco-diff-editor';
import { MonacoEditor } from './monaco-editor';

/** File editor content only (no preview / welcome). */
export function EditorFilePane() {
  const {
    tabs,
    activeTab,
    updateTabContent,
    saveActiveTab,
    acceptAgentDiff,
    rejectAgentDiff,
  } = useEditor();

  const [diffViewMode, setDiffViewMode] = useState<'inline' | 'monaco'>('inline');

  const fileTab = activeTab?.kind === 'file' ? activeTab : tabs.find((t) => t.kind === 'file');

  const diffStatsLabel = useMemo(() => {
    if (!fileTab?.agentDiff) return null;
    const { before, after } = fileTab.agentDiff;
    const stats = diffStats(computeUnifiedDiff(before, after, Number.MAX_SAFE_INTEGER));
    return `+${stats.additions} −${stats.deletions} lines`;
  }, [fileTab?.agentDiff]);

  if (!fileTab) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-fg-tertiary">
        No file open
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      {fileTab.agentDiff && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-nexus-blue/30 bg-nexus-blue/5 px-2 py-1.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-[11px] text-fg-secondary">
              Agent updated this file — review changes
            </span>
            {diffStatsLabel && (
              <span className="font-mono text-[11px] text-fg-tertiary">{diffStatsLabel}</span>
            )}
            <div className="flex rounded border border-border-subtle text-[10px]">
              <button
                type="button"
                onClick={() => setDiffViewMode('inline')}
                className={`px-2 py-0.5 ${
                  diffViewMode === 'inline'
                    ? 'bg-bg-overlay text-fg-primary'
                    : 'text-fg-tertiary hover:text-fg-secondary'
                }`}
              >
                Line diff
              </button>
              <button
                type="button"
                onClick={() => setDiffViewMode('monaco')}
                className={`px-2 py-0.5 ${
                  diffViewMode === 'monaco'
                    ? 'bg-bg-overlay text-fg-primary'
                    : 'text-fg-tertiary hover:text-fg-secondary'
                }`}
              >
                Editor
              </button>
            </div>
          </div>
          <div className="flex shrink-0 gap-1.5">
            <Button
              variant="accept"
              size="xs"
              className="gap-1"
              onClick={() => acceptAgentDiff(fileTab.id)}
            >
              <Check size={12} />
              Accept
            </Button>
            <Button
              variant="reject"
              size="xs"
              className="gap-1"
              onClick={() => void rejectAgentDiff(fileTab.id)}
            >
              <RotateCcw size={12} />
              Reject
            </Button>
          </div>
        </div>
      )}

      {fileTab.isDirty && !fileTab.isReadOnly && !fileTab.agentDiff && (
        <div className="flex shrink-0 items-center justify-end gap-2 border-b border-border-subtle bg-bg-surface px-2 py-1">
          <span className="text-[11px] text-fg-tertiary">Unsaved changes</span>
          <Button variant="secondary" size="xs" onClick={() => void saveActiveTab()} className="gap-1">
            <Save size={12} />
            Save
          </Button>
        </div>
      )}

      <div className="relative min-h-0 flex-1 overflow-hidden">
        {fileTab.content === null ? (
          <div className="flex h-full w-full items-center justify-center bg-bg-base">
            <Spinner size={24} />
          </div>
        ) : fileTab.agentDiff ? (
          diffViewMode === 'monaco' ? (
            <MonacoDiffEditor
              key={`diff-${fileTab.id}-${fileTab.contentRevision}`}
              filePath={fileTab.filePath}
              original={fileTab.agentDiff.before}
              modified={fileTab.agentDiff.after}
            />
          ) : (
            <InlineDiffView
              key={`inline-diff-${fileTab.id}-${fileTab.contentRevision}`}
              filePath={fileTab.filePath}
              before={fileTab.agentDiff.before}
              after={fileTab.agentDiff.after}
            />
          )
        ) : (
          <MonacoEditor
            key={fileTab.id}
            filePath={fileTab.filePath}
            value={fileTab.content}
            contentRevision={fileTab.contentRevision}
            readOnly={fileTab.isReadOnly}
            onChange={(value) => updateTabContent(fileTab.id, value)}
          />
        )}
      </div>
    </div>
  );
}
