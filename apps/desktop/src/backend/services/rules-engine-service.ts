import Database from 'better-sqlite3';
import { randomUUID } from 'crypto';
import { readFile, watch } from 'fs/promises';
import type { WorkspaceRule } from '@nexus/shared-types';

export class RulesEngineService {
  private db: Database.Database;
  private fileWatchers = new Map<string, AsyncIterable<unknown>>();

  constructor(dbPath: string) {
    this.db = new Database(dbPath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS workspace_rules (
        id TEXT PRIMARY KEY,
        workspace_path TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        scope TEXT NOT NULL DEFAULT 'workspace',
        enabled INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_rules_workspace
        ON workspace_rules(workspace_path, enabled);
    `);
  }

  listRules(workspacePath?: string): WorkspaceRule[] {
    const rows = workspacePath
      ? this.db.prepare(
          `SELECT * FROM workspace_rules WHERE workspace_path = ? OR scope = 'global' ORDER BY created_at`
        ).all(workspacePath) as RuleRow[]
      : this.db.prepare(
          `SELECT * FROM workspace_rules ORDER BY created_at`
        ).all() as RuleRow[];

    return rows.map(rowToRule);
  }

  createRule(rule: Omit<WorkspaceRule, 'id' | 'createdAt'>): WorkspaceRule {
    const newRule: WorkspaceRule = {
      ...rule,
      id: randomUUID(),
      createdAt: Date.now(),
    };
    this.db.prepare(`
      INSERT INTO workspace_rules (id, workspace_path, title, content, scope, enabled, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(newRule.id, newRule.workspacePath, newRule.title,
           newRule.content, newRule.scope, newRule.enabled ? 1 : 0, newRule.createdAt);
    return newRule;
  }

  updateRule(id: string, partial: Partial<WorkspaceRule>): void {
    const existing = this.db.prepare(`SELECT * FROM workspace_rules WHERE id = ?`).get(id);
    if (!existing) throw new Error(`Rule ${id} not found`);

    const fields = Object.entries(partial)
      .filter(([k]) => k !== 'id' && k !== 'createdAt')
      .map(([k]) => `${camelToSnake(k)} = ?`);
    const values = Object.entries(partial)
      .filter(([k]) => k !== 'id' && k !== 'createdAt')
      .map(([, v]) => (typeof v === 'boolean' ? (v ? 1 : 0) : v));

    if (fields.length === 0) return;
    this.db.prepare(`UPDATE workspace_rules SET ${fields.join(', ')} WHERE id = ?`)
      .run(...values, id);
  }

  deleteRule(id: string): void {
    this.db.prepare(`DELETE FROM workspace_rules WHERE id = ?`).run(id);
  }

  injectIntoPrompt(workspacePath: string): string {
    const rules = this.listRules(workspacePath).filter(r => r.enabled);
    if (rules.length === 0) return '';
    const sections = rules.map(r => `### ${r.title}\n${r.content}`);
    return `<workspace_rules>\n${sections.join('\n\n')}\n</workspace_rules>`;
  }

  async watchNexusRulesFile(workspacePath: string): Promise<void> {
    const rulesPath = `${workspacePath}/.nexusrules`;
    try {
      const content = await readFile(rulesPath, 'utf-8');
      this.upsertFileRule(workspacePath, content);
    } catch {
      // File doesn't exist yet
    }

    try {
      const watcher = watch(rulesPath);
      this.fileWatchers.set(workspacePath, watcher);
      void (async () => {
        for await (const _ of watcher) {
          try {
            const content = await readFile(rulesPath, 'utf-8');
            this.upsertFileRule(workspacePath, content);
          } catch { /* file deleted */ }
        }
      })();
    } catch { /* cannot watch */ }
  }

  private upsertFileRule(workspacePath: string, content: string): void {
    const existing = this.db.prepare(
      `SELECT id FROM workspace_rules WHERE workspace_path = ? AND title = '.nexusrules'`
    ).get(workspacePath) as { id: string } | undefined;

    if (existing) {
      this.updateRule(existing.id, { content });
    } else {
      this.createRule({
        workspacePath,
        title: '.nexusrules',
        content,
        scope: 'workspace',
        enabled: true,
      });
    }
  }

  close(): void {
    for (const w of this.fileWatchers.values()) {
      void (w as AsyncGenerator<unknown, void, unknown>).return(undefined);
    }
    this.db.close();
  }
}

type RuleRow = {
  id: string; workspace_path: string; title: string; content: string;
  scope: string; enabled: number; created_at: number;
};

function rowToRule(r: RuleRow): WorkspaceRule {
  return {
    id: r.id, workspacePath: r.workspace_path, title: r.title,
    content: r.content, scope: r.scope as WorkspaceRule['scope'],
    enabled: r.enabled === 1, createdAt: r.created_at,
  };
}

function camelToSnake(s: string): string {
  return s.replace(/[A-Z]/g, c => `_${c.toLowerCase()}`);
}
