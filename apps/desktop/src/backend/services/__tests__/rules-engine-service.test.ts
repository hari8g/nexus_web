import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { RulesEngineService } from '../rules-engine-service.js';

describe('RulesEngineService', () => {
  let dbPath: string;

  afterEach(() => {
    if (dbPath) rmSync(path.dirname(dbPath), { recursive: true, force: true });
  });

  it('creates, lists, and injects workspace rules', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'rules-'));
    dbPath = path.join(dir, 'rules.db');
    const service = new RulesEngineService(dbPath);

    const rule = service.createRule({
      workspacePath: '/tmp/ws',
      title: 'Style',
      content: 'Use TypeScript strict mode.',
      scope: 'workspace',
      enabled: true,
    });

    const listed = service.listRules('/tmp/ws');
    expect(listed.some((r) => r.id === rule.id)).toBe(true);

    const block = service.injectIntoPrompt('/tmp/ws');
    expect(block).toContain('<workspace_rules>');
    expect(block).toContain('Use TypeScript strict mode.');

    service.updateRule(rule.id, { enabled: false });
    expect(service.injectIntoPrompt('/tmp/ws')).toBe('');

    service.close();
  });
});
