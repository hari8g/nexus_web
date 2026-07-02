/**
 * WorkspaceMemoryService
 *
 * Persists cross-session memory per workspace:
 *   - AI summary of workspace purpose
 *   - Query style patterns (how the user typically queries)
 *   - Frequently touched files
 *   - Historical context for context agents
 *
 * Storage: SQLite tables `workspace_memories` and `query_events`
 *          at userData/nexusdesk-waif.db
 */
import Database from 'better-sqlite3';
import type { WorkspaceMemory } from '@nexus/shared-types';

export class WorkspaceMemoryService {
  private db: Database.Database;

  constructor(dbPath: string) {
    this.db = new Database(dbPath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS workspace_memories (
        workspace_path TEXT PRIMARY KEY,
        summary TEXT NOT NULL DEFAULT '',
        query_styles TEXT NOT NULL DEFAULT '[]',   -- JSON array of string patterns
        frequent_files TEXT NOT NULL DEFAULT '[]', -- JSON array of file paths
        last_updated INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS query_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        workspace_path TEXT NOT NULL,
        query_text TEXT NOT NULL,
        files_accessed TEXT NOT NULL DEFAULT '[]',  -- JSON array
        agent_id TEXT,
        timestamp INTEGER NOT NULL,
        FOREIGN KEY(workspace_path) REFERENCES workspace_memories(workspace_path)
          ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_query_events_workspace
        ON query_events(workspace_path, timestamp DESC);
    `);
  }

  /** Record a user query event for memory learning */
  recordQueryEvent(params: {
    workspacePath: string;
    queryText: string;
    filesAccessed: string[];
    agentId?: string;
  }): void {
    // Ensure row exists
    this.db.prepare(`
      INSERT OR IGNORE INTO workspace_memories (workspace_path, last_updated)
      VALUES (?, ?)
    `).run(params.workspacePath, Date.now());

    this.db.prepare(`
      INSERT INTO query_events (workspace_path, query_text, files_accessed, agent_id, timestamp)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      params.workspacePath,
      params.queryText,
      JSON.stringify(params.filesAccessed),
      params.agentId ?? null,
      Date.now(),
    );

    // Trim events older than 90 days
    const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
    this.db.prepare(`DELETE FROM query_events WHERE workspace_path = ? AND timestamp < ?`)
      .run(params.workspacePath, cutoff);
  }

  /** Compute and update the memory snapshot for a workspace */
  async updateMemory(
    workspacePath: string,
    summaryGenerator: (prompt: string) => Promise<string>,
  ): Promise<WorkspaceMemory> {
    // Fetch last 100 queries for this workspace
    const events = this.db.prepare(`
      SELECT query_text, files_accessed, timestamp
      FROM query_events
      WHERE workspace_path = ?
      ORDER BY timestamp DESC LIMIT 100
    `).all(workspacePath) as { query_text: string; files_accessed: string; timestamp: number }[];

    // Compute frequent files
    const fileFreq: Record<string, number> = {};
    for (const e of events) {
      const files: string[] = JSON.parse(e.files_accessed);
      for (const f of files) fileFreq[f] = (fileFreq[f] ?? 0) + 1;
    }
    const frequentFiles = Object.entries(fileFreq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([f]) => f);

    // Extract query style patterns (simple heuristic — noun phrases from queries)
    const queryStyles = this.extractQueryStyles(events.map(e => e.query_text));

    // Generate AI summary
    const contextBlock = [
      `Workspace: ${workspacePath}`,
      `Recent query count: ${events.length}`,
      `Frequent files: ${frequentFiles.slice(0, 5).join(', ')}`,
      `Sample queries: ${events.slice(0, 5).map(e => e.query_text).join(' | ')}`,
    ].join('\n');

    const summary = await summaryGenerator(
      `You are a workspace analyst. Summarize in 2-3 sentences what this user's primary work involves in this workspace based on their activity:\n${contextBlock}`
    );

    const memory: WorkspaceMemory = {
      workspacePath,
      summary,
      queryStyles,
      frequentFiles,
      lastUpdated: Date.now(),
    };

    this.db.prepare(`
      INSERT OR REPLACE INTO workspace_memories
        (workspace_path, summary, query_styles, frequent_files, last_updated)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      workspacePath,
      memory.summary,
      JSON.stringify(memory.queryStyles),
      JSON.stringify(memory.frequentFiles),
      memory.lastUpdated,
    );

    return memory;
  }

  getMemory(workspacePath: string): WorkspaceMemory | null {
    const row = this.db.prepare(`
      SELECT * FROM workspace_memories WHERE workspace_path = ?
    `).get(workspacePath) as {
      workspace_path: string; summary: string;
      query_styles: string; frequent_files: string; last_updated: number;
    } | undefined;

    if (!row) return null;
    return {
      workspacePath: row.workspace_path,
      summary: row.summary,
      queryStyles: JSON.parse(row.query_styles),
      frequentFiles: JSON.parse(row.frequent_files),
      lastUpdated: row.last_updated,
    };
  }

  private extractQueryStyles(queries: string[]): string[] {
    // Simple frequency-based keyword extraction — no NLP dependency needed
    const stopWords = new Set(['the', 'a', 'an', 'in', 'on', 'at', 'to', 'for',
      'of', 'and', 'or', 'how', 'what', 'where', 'why', 'when', 'is', 'are',
      'can', 'do', 'does', 'show', 'me', 'my', 'this', 'that', 'with']);

    const freq: Record<string, number> = {};
    for (const q of queries) {
      const words = q.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/);
      for (const w of words) {
        if (w.length > 3 && !stopWords.has(w)) {
          freq[w] = (freq[w] ?? 0) + 1;
        }
      }
    }
    return Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([w]) => w);
  }

  close(): void { this.db.close(); }
}
