import { useEffect, useRef, useState, useMemo } from 'react';
import type { ChatMessage, StagingSelection } from '@nexus/shared-types';
import { Bot, Pencil } from 'lucide-react';
import { StreamingMarkdown } from './streaming-markdown';
import { ToolMessageCard } from './tool-message-card';
import { PlanView } from './plan-view';
import { CheckpointCard } from './checkpoint-card';
import { AgentTurnSummaryCard } from './agent-turn-summary-card';
import { ModeEscalationCard } from './mode-escalation-card';
import type { PendingApproval } from '@nexus/shared-types';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { Button } from '../../components/ui/button';

export function ChatMessageRenderer({
  message,
  agentId,
  messageIdx,
  isStreamingMessage = false,
  allMessages,
  pendingApproval,
}: {
  message: ChatMessage;
  agentId: string;
  messageIdx: number;
  isStreamingMessage?: boolean;
  allMessages?: ChatMessage[];
  pendingApproval?: PendingApproval | null;
}) {
  switch (message.role) {
    case 'user':
      return (
        <UserMessageCard message={message} agentId={agentId} messageIdx={messageIdx} />
      );
    case 'assistant':
      return (
        <>
          {message.compacted && (
            <div className="my-2 flex items-center gap-2 px-3">
              <div className="h-px flex-1 bg-border-subtle" />
              <span className="text-[10px] uppercase tracking-wide text-fg-tertiary">
                Earlier messages compacted
              </span>
              <div className="h-px flex-1 bg-border-subtle" />
            </div>
          )}
          <AssistantMessageCard message={message} isStreaming={isStreamingMessage} />
          {!isStreamingMessage && allMessages && (
            <AgentTurnSummaryCard messages={allMessages} endIdx={messageIdx} />
          )}
        </>
      );
    case 'tool':
      return (
        <ToolMessageCard
          message={message}
          agentId={agentId}
          allMessages={allMessages}
          messageIdx={messageIdx}
          pendingApproval={pendingApproval}
        />
      );
    case 'plan':
      return <PlanView message={message} />;
    case 'checkpoint':
      return <CheckpointCard message={message} messageIdx={messageIdx} agentId={agentId} />;
    case 'mode_escalation_request':
      return <ModeEscalationCard agentId={agentId} toolName={message.toolName} />;
    case 'interrupted_streaming_tool':
      return <div className="py-1 text-xs text-fg-tertiary">— interrupted —</div>;
    default:
      return null;
  }
}

