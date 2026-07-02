import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { WorkspaceMemoryService } from '../workspace-memory-service.js';

describe('WorkspaceMemoryService', () => {
  let dbPath: string;

  afterEach(() => {
    if (dbPath) rmSync(path.dirname(dbPath), { recursive: true, force: true });
  });

  it('records query events and extracts query styles', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'waif-mem-'));
    dbPath = path.join(dir, 'mem.db');
    const service = new WorkspaceMemoryService(dbPath);

    service.recordQueryEvent({
      workspacePath: '/tmp/project',
      queryText: 'refactor authentication middleware',
      filesAccessed: ['/tmp/project/src/auth.ts'],
    });
    service.recordQueryEvent({
      workspacePath: '/tmp/project',
      queryText: 'update authentication tests',
      filesAccessed: ['/tmp/project/src/auth.test.ts'],
    });

    const memory = service.getMemory('/tmp/project');
    expect(memory?.summary).toBe('');
    expect(memory?.frequentFiles).toEqual([]);

    service.close();
  });

  it('updates memory with summary generator', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'waif-mem-'));
    dbPath = path.join(dir, 'mem.db');
    const service = new WorkspaceMemoryService(dbPath);

    service.recordQueryEvent({
      workspacePath: '/tmp/project',
      queryText: 'explain database schema',
      filesAccessed: ['/tmp/project/db/schema.sql'],
    });

    const memory = await service.updateMemory('/tmp/project', async () => 'Works on database schema');

    expect(memory.summary).toBe('Works on database schema');
    expect(memory.workspacePath).toBe('/tmp/project');
    expect(memory.frequentFiles).toContain('/tmp/project/db/schema.sql');
    expect(memory.queryStyles.length).toBeGreaterThan(0);

    service.close();
  });
});
