import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import chokidar, { type FSWatcher } from 'chokidar';
import { v4 as uuidv4 } from 'uuid';
import type { MCPServerConfig, McpTrustLevel } from '@nexus/shared-types';
import { slugifyMcpName } from './mcp-tool-utils.js';

export type McpJsonFile = {
  mcpServers?: Record<
    string,
    {
      command: string;
      args?: string[];
      env?: Record<string, string>;
      enabled?: boolean;
      trustLevel?: McpTrustLevel;
    }
  >;
};

export function globalMcpConfigPath(): string {
  return path.join(os.homedir(), '.nexusdesk', 'mcp.json');
}

export function workspaceMcpConfigPath(workspaceRoot: string): string {
  return path.join(workspaceRoot, '.nexusdesk', 'mcp.json');
}

export function parseMcpJsonContent(
  content: string,
  opts: {
    configSource: 'global' | 'workspace';
    workspacePath?: string;
  },
): MCPServerConfig[] {
  let parsed: McpJsonFile;
  try {
    parsed = JSON.parse(content) as McpJsonFile;
  } catch (err) {
    throw new Error(`Invalid MCP JSON: ${err instanceof Error ? err.message : String(err)}`);
  }

  const servers = parsed.mcpServers ?? {};
  return Object.entries(servers).map(([name, entry]) => {
    const slug = slugifyMcpName(name);
    const idPrefix = opts.configSource === 'global' ? 'global' : `ws:${slugifyMcpName(opts.workspacePath ?? '')}`;
    return {
      id: `${idPrefix}:${slug}`,
      name,
      command: entry.command,
      args: entry.args ?? [],
      env: entry.env ?? {},
      enabled: entry.enabled ?? true,
      trustLevel: entry.trustLevel ?? 'always_ask',
      configSource: opts.configSource,
      workspacePath: opts.workspacePath,
    };
  });
}

export function mergeEffectiveMcpServers(
  settingsServers: MCPServerConfig[],
  globalServers: MCPServerConfig[],
  workspaceServersByRoot: Map<string, MCPServerConfig[]>,
  mountedWorkspaceRoots: string[],
): MCPServerConfig[] {
  const byKey = new Map<string, MCPServerConfig>();

  const keyOf = (server: MCPServerConfig): string =>
    server.configSource === 'workspace' && server.workspacePath
      ? `workspace:${server.workspacePath}:${slugifyMcpName(server.name)}`
      : `name:${slugifyMcpName(server.name)}`;

  for (const server of settingsServers) {
    byKey.set(keyOf({ ...server, configSource: server.configSource ?? 'settings' }), {
      ...server,
      configSource: server.configSource ?? 'settings',
    });
  }

  for (const server of globalServers) {
    byKey.set(keyOf(server), server);
  }

  for (const root of mountedWorkspaceRoots) {
    const workspaceServers = workspaceServersByRoot.get(root) ?? [];
    for (const server of workspaceServers) {
      byKey.set(keyOf(server), server);
    }
  }

  return [...byKey.values()];
}

export function mapImportedMcpServers(entries: MCPServerConfig[]): MCPServerConfig[] {
  return entries.map((entry) => ({
    ...entry,
    id: uuidv4(),
    enabled: false,
    trustLevel: entry.trustLevel ?? 'always_ask',
    configSource: 'settings' as const,
    workspacePath: undefined,
  }));
}

export class McpConfigLoaderService {
  private globalServers: MCPServerConfig[] = [];
  private workspaceServers = new Map<string, MCPServerConfig[]>();
  private globalWatcher: FSWatcher | null = null;
  private workspaceWatchers = new Map<string, FSWatcher>();
  private readonly onConfigsChanged: () => void;

  constructor(opts: { onConfigsChanged: () => void }) {
    this.onConfigsChanged = opts.onConfigsChanged;
  }

  async start(): Promise<void> {
    await this.reloadGlobal();
    const globalPath = globalMcpConfigPath();
    this.globalWatcher = chokidar.watch(globalPath, {
      ignoreInitial: true,
      awaitWriteFinish: { stabilityThreshold: 300, pollInterval: 100 },
    });
    this.globalWatcher.on('all', () => {
      void this.reloadGlobal().then(() => this.onConfigsChanged());
    });
  }

  async watchWorkspace(workspaceRoot: string): Promise<void> {
    const normalized = path.resolve(workspaceRoot);
    if (this.workspaceWatchers.has(normalized)) return;

    await this.reloadWorkspace(normalized);
    const configPath = workspaceMcpConfigPath(normalized);
    const watcher = chokidar.watch(configPath, {
      ignoreInitial: true,
      awaitWriteFinish: { stabilityThreshold: 300, pollInterval: 100 },
    });
    watcher.on('all', () => {
      void this.reloadWorkspace(normalized).then(() => this.onConfigsChanged());
    });
    this.workspaceWatchers.set(normalized, watcher);
  }

  unwatchWorkspace(workspaceRoot: string): void {
    const normalized = path.resolve(workspaceRoot);
    const watcher = this.workspaceWatchers.get(normalized);
    if (watcher) {
      void watcher.close();
      this.workspaceWatchers.delete(normalized);
    }
    this.workspaceServers.delete(normalized);
    this.onConfigsChanged();
  }

  getGlobalServers(): MCPServerConfig[] {
    return this.globalServers;
  }

  getWorkspaceServersMap(): Map<string, MCPServerConfig[]> {
    return this.workspaceServers;
  }

  getEffectiveServers(
    settingsServers: MCPServerConfig[],
    mountedWorkspaceRoots: string[],
  ): MCPServerConfig[] {
    return mergeEffectiveMcpServers(
      settingsServers,
      this.globalServers,
      this.workspaceServers,
      mountedWorkspaceRoots.map((r) => path.resolve(r)),
    );
  }

  async stop(): Promise<void> {
    if (this.globalWatcher) {
      await this.globalWatcher.close();
      this.globalWatcher = null;
    }
    for (const [root, watcher] of this.workspaceWatchers) {
      void watcher.close();
      this.workspaceWatchers.delete(root);
    }
    this.workspaceServers.clear();
  }

  private async reloadGlobal(): Promise<void> {
    const globalPath = globalMcpConfigPath();
    try {
      const content = await fs.readFile(globalPath, 'utf-8');
      this.globalServers = parseMcpJsonContent(content, { configSource: 'global' });
    } catch {
      this.globalServers = [];
    }
  }

  private async reloadWorkspace(workspaceRoot: string): Promise<void> {
    const configPath = workspaceMcpConfigPath(workspaceRoot);
    try {
      const content = await fs.readFile(configPath, 'utf-8');
      this.workspaceServers.set(
        workspaceRoot,
        parseMcpJsonContent(content, {
          configSource: 'workspace',
          workspacePath: workspaceRoot,
        }),
      );
    } catch {
      this.workspaceServers.set(workspaceRoot, []);
    }
  }
}