function UserMessageCard({
  message,
  agentId,
  messageIdx,
}: {
  message: Extract<ChatMessage, { role: 'user' }>;
  agentId: string;
  messageIdx: number;
}) {
  const { agent } = useKartonProcedure();
  const streamState = useKartonState((s) => s.agents[agentId]?.streamState);
  const isStreaming = streamState?.type !== 'idle';
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(message.displayContent || message.content);
  const [saving, setSaving] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isEditing) {
      setDraft(message.displayContent || message.content);
    }
  }, [message.displayContent, message.content, isEditing]);

  useEffect(() => {
    if (isEditing) {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(draft.length, draft.length);
    }
  }, [isEditing, draft.length]);

  const handleSubmitEdit = async () => {
    const next = draft.trim();
    if (!next || saving) return;
    setSaving(true);
    try {
      if (isStreaming) {
        await agent.cancelRun(agentId);
      }
      await agent.editUserMessage(agentId, messageIdx, next);
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="group flex justify-end py-1.5">
      <div className="nexus-message-user relative max-w-[88%]">
        {message.stagingSelections && message.stagingSelections.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1">
            {message.stagingSelections.map((sel, i) => (
              <StagingSelectionPill key={i} selection={sel} />
            ))}
          </div>
        )}

        {isEditing ? (
          <div className="space-y-2 rounded-lg border border-nexus-blue/30 bg-bg-base p-2">
            <textarea
              ref={textareaRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={4}
              className="nexus-input resize-y"
            />
            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                size="xs"
                disabled={saving || !draft.trim()}
                onClick={() => void handleSubmitEdit()}
              >
                {saving ? 'Sending…' : 'Save & resend'}
              </Button>
              <Button
                variant="ghost"
                size="xs"
                disabled={saving}
                onClick={() => {
                  setDraft(message.displayContent || message.content);
                  setIsEditing(false);
                }}
              >
                Cancel
              </Button>
            </div>
            <p className="text-[10px] text-fg-tertiary">
              Edits truncate later messages and rerun the agent from this point.
            </p>
          </div>
        ) : (
          <div className="relative">
            <p className="whitespace-pre-wrap break-words pr-7 text-sm leading-relaxed text-fg-primary">
              {message.displayContent || message.content}
            </p>
            <button
              type="button"
              title="Edit message"
              onClick={() => setIsEditing(true)}
              className="absolute right-0 top-0 rounded-md p-1 text-fg-tertiary opacity-0 transition-opacity hover:bg-bg-surface hover:text-fg-primary group-hover:opacity-100"
            >
              <Pencil size={12} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function AssistantMessageCard({
  message,
  isStreaming = false,
}: {
  message: Extract<ChatMessage, { role: 'assistant' }>;
  isStreaming?: boolean;
}) {
  const contextLabel = useMemo(() => {
    const sources = message.contextSources;
    if (!sources?.length) return null;
    const fileCount = sources.filter((s) => s.type !== 'rule').length;
    const ruleCount = sources.filter((s) => s.type === 'rule').length;
    const parts: string[] = [];
    if (fileCount > 0) parts.push(`${fileCount} file${fileCount === 1 ? '' : 's'}`);
    if (ruleCount > 0) parts.push(`${ruleCount} rule${ruleCount === 1 ? '' : 's'}`);
    return parts.length > 0 ? parts.join(', ') : null;
  }, [message.contextSources]);

  return (
    <div className="flex gap-3 py-1.5">
      <div className="mt-0.5 flex h-7 w-7 flex-none items-center justify-center rounded-xl bg-bg-elevated ring-1 ring-border-subtle">
        <Bot size={13} className="text-nexus-blue" strokeWidth={1.75} />
      </div>
      <div className="nexus-message-assistant min-w-0 flex-1">
        {contextLabel && message.contextSources && (
          <details className="mb-2 overflow-hidden rounded-lg border border-border-subtle bg-bg-surface/60">
            <summary className="cursor-pointer px-3 py-1.5 text-[11px] text-fg-tertiary hover:text-fg-secondary">
              Context: {contextLabel}
            </summary>
            <ul className="space-y-1 border-t border-border-subtle px-3 py-2 text-[11px] text-fg-secondary">
              {message.contextSources.map((source, i) => (
                <li key={`${source.type}-${i}`} className="truncate font-mono">
                  {source.type === 'rule'
                    ? `rule: ${source.title}`
                    : source.type === 'search'
                      ? `${source.path}:${source.startLine}-${source.endLine}`
                      : source.path}
                </li>
              ))}
            </ul>
          </details>
        )}
        {message.reasoning && <ReasoningBlock reasoning={message.reasoning} />}
        <StreamingMarkdown content={message.displayContent} isStreaming={isStreaming} />
      </div>
    </div>
  );
}

function ReasoningBlock({ reasoning }: { reasoning: string }) {
  return (
    <details className="mb-2 overflow-hidden rounded-lg border border-border-subtle bg-bg-surface/80">
      <summary className="cursor-pointer px-3 py-1.5 text-xs font-medium text-fg-tertiary hover:text-fg-secondary">
        Reasoning
      </summary>
      <div className="whitespace-pre-wrap bg-bg-base px-2 py-2 font-mono text-xs text-fg-tertiary">
        {reasoning}
      </div>
    </details>
  );
}

function StagingSelectionPill({ selection }: { selection: StagingSelection }) {
  const label =
    selection.type === 'Attachment'
      ? selection.fileName
      : selection.type === 'File'
        ? selection.path.split('/').pop()
        : selection.type === 'Folder'
          ? `${selection.path.split('/').pop()}/`
          : `${selection.path.split('/').pop()} L${selection.range[0]}`;

  return (
    <span className="nexus-chip">
      {label}
    </span>
  );
}
