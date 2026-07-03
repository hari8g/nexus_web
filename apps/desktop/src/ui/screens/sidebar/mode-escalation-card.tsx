import { useState } from 'react';
import type { ToolName } from '@nexus/shared-types';
import { Hammer } from 'lucide-react';
import { useKartonProcedure } from '../../hooks/use-karton';
import { Button } from '../../components/ui/button';
import { escalationLabel } from '../../lib/file-tree-events';

export function ModeEscalationCard({
  agentId,
  toolName,
}: {
  agentId: string;
  toolName: ToolName;
}) {
  const { agent } = useKartonProcedure();
  const [busy, setBusy] = useState(false);

  const handleContinue = async () => {
    setBusy(true);
    try {
      await agent.setMode(agentId, 'agent');
      await agent.resumeAfterModeEscalation(agentId);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-1 my-2 rounded-xl border border-nexus-amber/25 bg-nexus-amber/5 px-3 py-2.5">
      <div className="flex items-start gap-2">
        <Hammer size={14} className="mt-0.5 shrink-0 text-nexus-amber" />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-fg-primary">
            This needs <span className="font-medium text-nexus-amber">Build</span> mode to{' '}
            {escalationLabel(toolName)}.
          </p>
          <Button
            variant="secondary"
            size="xs"
            className="mt-2 border-nexus-amber/30 bg-bg-base hover:bg-nexus-amber/10"
            disabled={busy}
            onClick={() => void handleContinue()}
          >
            {busy ? 'Switching…' : 'Switch & Continue'}
          </Button>
        </div>
      </div>
    </div>
  );
}
