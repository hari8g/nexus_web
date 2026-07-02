import { Plus } from 'lucide-react';
import { MpsLogo } from '../../components/mps-logo';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { Button } from '../../components/ui/button';
import { resolveNewAgentMount } from '../../lib/workspace-utils';
import { EmptyChatState } from '../layout/empty-chat-state';
import { AgentList } from './agent-list';
import { ChatPanel } from './chat-panel';

export function Sidebar() {
  const activeAgentId = useKartonState((s) => s.activeAgentId);
  const activeWorkspaceKey = useKartonState((s) => s.activeWorkspaceKey);
  const railNewAgentWorkspaceKey = useKartonState((s) => s.railNewAgentWorkspaceKey);
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const { agent, workspace } = useKartonProcedure();

  const newAgentMount = resolveNewAgentMount(
    workspaceMounts,
    activeWorkspaceKey,
    railNewAgentWorkspaceKey,
  );

  const hasWorkspace = workspaceMounts.length > 0;

  const handleNewAgent = async () => {
    if (!hasWorkspace) return;
    if (newAgentMount) {
      await agent.create({ workspacePaths: [newAgentMount.rootPath] });
      return;
    }
    if (workspaceMounts[0]) {
      await agent.create({ workspacePaths: [workspaceMounts[0].rootPath] });
    }
  };

  const handleConnectWorkspace = async () => {
    await workspace.connectFromPicker({ createAgent: false });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border-subtle px-3 py-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-fg-tertiary">
          <MpsLogo size="xs" />
          NexusDesk
        </span>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => void (hasWorkspace ? handleNewAgent() : handleConnectWorkspace())}
          title={hasWorkspace ? 'New Agent' : 'Connect workspace'}
        >
          <Plus size={14} />
        </Button>
      </div>

      <div className="max-h-40 flex-none overflow-y-auto">
        <AgentList />
      </div>

      <div className="flex-1 overflow-hidden border-t border-border-subtle">
        {activeAgentId ? (
          <ChatPanel agentId={activeAgentId} />
        ) : (
          <EmptyChatState
            hasWorkspace={hasWorkspace}
            workspaceName={newAgentMount?.displayName}
            onConnectWorkspace={() => void handleConnectWorkspace()}
          />
        )}
      </div>
    </div>
  );
}
