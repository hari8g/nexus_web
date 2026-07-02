import fs from 'node:fs/promises';
import path from 'node:path';
import type { CommandEntry, WorkspaceProfile } from '@nexus/shared-types';

const PORT_IN_COMMAND = /(?:^|[\s:/=])(\d{4,5})(?:[\s/]|$)/;
const LOCALHOST_PORT = /localhost:(\d{2,5})/i;

const START_SCRIPT_PRIORITY = ['dev', 'start', 'serve', 'preview'] as const;

/** Best-guess preview URL when terminal output has not reported a port yet. */
export function inferDefaultPreviewUrl(profile: WorkspaceProfile | null): string {
  const startCmd =
    profile?.buildCommands.find((c) => c.purpose === 'start')?.command ?? '';

  const explicitPort =
    startCmd.match(LOCALHOST_PORT)?.[1] ?? startCmd.match(PORT_IN_COMMAND)?.[1];
  if (explicitPort) {
    return `http://localhost:${explicitPort}`;
  }

  const frameworks = profile?.frameworks.map((f) => f.name.toLowerCase()) ?? [];
  if (frameworks.some((f) => f.includes('vite'))) {
    return 'http://localhost:5173';
  }
  if (frameworks.some((f) => f.includes('next'))) {
    return 'http://localhost:3000';
  }

  return 'http://localhost:3000';
}

export function suggestedInstallCommand(profile: WorkspaceProfile | null): string | undefined {
  if (!profile?.packageManagers.length && !profile?.buildCommands.length) {
    return undefined;
  }
  const pm = profile?.packageManagers[0] ?? 'npm';
  return `${pm} install`;
}

export function suggestedStartCommand(profile: WorkspaceProfile | null): string | undefined {
  return profile?.buildCommands.find((c) => c.purpose === 'start')?.command;
}

export function canBootstrapPreview(profile: WorkspaceProfile | null): boolean {
  return Boolean(suggestedStartCommand(profile));
}

export async function detectPackageManager(workspaceRoot: string): Promise<string> {
  const checks: Array<[string, string]> = [
    ['pnpm-lock.yaml', 'pnpm'],
    ['yarn.lock', 'yarn'],
    ['package-lock.json', 'npm'],
  ];
  for (const [file, pm] of checks) {
    try {
      await fs.access(path.join(workspaceRoot, file));
      return pm;
    } catch {
      // try next lockfile
    }
  }
  return 'npm';
}

export async function workspaceNeedsInstall(workspaceRoot: string): Promise<boolean> {
  try {
    await fs.access(path.join(workspaceRoot, 'node_modules'));
    return false;
  } catch {
    return true;
  }
}

function inferFrameworksFromPackage(pkg: Record<string, unknown>): WorkspaceProfile['frameworks'] {
  const deps = {
    ...(typeof pkg.dependencies === 'object' && pkg.dependencies !== null
      ? (pkg.dependencies as Record<string, string>)
      : {}),
    ...(typeof pkg.devDependencies === 'object' && pkg.devDependencies !== null
      ? (pkg.devDependencies as Record<string, string>)
      : {}),
  };
  const frameworks: WorkspaceProfile['frameworks'] = [];
  if ('vite' in deps) {
    frameworks.push({ name: 'vite', version: deps.vite ?? null, confidence: 'high' });
  }
  if ('next' in deps) {
    frameworks.push({ name: 'next', version: deps.next ?? null, confidence: 'high' });
  }
  if ('react' in deps) {
    frameworks.push({ name: 'react', version: deps.react ?? null, confidence: 'medium' });
  }
  return frameworks;
}

/** Minimal workspace profile from package.json when RIAF has not indexed yet. */
export async function readPackageJsonProfile(
  workspaceRoot: string,
): Promise<WorkspaceProfile | null> {
  const normalized = path.resolve(workspaceRoot);
  let raw: string;
  try {
    raw = await fs.readFile(path.join(normalized, 'package.json'), 'utf8');
  } catch {
    return null;
  }

  let pkg: Record<string, unknown>;
  try {
    pkg = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }

  const scripts =
    typeof pkg.scripts === 'object' && pkg.scripts !== null
      ? (pkg.scripts as Record<string, string>)
      : {};

  const pm = await detectPackageManager(normalized);
  const buildCommands: CommandEntry[] = [];

  for (const scriptName of START_SCRIPT_PRIORITY) {
    const scriptBody = scripts[scriptName]?.trim();
    if (!scriptBody) continue;
    buildCommands.push({
      command: `${pm} run ${scriptName}`,
      purpose: 'start',
      confidence: 'high',
      source: 'package.json',
    });
    break;
  }

  if (buildCommands.length === 0) {
    return null;
  }

  return {
    workspaceRoot: normalized,
    lastScannedAt: Date.now(),
    languageStack: ['javascript'],
    frameworks: inferFrameworksFromPackage(pkg),
    packageManagers: [pm],
    buildCommands,
    testCommands: [],
    lintCommands: [],
    typecheckCommands: [],
    projectPurpose: typeof pkg.description === 'string' ? pkg.description : null,
    architectureSummary: null,
    fileCount: 1,
    totalLoc: 0,
    isStale: false,
  };
}
