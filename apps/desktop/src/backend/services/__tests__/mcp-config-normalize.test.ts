import { describe, expect, it, vi } from 'vitest';
import type { MCPServerConfig } from '@nexus/shared-types';
import { normalizeBuiltinMcpServer, repairBuiltinMcpServers } from '../mcp-config-normalize.js';

vi.mock('electron', () => ({
  app: {
    isPackaged: false,
    getAppPath: () => '/Users/dev/nexus_web/apps/desktop',
  },
}));

vi.mock('../mcp-builtin-paths.js', () => ({
  isBuiltinMcpPresetId: (id: string | undefined) => id === 'nexus-os' || id === 'nexus-shell',
  resolveBuiltinMcpServerLaunch: (presetId: string) => ({
    command: '/mock/Electron',
    args: [`/Users/dev/nexus_web/packages/${presetId === 'nexus-os' ? 'mcp-os' : 'mcp-shell'}/dist/index.js`],
    env: { ELECTRON_RUN_AS_NODE: '1' },
  }),
}));

describe('normalizeBuiltinMcpServer', () => {
  it('repairs stale built-in script paths', () => {
    const stale: MCPServerConfig = {
      id: '1',
      name: 'OS Control',
      command: '/old/Electron',
      args: ['/wrong/apps/desktop/packages/mcp-os/dist/index.js'],
      env: { ELECTRON_RUN_AS_NODE: '1' },
      enabled: true,
      trustLevel: 'always_ask',
      presetId: 'nexus-os',
      configSource: 'settings',
    };

    const next = normalizeBuiltinMcpServer(stale);
    expect(next.command).toBe('/mock/Electron');
    expect(next.args[0]).toContain('/packages/mcp-os/dist/index.js');
    expect(next.args[0]).not.toContain('/apps/desktop/packages/');
  });

  it('returns unchanged config for non-built-in servers', () => {
    const server: MCPServerConfig = {
      id: '2',
      name: 'Browser',
      command: 'npx',
      args: ['-y', '@playwright/mcp'],
      env: {},
      enabled: true,
      trustLevel: 'always_ask',
      presetId: 'playwright-mcp',
      configSource: 'settings',
    };
    expect(normalizeBuiltinMcpServer(server)).toBe(server);
  });
});

describe('repairBuiltinMcpServers', () => {
  it('reports when any server was repaired', () => {
    const { changed } = repairBuiltinMcpServers([
      {
        id: '1',
        name: 'OS Control',
        command: 'node',
        args: [],
        env: {},
        enabled: true,
        trustLevel: 'always_ask',
        presetId: 'nexus-os',
        configSource: 'settings',
      },
    ]);
    expect(changed).toBe(true);
  });
});
