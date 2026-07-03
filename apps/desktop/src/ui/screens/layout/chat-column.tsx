import { useMemo } from 'react';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import {
  agentBelongsToWorkspace,
  resolveActiveMount,
  resolveNewAgentMount,
} from '../../lib/workspace-utils';
import { ChatPanel } from '../sidebar/chat-panel';
import { EmptyChatState } from './empty-chat-state';
import { TourChatInputPreview } from '../onboarding/tour-chat-input-preview';
import { WorkspaceBar } from './workspace-bar';

export function ChatColumn() {
  const activeAgentId = useKartonState((s) => s.activeAgentId);
  const agents = useKartonState((s) => s.agents);
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const activeWorkspaceKey = useKartonState((s) => s.activeWorkspaceKey);
  const railNewAgentWorkspaceKey = useKartonState((s) => s.railNewAgentWorkspaceKey);
  const resumedConversationCount = useKartonState((s) => s.ui.hydratedThreadCount ?? 0);
  const { workspace } = useKartonProcedure();

  const activeMount = resolveActiveMount(workspaceMounts, activeWorkspaceKey);
  const newAgentMount = resolveNewAgentMount(
    workspaceMounts,
    activeWorkspaceKey,
    railNewAgentWorkspaceKey,
  );

  const chatAgentId = useMemo(() => {
    if (!activeAgentId) return null;
    const entry = agents[activeAgentId];
    if (!entry) return null;
    if (activeMount && !agentBelongsToWorkspace(entry, activeMount.rootPath)) {
      return null;
    }
    return activeAgentId;
  }, [activeAgentId, agents, activeMount]);

  const hasWorkspace = workspaceMounts.length > 0;

  const handleConnectWorkspace = async () => {
    await workspace.connectFromPicker({ createAgent: false });
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-bg-canvas">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {chatAgentId ? (
          <ChatPanel agentId={chatAgentId} />
        ) : (
          <>
            <EmptyChatState
              hasWorkspace={hasWorkspace}
              workspaceName={newAgentMount?.displayName}
              onConnectWorkspace={() => void handleConnectWorkspace()}
              resumedConversationCount={resumedConversationCount}
            />
            <TourChatInputPreview />
          </>
        )}
      </div>
      <WorkspaceBar />
    </div>
  );
}
