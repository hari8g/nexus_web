import { existsSync } from 'node:fs';
import path from 'node:path';
import { app } from 'electron';

export type BuiltinMcpPresetId = 'nexus-os' | 'nexus-shell';

const BUILTIN_PACKAGE_DIRS: Record<BuiltinMcpPresetId, string> = {
  'nexus-os': 'mcp-os',
  'nexus-shell': 'mcp-shell',
};

export function isBuiltinMcpPresetId(presetId: string | undefined): presetId is BuiltinMcpPresetId {
  return presetId === 'nexus-os' || presetId === 'nexus-shell';
}

/** Resolve the on-disk entry script for a built-in MCP server package. */
export function resolveBuiltinMcpScriptPath(presetId: BuiltinMcpPresetId): string {
  const packageDir = BUILTIN_PACKAGE_DIRS[presetId];
  const relScript = path.join('dist', 'index.js');
  const candidates: string[] = [];

  if (app.isPackaged) {
    candidates.push(path.join(process.resourcesPath, packageDir, 'index.js'));
  }

  const appPath = app.getAppPath();
  candidates.push(
    path.resolve(appPath, '../../packages', packageDir, relScript),
    path.resolve(appPath, '../../../packages', packageDir, relScript),
    path.resolve(appPath, 'packages', packageDir, relScript),
    path.resolve(process.cwd(), 'packages', packageDir, relScript),
    path.resolve(process.cwd(), '../../packages', packageDir, relScript),
  );

  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) {
    throw new Error(
      `Built-in MCP server "${presetId}" was not found. Run: pnpm --filter nexusdesk build:deps`,
    );
  }
  return found;
}

export function resolveBuiltinMcpServerLaunch(
  presetId: BuiltinMcpPresetId,
): { command: string; args: string[]; env: Record<string, string> } {
  const scriptPath = resolveBuiltinMcpScriptPath(presetId);

  return {
    command: process.execPath,
    args: [scriptPath],
    env: { ELECTRON_RUN_AS_NODE: '1' },
  };
}
