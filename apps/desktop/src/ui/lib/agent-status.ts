import type { AgentInstanceState } from '@nexus/shared-types';
import { resolvePendingApproval } from './pending-approval-utils';

export type AgentStatus = 'working' | 'done' | 'waiting' | 'error' | 'idle';

export function isAgentRunning(entry: AgentInstanceState): boolean {
  if (resolvePendingApproval(entry)) return true;
  if (entry.streamState.type !== 'idle') return true;
  if (entry.idleStatus !== null) return true;
  if (entry.pendingApproval !== null) return true;
  return false;
}

export function getAgentStatus(entry: AgentInstanceState): AgentStatus {
  if (entry.pendingApproval || entry.streamState.type === 'awaiting_user') {
    return 'waiting';
  }
  if (entry.streamState.type === 'planning' || entry.streamState.type === 'llm' || entry.streamState.type === 'tool') {
    return 'working';
  }
  if (entry.idleStatus !== null) {
    const idleTitle = entry.idleStatus.title.toLowerCase();
    if (idleTitle.includes('error') || idleTitle.includes('fail')) {
      return 'error';
    }
    return 'working';
  }
  if (entry.delivery?.status === 'verified') {
    return 'done';
  }
  if (entry.streamState.type === 'idle' && entry.thread.messages.length > 0) {
    return 'done';
  }
  return 'idle';
}

export const AGENT_STATUS_DOT: Record<AgentStatus, string> = {
  working: 'bg-nexus-blue shadow-[0_0_6px_rgba(74,144,226,0.6)]',
  done: 'bg-nexus-green',
  waiting: 'bg-nexus-amber',
  error: 'bg-nexus-red',
  idle: 'bg-fg-tertiary/25',
};

export const AGENT_STATUS_BORDER: Record<AgentStatus, string> = {
  working: 'border-l-nexus-blue',
  done: 'border-l-nexus-green',
  waiting: 'border-l-nexus-amber',
  error: 'border-l-nexus-red',
  idle: 'border-l-transparent',
};

export const AGENT_STATUS_LABEL: Record<Exclude<AgentStatus, 'idle'>, string> = {
  working: 'Working',
  done: 'Done',
  waiting: 'Waiting for your response',
  error: 'Error',
};
