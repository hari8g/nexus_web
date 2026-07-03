import type { ChatMessage } from '@nexus/shared-types';

/** Latest on-disk-before snapshot for a file from the checkpoint stack. */
export function findLatestCheckpointSnapshot(
  messages: ChatMessage[],
  filePath: string,
): string | undefined {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (msg.role === 'checkpoint' && filePath in msg.fileSnapshotsOfPath) {
      return msg.fileSnapshotsOfPath[filePath] ?? '';
    }
  }
  return undefined;
}

export type FileChangeKind = 'added' | 'modified' | 'deleted';

export function inferFileChangeKind(before: string | undefined, after: string | null): FileChangeKind {
  const hadBefore = before !== undefined && before.length > 0;
  const hasAfter = after !== null && after.length > 0;
  if (!hadBefore && hasAfter) return 'added';
  if (hadBefore && !hasAfter) return 'deleted';
  return 'modified';
}
