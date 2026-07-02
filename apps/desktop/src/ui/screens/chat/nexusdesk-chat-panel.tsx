import { useState } from 'react';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { AgentRail } from '../layout/agent-rail';
import { ChatColumn } from '../layout/chat-column';
import { ResizeHandle } from '../../components/layout/resize-handle';
import { PanelLeft } from 'lucide-react';
import { cn } from '../../lib/utils';

const AGENT_RAIL_MIN = 200;
const AGENT_RAIL_MAX = 360;
const AGENT_RAIL_DEFAULT = 260;
const AGENT_RAIL_COMPACT = 220;

export function NexusDeskChatPanel({
  layoutAspect = 'balanced',
}: {
  layoutAspect?: 'wide' | 'balanced' | 'compact';
}) {
  const fileTreeOpen = useKartonState((s) => s.ui.fileTreeOpen);
  const { ui } = useKartonProcedure();
  const [agentRailWidth, setAgentRailWidth] = useState(AGENT_RAIL_DEFAULT);

  const railMax = layoutAspect === 'compact' ? AGENT_RAIL_COMPACT : AGENT_RAIL_MAX;
  const railWidth = Math.min(
    railMax,
    Math.max(AGENT_RAIL_MIN, layoutAspect === 'compact' ? AGENT_RAIL_COMPACT : agentRailWidth),
  );

  return (
    <div className="flex h-full min-h-0 min-w-0 overflow-hidden">
      <div
        className="nexus-panel-rail flex h-full min-h-0 shrink-0 flex-col overflow-hidden border-r border-border-subtle"
        style={{
          width: railWidth,
          minWidth: AGENT_RAIL_MIN,
          maxWidth: railMax,
        }}
      >
        <AgentRail compact={layoutAspect === 'compact'} />
      </div>

      {layoutAspect !== 'compact' && (
        <ResizeHandle
          axis="horizontal"
          onResize={setAgentRailWidth}
          min={AGENT_RAIL_MIN}
          max={AGENT_RAIL_MAX}
        />
      )}

      <div className="flex min-h-0 min-w-0 flex-1 basis-0 flex-col overflow-hidden">
        <div className="nexus-glass flex shrink-0 items-center justify-between gap-2 border-b border-border-subtle px-3 py-1.5">
          <span className="text-[11px] font-medium tracking-wide text-fg-tertiary">
            Conversation
          </span>
          <button
            type="button"
            title={fileTreeOpen ? 'Hide file tree' : 'Show file tree'}
            onClick={() => void ui.setFileTreeOpen(!fileTreeOpen)}
            className={cn(
              'rounded-lg p-1.5 transition-all',
              fileTreeOpen
                ? 'bg-nexus-blue/15 text-nexus-blue ring-1 ring-nexus-blue/20'
                : 'text-fg-tertiary hover:bg-bg-highlight hover:text-fg-primary',
            )}
          >
            <PanelLeft size={15} strokeWidth={1.75} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden">
          <ChatColumn />
        </div>
      </div>
    </div>
  );
}
