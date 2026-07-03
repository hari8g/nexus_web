import type { MCPServerConfig } from '@nexus/shared-types';
import {
  isBuiltinMcpPresetId,
  resolveBuiltinMcpServerLaunch,
} from './mcp-builtin-paths.js';

function launchMatchesConfig(
  server: MCPServerConfig,
  launch: { command: string; args: string[]; env: Record<string, string> },
): boolean {
  return (
    server.command === launch.command &&
    JSON.stringify(server.args) === JSON.stringify(launch.args) &&
    JSON.stringify(server.env ?? {}) === JSON.stringify(launch.env)
  );
}

/** Re-resolve built-in preset launch config so stale paths/commands are repaired. */
export function normalizeBuiltinMcpServer(server: MCPServerConfig): MCPServerConfig {
  if (!isBuiltinMcpPresetId(server.presetId)) {
    return server;
  }

  const launch = resolveBuiltinMcpServerLaunch(server.presetId);
  if (launchMatchesConfig(server, launch)) {
    return server;
  }

  return {
    ...server,
    command: launch.command,
    args: launch.args,
    env: launch.env,
  };
}

export function repairBuiltinMcpServers(servers: MCPServerConfig[]): {
  servers: MCPServerConfig[];
  changed: boolean;
} {
  let changed = false;
  const repaired = servers.map((server) => {
    const next = normalizeBuiltinMcpServer(server);
    if (next !== server) changed = true;
    return next;
  });
  return { servers: repaired, changed };
}
