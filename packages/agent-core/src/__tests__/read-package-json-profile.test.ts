import { describe, expect, it } from 'vitest';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readPackageJsonProfile } from '../preview-bootstrap.js';

describe('readPackageJsonProfile', () => {
  it('builds a profile from package.json dev script', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'nexus-bootstrap-'));
    await writeFile(
      path.join(dir, 'package.json'),
      JSON.stringify({
        name: 'demo',
        scripts: { dev: 'vite', start: 'node server.js' },
        devDependencies: { vite: '^6.0.0' },
      }),
    );

    const profile = await readPackageJsonProfile(dir);
    expect(profile?.buildCommands[0]?.command).toBe('npm run dev');
    expect(profile?.frameworks.some((f) => f.name === 'vite')).toBe(true);
  });

  it('returns null when no start scripts exist', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'nexus-bootstrap-'));
    await writeFile(
      path.join(dir, 'package.json'),
      JSON.stringify({ name: 'demo', scripts: { test: 'vitest' } }),
    );

    expect(await readPackageJsonProfile(dir)).toBeNull();
  });
});
