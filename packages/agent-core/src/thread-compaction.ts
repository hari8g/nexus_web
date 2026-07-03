import type { ChatMessage } from '@nexus/shared-types';
import { estimateChatMessageTokens } from './context-window-trim.js';

const KEEP_RECENT_MESSAGES = 10;
const COMPACTION_THRESHOLD_RATIO = 0.6;

export function earliestCheckpointIndex(messages: ChatMessage[]): number {
  for (let i = 0; i < messages.length; i++) {
    if (messages[i].role === 'checkpoint') return i;
  }
  return messages.length;
}

export type CompactionRange = {
  messages: ChatMessage[];
  endIndex: number;
};

export function selectCompactionRange(messages: ChatMessage[]): CompactionRange | null {
  const checkpointBoundary = earliestCheckpointIndex(messages);
  const tailStart = Math.max(0, messages.length - KEEP_RECENT_MESSAGES);
  const endIndex = Math.min(checkpointBoundary, tailStart);
  if (endIndex < 5) return null;
  const slice = messages.slice(0, endIndex);
  if (!slice.some((m) => m.role === 'user' || m.role === 'assistant')) return null;
  return { messages: slice, endIndex };
}

export function estimateThreadTokens(messages: ChatMessage[]): number {
  let total = 0;
  for (const message of messages) {
    total += estimateChatMessageTokens(message);
  }
  return total;
}

export function shouldCompactThread(messages: ChatMessage[], contextWindow: number): boolean {
  if (contextWindow <= 0) return false;
  const used = estimateThreadTokens(messages);
  return used > Math.floor(contextWindow * COMPACTION_THRESHOLD_RATIO);
}

export function buildCompactionPrompt(messages: ChatMessage[]): string {
  const lines: string[] = [];
  for (const message of messages) {
    if (message.role === 'user') {
      lines.push(`User: ${message.content}`);
    } else if (message.role === 'assistant') {
      lines.push(`Assistant: ${message.displayContent}`);
    } else if (message.role === 'tool') {
      lines.push(`Tool ${message.name}: ${message.content.slice(0, 400)}`);
    }
  }
  return lines.join('\n\n');
}

export function buildCompactedAssistantMessage(
  compactedCount: number,
  summary: string,
): Extract<ChatMessage, { role: 'assistant' }> {
  return {
    role: 'assistant',
    displayContent: `[Compacted ${compactedCount} earlier messages]\n${summary.trim()}`,
    reasoning: '',
    anthropicReasoning: null,
    compacted: true,
  };
}
