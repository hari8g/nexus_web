import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { resolveNewAgentMount } from '../../lib/workspace-utils';
import { ChatPanel } from '../sidebar/chat-panel';
import { EmptyChatState } from './empty-chat-state';
import { TourChatInputPreview } from '../onboarding/tour-chat-input-preview';
import { WorkspaceBar } from './workspace-bar';

export function ChatColumn() {
  const activeAgentId = useKartonState((s) => s.activeAgentId);
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const activeWorkspaceKey = useKartonState((s) => s.activeWorkspaceKey);
  const railNewAgentWorkspaceKey = useKartonState((s) => s.railNewAgentWorkspaceKey);
  const { workspace } = useKartonProcedure();

  const newAgentMount = resolveNewAgentMount(
    workspaceMounts,
    activeWorkspaceKey,
    railNewAgentWorkspaceKey,
  );

  const hasWorkspace = workspaceMounts.length > 0;

  const handleConnectWorkspace = async () => {
    await workspace.connectFromPicker({ createAgent: false });
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-bg-canvas">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {activeAgentId ? (
          <ChatPanel agentId={activeAgentId} />
        ) : (
          <>
            <EmptyChatState
              hasWorkspace={hasWorkspace}
              workspaceName={newAgentMount?.displayName}
              onConnectWorkspace={() => void handleConnectWorkspace()}
            />
            <TourChatInputPreview />
          </>
        )}
      </div>
      <WorkspaceBar />
    </div>
  );
}
