import type { ChatMessage } from './chat-types.js';

export function serializeMessage(message: ChatMessage): string {
  return JSON.stringify(message);
}

export function deserializeMessage(json: string): ChatMessage {
  return JSON.parse(json) as ChatMessage;
}

/** Plain-text snippet for FTS indexing. */
export function messageSearchText(message: ChatMessage): string {
  if (message.role === 'user') {
    return message.displayContent || message.content;
  }
  if (message.role === 'assistant') {
    return message.displayContent;
  }
  if (message.role === 'tool') {
    return `${message.name} ${message.content}`;
  }
  if (message.role === 'plan') {
    return message.items.map((i) => i.text).join(' ');
  }
  if (message.role === 'checkpoint') {
    return Object.keys(message.fileSnapshotsOfPath).join(' ');
  }
  if (message.role === 'mode_escalation_request') {
    return `mode escalation ${message.toolName}`;
  }
  return '';
}
