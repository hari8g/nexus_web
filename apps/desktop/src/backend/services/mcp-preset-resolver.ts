import fs from 'fs/promises';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import type { MCPServerConfig } from '@nexus/shared-types';
import { slugifyMcpName } from './mcp-tool-utils.js';
import { resolveBuiltinMcpServerLaunch } from './mcp-builtin-paths.js';

export type McpPresetDefinition = {
  id: string;
  name: string;
  description: string;
  command: string;
  args: string[];
  env?: Record<string, string>;
  envVarsNeeded?: string[];
  builtin?: boolean;
  npxPackage?: string;
};

export const MCP_PRESET_DEFINITIONS: McpPresetDefinition[] = [
  {
    id: 'server-filesystem',
    name: 'Filesystem+',
    description: 'Read and write files via @modelcontextprotocol/server-filesystem.',
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-filesystem'],
    npxPackage: '@modelcontextprotocol/server-filesystem',
    envVarsNeeded: ['workspace roots (one or more absolute paths)'],
  },
  {
    id: 'mcp-server-git',
    name: 'Git',
    description: 'Git operations via @modelcontextprotocol/server-git.',
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-git'],
    npxPackage: '@modelcontextprotocol/server-git',
    envVarsNeeded: ['repository path'],
  },
  {
    id: 'nexus-os',
    name: 'OS Control',
    description: 'Clipboard, notifications, open paths/URLs, and system info (built-in).',
    command: 'node',
    args: [],
    builtin: true,
  },
  {
    id: 'nexus-shell',
    name: 'Shell',
    description: 'Run shell commands (built-in standalone wrapper).',
    command: 'node',
    args: [],
    builtin: true,
  },
  {
    id: 'playwright-mcp',
    name: 'Browser',
    description: 'Browser automation via @playwright/mcp.',
    command: 'npx',
    args: ['-y', '@playwright/mcp'],
    npxPackage: '@playwright/mcp',
  },
];

export async function installNpxPackageOffline(
  packageName: string,
  userDataPath: string,
): Promise<{ command: string; args: string[] }> {
  const safeName = slugifyMcpName(packageName);
  const prefix = path.join(userDataPath, 'mcp-servers', safeName);
  await fs.mkdir(prefix, { recursive: true });
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);
  await execFileAsync('npm', ['install', '--prefix', prefix, packageName, '--no-fund', '--no-audit'], {
    windowsHide: true,
    env: process.env,
  });

  const pkgDir = path.join(prefix, 'node_modules', packageName);
  const pkgJson = JSON.parse(
    await fs.readFile(path.join(pkgDir, 'package.json'), 'utf-8'),
  ) as { bin?: string | Record<string, string> };
  if (typeof pkgJson.bin === 'string') {
    return { command: 'node', args: [path.join(pkgDir, pkgJson.bin)] };
  }
  if (pkgJson.bin && typeof pkgJson.bin === 'object') {
    const rel = Object.values(pkgJson.bin)[0];
    if (rel) {
      return { command: 'node', args: [path.join(pkgDir, rel)] };
    }
  }
  return { command: 'node', args: [path.join(pkgDir, 'dist', 'index.js')] };
}

export async function resolveMcpPresetConfig(
  presetId: string,
  opts: {
    offlineResolution: boolean;
    userDataPath: string;
    filesystemRoots?: string[];
  },
): Promise<MCPServerConfig> {
  const preset = MCP_PRESET_DEFINITIONS.find((p) => p.id === presetId);
  if (!preset) {
    throw new Error(`Unknown MCP preset: ${presetId}`);
  }

  let command = preset.command;
  let args = [...preset.args];
  let env: Record<string, string> = { ...(preset.env ?? {}) };

  if (preset.builtin) {
    const launch = resolveBuiltinMcpServerLaunch(presetId as 'nexus-os' | 'nexus-shell');
    command = launch.command;
    args = launch.args;
    env = { ...env, ...launch.env };
  } else if (opts.offlineResolution && preset.command === 'npx') {
    if (!preset.npxPackage) {
      throw new Error(`Preset "${preset.name}" does not support offline resolution.`);
    }
    const installed = await installNpxPackageOffline(preset.npxPackage, opts.userDataPath);
    command = installed.command;
    args = [...installed.args, ...(presetId === 'server-filesystem' ? opts.filesystemRoots ?? ['.'] : [])];
    if (presetId === 'mcp-server-git') {
      args.push(opts.filesystemRoots?.[0] ?? '.');
    }
  } else if (presetId === 'server-filesystem') {
    args = [...args, ...(opts.filesystemRoots?.length ? opts.filesystemRoots : ['.'])];
  } else if (presetId === 'mcp-server-git') {
    args = [...args, opts.filesystemRoots?.[0] ?? '.'];
  }

  return {
    id: uuidv4(),
    name: preset.name,
    command,
    args,
    env,
    enabled: true,
    trustLevel: 'always_ask',
    presetId: preset.id,
    configSource: 'settings',
  };
}
