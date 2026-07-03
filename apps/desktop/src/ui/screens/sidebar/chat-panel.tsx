import { useEffect, useRef } from 'react';
import { Folder, Square } from 'lucide-react';
import { MpsLogo } from '../../components/mps-logo';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { getAgentDisplayName } from '@shared/agent-display-name';
import { isAgentRunning } from '../../lib/agent-status';
import { resolvePendingApproval, hasInlineApprovalCard } from '../../lib/pending-approval-utils';
import { mountForAgent } from '../../lib/workspace-utils';
import { AgentDeliverySummaryCard, AgentIdleStatusBanner } from './agent-delivery-summary';
import { ApprovalRequest } from './approval-request';
import { BackgroundActivityPanel } from './background-activity-panel';
import { ChatInput } from './chat-input';
import { ChatMessageRenderer } from './chat-message-renderer';

export function ChatPanel({ agentId }: { agentId: string }) {
  const agentState = useKartonState((s) => s.agents[agentId]);
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const { agent } = useKartonProcedure();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [agentState?.thread.messages.length]);

  if (!agentState) return null;

  const { thread, streamState, idleStatus, delivery } = agentState;
  const approval = resolvePendingApproval(agentState);
  const inlineApproval = hasInlineApprovalCard(agentState, approval);
  const isRunning = isAgentRunning(agentState);
  const workspaceMount = mountForAgent(agentState, workspaceMounts);
  const workspaceLabel =
    workspaceMount?.displayName ??
    agentState.mountedWorkspacePaths[0]?.split(/[/\\]/).pop() ??
    null;

  let streamingAssistantIdx = -1;
  if (isRunning && streamState.type === 'llm') {
    for (let i = thread.messages.length - 1; i >= 0; i -= 1) {
      if (thread.messages[i]?.role === 'assistant') {
        streamingAssistantIdx = i;
        break;
      }
    }
  }

  const handleApprove = () => {
    if (approval) void agent.approveAction(agentId, approval.toolId);
  };
  const handleReject = () => {
    if (approval) void agent.rejectAction(agentId, approval.toolId);
  };
  const handleStop = () => void agent.cancelRun(agentId);

  const agentTitle = getAgentDisplayName(agentState);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden nexus-canvas">
      <div className="nexus-glass flex shrink-0 items-center justify-between gap-3 border-b border-border-subtle px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <MpsLogo size="sm" interactive />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-fg-primary">
              {agentTitle !== 'New agent' ? agentTitle : 'New conversation'}
            </p>
            {workspaceLabel && (
              <p className="flex items-center gap-1 truncate text-[11px] text-fg-tertiary">
                <Folder size={10} className="shrink-0" />
                {workspaceLabel}
              </p>
            )}
          </div>
        </div>
        {isRunning && (
          <button
            type="button"
            onClick={handleStop}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-nexus-red/25 bg-nexus-red/10 px-3 py-1.5 text-[11px] font-semibold text-nexus-red transition-colors hover:bg-nexus-red/15"
          >
            <Square size={11} fill="currentColor" />
            Stop
          </button>
        )}
      </div>

      <div
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        data-tour="chat-messages"
      >
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-1 px-4 py-5">
          {thread.messages.length === 0 && (
            <div className="flex flex-col items-center py-16 text-center">
              <div className="mb-4 flex items-center justify-center">
              <MpsLogo size="lg" interactive framed />
            </div>
              <p className="text-sm font-medium text-fg-primary">Start the conversation</p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-fg-tertiary">
                Ask a question, attach files, or describe a task for your agent.
              </p>
            </div>
          )}
          {thread.messages.map((msg, idx) => (
            <ChatMessageRenderer
              key={idx}
              message={msg}
              agentId={agentId}
              messageIdx={idx}
              allMessages={thread.messages}
              isStreamingMessage={idx === streamingAssistantIdx}
              pendingApproval={approval}
            />
          ))}

          {(isRunning || (approval && !inlineApproval)) && (
            <BackgroundActivityPanel
              streamState={streamState}
              idleStatus={idleStatus}
              onStop={handleStop}
              pendingApproval={inlineApproval ? null : approval}
              onApprove={!inlineApproval && approval ? handleApprove : undefined}
              onReject={!inlineApproval && approval ? handleReject : undefined}
            />
          )}

          {approval && !inlineApproval && (
            <ApprovalRequest
              type={approval.type}
              toolName={approval.toolName}
              description={approval.description}
              onApprove={handleApprove}
              onReject={handleReject}
            />
          )}

          {delivery && !isRunning && (
            <AgentDeliverySummaryCard agentId={agentId} delivery={delivery} />
          )}

          {!delivery && !isRunning && idleStatus && (
            <AgentIdleStatusBanner idleStatus={idleStatus} />
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      <div className="shrink-0 border-t border-border-subtle bg-bg-elevated/50 px-3 pb-3 pt-2 backdrop-blur-sm" data-tour="chat-input">
        <div className="mx-auto w-full max-w-3xl">
          <ChatInput
            agentId={agentId}
            disabled={isRunning}
            onCancel={handleStop}
            isRunning={isRunning}
          />
        </div>
      </div>
    </div>
  );
}
