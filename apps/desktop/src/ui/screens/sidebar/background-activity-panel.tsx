import type { AgentStreamState } from '@nexus/shared-types';
import { Square } from 'lucide-react';
import { Spinner } from '../../components/ui/spinner';
import { Button } from '../../components/ui/button';

export function BackgroundActivityPanel({
  streamState,
  idleStatus,
  onStop,
}: {
  streamState: AgentStreamState;
  idleStatus: { title: string; detail?: string } | null;
  onStop?: () => void;
}) {
  const label = getActivityLabel(streamState, idleStatus);

  return (
    <div className="mx-1 flex items-center justify-between gap-3 rounded-xl border border-border-subtle/80 bg-bg-elevated/60 px-3 py-2.5 backdrop-blur-sm">
      <div className="flex min-w-0 items-center gap-2.5">
        <Spinner size={12} />
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-fg-primary">{label}</p>
          {idleStatus?.detail && streamState.type === 'idle' && (
            <p className="truncate text-[10px] text-fg-tertiary">{idleStatus.detail}</p>
          )}
        </div>
      </div>
      {onStop && (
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
  );
}

function getActivityLabel(
  state: AgentStreamState,
  idle: { title: string; detail?: string } | null,
): string {
  if (idle?.title && state.type === 'idle') {
    return idle.title;
  }
  switch (state.type) {
    case 'llm':
      return 'Thinking…';
    case 'tool':
      return `Running ${state.toolName.replace(/_/g, ' ')}…`;
    case 'awaiting_user':
      return `Waiting for approval (${state.approvalType})`;
    default:
      return idle?.title ?? 'Working…';
  }
}
