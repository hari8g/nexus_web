import type { AgentStreamState, PendingApproval } from '@nexus/shared-types';
import { Square } from 'lucide-react';
import { Spinner } from '../../components/ui/spinner';
import { Button } from '../../components/ui/button';

export function BackgroundActivityPanel({
  streamState,
  idleStatus,
  onStop,
  pendingApproval,
  onApprove,
  onReject,
}: {
  streamState: AgentStreamState;
  idleStatus: { title: string; detail?: string } | null;
  onStop?: () => void;
  pendingApproval?: PendingApproval | null;
  onApprove?: () => void;
  onReject?: () => void;
}) {
  const label = getActivityLabel(streamState, idleStatus, pendingApproval);
  const awaitingApproval = Boolean(pendingApproval);
  const livePreview = getLivePreview(streamState);

  return (
    <div className="mx-1 flex flex-col gap-2 rounded-xl border border-border-subtle/80 bg-bg-elevated/60 px-3 py-2.5 backdrop-blur-sm">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {!awaitingApproval && <Spinner size={12} />}
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-fg-primary">{label}</p>
            {idleStatus?.detail && (streamState.type === 'idle' || streamState.type === 'planning') && (
              <p className="truncate text-[10px] text-fg-tertiary">{idleStatus.detail}</p>
            )}
          </div>
        </div>
        {onStop && !awaitingApproval && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onStop}
            className="shrink-0 gap-1.5 rounded-lg text-nexus-red hover:bg-nexus-red/10 hover:text-nexus-red"
          >
            <Square size={12} fill="currentColor" />
            Stop
          </Button>
        )}
      </div>

      {livePreview && !awaitingApproval && (
        <div className="max-h-40 overflow-y-auto rounded-lg border border-border-subtle/80 bg-bg-base/80 px-2.5 py-2">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-fg-tertiary">
            {livePreview.title}
          </p>
          <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-fg-secondary">
            {livePreview.text}
          </pre>
        </div>
      )}

      {awaitingApproval && onApprove && onReject && pendingApproval && (
        <div className="rounded-lg border border-nexus-amber/25 bg-nexus-amber/5 px-2.5 py-2">
          <p className="text-[11px] font-medium text-nexus-amber">
            Approve {pendingApproval.type} action?
          </p>
          <p className="mt-0.5 truncate font-mono text-[11px] text-fg-secondary">
            {pendingApproval.toolName}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="accept" size="sm" onClick={onApprove}>
              Approve
            </Button>
            <Button variant="reject" size="sm" onClick={onReject}>
              Reject
            </Button>
            {onStop && (
              <Button variant="ghost" size="sm" onClick={onStop} className="text-fg-tertiary">
                Stop
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function getLivePreview(
  state: AgentStreamState,
): { title: string; text: string } | null {
  if (state.type === 'planning' && state.draftText.trim()) {
    return { title: 'Planning', text: tailPreview(state.draftText, 1200) };
  }
  if (state.type === 'llm') {
    if (state.reasoning?.trim()) {
      return { title: 'Thinking', text: tailPreview(state.reasoning, 1600) };
    }
    if (state.displayContent?.trim()) {
      return { title: 'Composing', text: tailPreview(state.displayContent, 1200) };
    }
  }
  return null;
}

function tailPreview(text: string, maxChars: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return trimmed;
  return `…${trimmed.slice(-maxChars)}`;
}

function getActivityLabel(
  state: AgentStreamState,
  idle: { title: string; detail?: string } | null,
  pendingApproval?: { type: string } | null,
): string {
  if (pendingApproval) {
    return `Waiting for approval (${pendingApproval.type})`;
  }
  if (state.type === 'planning') {
    return 'Planning…';
  }
  if (idle?.title && state.type === 'idle') {
    return idle.title;
  }
  switch (state.type) {
    case 'llm':
      return state.reasoning?.trim() ? 'Thinking…' : 'Working…';
    case 'tool':
      return `Running ${state.toolName.replace(/_/g, ' ')}…`;
    case 'awaiting_user':
      return pendingApproval
        ? `Waiting for approval (${state.approvalType})`
        : 'Review the tool card above — approve or reject to continue';
    default:
      return idle?.title ?? 'Working…';
  }
}
