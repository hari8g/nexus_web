import { ChatThreadStore, type PersistedThreadRecord, type ThreadSummary } from '@nexus/waif';
import type { ChatMode, ChatThread } from '@nexus/shared-types';

export class ThreadPersistenceService {
  private store: ChatThreadStore;
  private saveTimers = new Map<string, NodeJS.Timeout>();

  constructor(dbPath: string) {
    this.store = new ChatThreadStore(dbPath);
  }

  listThreadSummaries(limit = 50): ThreadSummary[] {
    return this.store.listThreads({ limit });
  }

  loadThread(agentId: string): ChatThread | null {
    return this.store.loadThread(agentId);
  }

  loadThreadRecord(agentId: string): PersistedThreadRecord | null {
    return this.store.loadThreadRecord(agentId);
  }

  deleteThread(agentId: string): void {
    this.store.deleteThread(agentId);
  }

  saveThread(record: PersistedThreadRecord): void {
    this.store.saveThread(record);
  }

  scheduleSave(agentId: string, getRecord: () => PersistedThreadRecord | null): void {
    const existing = this.saveTimers.get(agentId);
    if (existing) clearTimeout(existing);

    const timer = setTimeout(() => {
      const record = getRecord();
      if (record) {
        this.store.saveThread(record);
      }
      this.saveTimers.delete(agentId);
    }, 500);

    this.saveTimers.set(agentId, timer);
  }

  flushAgent(agentId: string, getRecord: () => PersistedThreadRecord | null): void {
    const existing = this.saveTimers.get(agentId);
    if (existing) {
      clearTimeout(existing);
      this.saveTimers.delete(agentId);
    }
    const record = getRecord();
    if (record) {
      this.store.saveThread(record);
    }
  }

  buildRecord(
    agentId: string,
    thread: ChatThread,
    workspacePaths: string[],
    chatMode: ChatMode,
  ): PersistedThreadRecord {
    return { thread, agentId, workspacePaths, chatMode };
  }

  close(): void {
    for (const timer of this.saveTimers.values()) {
      clearTimeout(timer);
    }
    this.saveTimers.clear();
    this.store.close();
  }
}
