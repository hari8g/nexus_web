import Database from 'better-sqlite3';
import type { ChatMode, ChatThread } from '@nexus/shared-types';
import {
  deserializeMessage,
  messageSearchText,
  serializeMessage,
} from '@nexus/shared-types';

export type ThreadSummary = {
  id: string;
  agentId: string;
  displayName: string | null;
  workspacePaths: string[];
  chatMode: ChatMode;
  messageCount: number;
  createdAt: number;
  updatedAt: number;
};

export type PersistedThreadRecord = {
  thread: ChatThread;
  agentId: string;
  workspacePaths: string[];
  chatMode: ChatMode;
};

export class ChatThreadStore {
  private db: Database.Database;

  constructor(dbPath: string) {
    this.db = new Database(dbPath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS chat_threads (
        id TEXT PRIMARY KEY,
        agent_id TEXT NOT NULL,
        display_name TEXT,
        workspace_paths TEXT NOT NULL DEFAULT '[]',
        chat_mode TEXT NOT NULL DEFAULT 'agent',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS chat_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        thread_id TEXT NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
        seq INTEGER NOT NULL,
        message_json TEXT NOT NULL,
        search_text TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_chat_messages_thread ON chat_messages(thread_id, seq);

      CREATE VIRTUAL TABLE IF NOT EXISTS chat_messages_fts USING fts5(
        content,
        thread_id UNINDEXED
      );
    `);
  }

  saveThread(record: PersistedThreadRecord): void {
    const { thread, agentId, workspacePaths, chatMode } = record;
    const now = Date.now();

    const tx = this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO chat_threads (id, agent_id, display_name, workspace_paths, chat_mode, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             agent_id = excluded.agent_id,
             display_name = excluded.display_name,
             workspace_paths = excluded.workspace_paths,
             chat_mode = excluded.chat_mode,
             updated_at = excluded.updated_at`,
        )
        .run(
          thread.id,
          agentId,
          thread.displayName,
          JSON.stringify(workspacePaths),
          chatMode,
          thread.createdAt || now,
          thread.updatedAt || now,
        );

      this.db.prepare(`DELETE FROM chat_messages_fts WHERE thread_id = ?`).run(thread.id);
      this.db.prepare(`DELETE FROM chat_messages WHERE thread_id = ?`).run(thread.id);

      const insertMessage = this.db.prepare(
        `INSERT INTO chat_messages (thread_id, seq, message_json, search_text, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      );
      const insertFts = this.db.prepare(
        `INSERT INTO chat_messages_fts (content, thread_id) VALUES (?, ?)`,
      );

      thread.messages.forEach((message, seq) => {
        const searchText = messageSearchText(message);
        insertMessage.run(thread.id, seq, serializeMessage(message), searchText, now);
        if (searchText.trim()) {
          insertFts.run(searchText, thread.id);
        }
      });
    });

    tx();
  }

  loadThread(id: string): ChatThread | null {
    const row = this.db
      .prepare(
        `SELECT id, display_name, created_at, updated_at FROM chat_threads WHERE id = ?`,
      )
      .get(id) as
      | { id: string; display_name: string | null; created_at: number; updated_at: number }
      | undefined;
    if (!row) return null;

    const messages = this.db
      .prepare(
        `SELECT message_json FROM chat_messages WHERE thread_id = ? ORDER BY seq ASC`,
      )
      .all(id) as { message_json: string }[];

    return {
      id: row.id,
      displayName: row.display_name,
      messages: messages.map((m) => deserializeMessage(m.message_json)),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  loadThreadRecord(id: string): PersistedThreadRecord | null {
    const row = this.db
      .prepare(
        `SELECT id, agent_id, display_name, workspace_paths, chat_mode, created_at, updated_at
         FROM chat_threads WHERE id = ?`,
      )
      .get(id) as
      | {
          id: string;
          agent_id: string;
          display_name: string | null;
          workspace_paths: string;
          chat_mode: ChatMode;
          created_at: number;
          updated_at: number;
        }
      | undefined;
    if (!row) return null;

    const thread = this.loadThread(id);
    if (!thread) return null;

    return {
      thread,
      agentId: row.agent_id,
      workspacePaths: JSON.parse(row.workspace_paths) as string[],
      chatMode: row.chat_mode,
    };
  }

  listThreads(opts: { limit?: number } = {}): ThreadSummary[] {
    const limit = opts.limit ?? 50;
    const rows = this.db
      .prepare(
        `SELECT t.id, t.agent_id, t.display_name, t.workspace_paths, t.chat_mode,
                t.created_at, t.updated_at,
                (SELECT COUNT(*) FROM chat_messages m WHERE m.thread_id = t.id) AS message_count
         FROM chat_threads t
         ORDER BY t.updated_at DESC
         LIMIT ?`,
      )
      .all(limit) as {
        id: string;
        agent_id: string;
        display_name: string | null;
        workspace_paths: string;
        chat_mode: ChatMode;
        created_at: number;
        updated_at: number;
        message_count: number;
      }[];

    return rows.map((row) => ({
      id: row.id,
      agentId: row.agent_id,
      displayName: row.display_name,
      workspacePaths: JSON.parse(row.workspace_paths) as string[],
      chatMode: row.chat_mode,
      messageCount: row.message_count,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  deleteThread(id: string): void {
    this.db.prepare(`DELETE FROM chat_threads WHERE id = ?`).run(id);
  }

  searchMessages(query: string, limit = 20): { threadId: string; snippet: string }[] {
    const rows = this.db
      .prepare(
        `SELECT thread_id, snippet(chat_messages_fts, 0, '…', '…', '…', 32) AS snippet
         FROM chat_messages_fts
         WHERE chat_messages_fts MATCH ?
         LIMIT ?`,
      )
      .all(query, limit) as { thread_id: string; snippet: string }[];

    return rows.map((row) => ({ threadId: row.thread_id, snippet: row.snippet }));
  }

  close(): void {
    this.db.close();
  }
}
