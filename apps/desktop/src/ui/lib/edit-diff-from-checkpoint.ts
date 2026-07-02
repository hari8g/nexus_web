import type { ChatMessage } from '@nexus/shared-types';

/** Before-content snapshot from the tool_edit checkpoint that follows a successful edit tool. */
export function findEditCheckpointBefore(
  messages: ChatMessage[],
  toolMessageIdx: number,
  filePath: string,
): string | undefined {
  for (let i = toolMessageIdx + 1; i < messages.length; i += 1) {
    const msg = messages[i];
    if (msg.role === 'checkpoint' && msg.type === 'tool_edit') {
      if (filePath in msg.fileSnapshotsOfPath) {
        return msg.fileSnapshotsOfPath[filePath] ?? '';
      }
      return undefined;
    }
    if (msg.role === 'user' || msg.role === 'assistant') break;
  }
  return undefined;
}
