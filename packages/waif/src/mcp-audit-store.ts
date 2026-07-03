import Database from 'better-sqlite3';

export type McpAuditOutcome = 'success' | 'error' | 'rejected';

export type McpAuditEntry = {
  id: number;
  serverId: string;
  serverName: string;
  toolName: string;
  argsHash: string;
  argsPreview: string | null;
  agentId: string | null;
  durationMs: number | null;
  outcome: McpAuditOutcome;
  createdAt: number;
};

export type McpAuditInsert = Omit<McpAuditEntry, 'id'>;

export class McpAuditStore {
  private db: Database.Database;

  constructor(dbPath: string) {
    this.db = new Database(dbPath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS mcp_audit (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        server_id TEXT NOT NULL,
        server_name TEXT NOT NULL,
        tool_name TEXT NOT NULL,
        args_hash TEXT NOT NULL,
        args_preview TEXT,
        agent_id TEXT,
        duration_ms INTEGER,
        outcome TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_mcp_audit_created ON mcp_audit(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_mcp_audit_server ON mcp_audit(server_id, created_at DESC);
    `);
  }

  insert(entry: Omit<McpAuditInsert, 'createdAt'> & { createdAt?: number }): void {
    this.db
      .prepare(
        `INSERT INTO mcp_audit (
          server_id, server_name, tool_name, args_hash, args_preview,
          agent_id, duration_ms, outcome, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        entry.serverId,
        entry.serverName,
        entry.toolName,
        entry.argsHash,
        entry.argsPreview,
        entry.agentId,
        entry.durationMs,
        entry.outcome,
        entry.createdAt ?? Date.now(),
      );
  }

  listRecent(limit = 100): McpAuditEntry[] {
    const rows = this.db
      .prepare(`SELECT * FROM mcp_audit ORDER BY created_at DESC LIMIT ?`)
      .all(limit) as AuditRow[];
    return rows.map(rowToEntry);
  }

  listForServer(serverId: string, limit = 50): McpAuditEntry[] {
    const rows = this.db
      .prepare(`SELECT * FROM mcp_audit WHERE server_id = ? ORDER BY created_at DESC LIMIT ?`)
      .all(serverId, limit) as AuditRow[];
    return rows.map(rowToEntry);
  }

  close(): void {
    this.db.close();
  }
}

type AuditRow = {
  id: number;
  server_id: string;
  server_name: string;
  tool_name: string;
  args_hash: string;
  args_preview: string | null;
  agent_id: string | null;
  duration_ms: number | null;
  outcome: string;
  created_at: number;
};

function rowToEntry(row: AuditRow): McpAuditEntry {
  return {
    id: row.id,
    serverId: row.server_id,
    serverName: row.server_name,
    toolName: row.tool_name,
    argsHash: row.args_hash,
    argsPreview: row.args_preview,
    agentId: row.agent_id,
    durationMs: row.duration_ms,
    outcome: row.outcome as McpAuditOutcome,
    createdAt: row.created_at,
  };
}
