#!/usr/bin/env node
/**
 * Ensure better-sqlite3 and node-pty load under Electron (not system Node).
 * `pnpm test` rebuilds better-sqlite3 for the host Node ABI; dev must restore Electron ABI.
 */
import { spawnSync } from 'child_process';
import { chmodSync, existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const desktopDir = join(root, 'apps/desktop');
const require = createRequire(join(desktopDir, 'package.json'));

const binDir = join(root, 'scripts/bin');
mkdirSync(binDir, { recursive: true });
const pythonWrapper = join(binDir, 'python3');
if (existsSync(pythonWrapper)) {
  chmodSync(pythonWrapper, 0o755);
}

const env = {
  ...process.env,
  PATH: [
    binDir,
    '/usr/bin',
    '/bin',
    '/usr/sbin',
    '/sbin',
    '/opt/homebrew/bin',
    '/opt/homebrew/sbin',
  ].join(':'),
  PYTHON: '/usr/bin/python3',
  npm_config_python: '/usr/bin/python3',
  ELECTRON_RUN_AS_NODE: '1',
};

const NATIVE_PACKAGES = ['better-sqlite3', 'node-pty'];

function resolvePackageDir(name) {
  try {
    return dirname(require.resolve(`${name}/package.json`));
  } catch {
    return null;
  }
}

function electronCanLoadPackage(pkgDir, entry) {
  let electronPath;
  try {
    electronPath = require('electron');
  } catch {
    console.error('[nexusdesk] electron is not installed in apps/desktop');
    return false;
  }

  const script = `
    const { createRequire } = require('module');
    const path = require('path');
    try {
      const pkgDir = process.argv[1];
      const req = createRequire(path.join(pkgDir, 'package.json'));
      const mod = req(process.argv[2]);
      if (process.argv[2].includes('database')) {
        const db = new mod(':memory:');
        db.close();
      }
      process.exit(0);
    } catch (err) {
      console.error(err.message);
      process.exit(1);
    }
  `;

  const result = spawnSync(electronPath, ['-e', script, pkgDir, entry], {
    cwd: desktopDir,
    env,
    stdio: 'pipe',
    encoding: 'utf8',
  });
  if (result.status !== 0 && result.stderr) {
    console.error(result.stderr.trim());
  }
  return result.status === 0;
}

function needsElectronRebuild() {
  for (const name of NATIVE_PACKAGES) {
    const pkgDir = resolvePackageDir(name);
    if (!pkgDir) continue;

    const entry = name === 'better-sqlite3' ? './lib/database.js' : './lib/index.js';
    if (!electronCanLoadPackage(pkgDir, entry)) {
      console.log(`[nexusdesk] ${name} is not built for Electron`);
      return true;
    }
  }
  return false;
}

function rebuildForElectron() {
  const electronRebuildBin = join(desktopDir, 'node_modules', '.bin', 'electron-rebuild');
  if (!existsSync(electronRebuildBin)) {
    console.error('[nexusdesk] electron-rebuild not found. Run: pnpm install');
    process.exit(1);
  }

  console.log('[nexusdesk] Rebuilding native modules for Electron…');
  const result = spawnSync(
    electronRebuildBin,
    ['-f', '-w', NATIVE_PACKAGES.join(',')],
    { cwd: desktopDir, env, stdio: 'inherit' },
  );
  if (result.status !== 0) {
    console.error('[nexusdesk] electron-rebuild failed');
    process.exit(result.status ?? 1);
  }
}

if (needsElectronRebuild()) {
  rebuildForElectron();
  if (needsElectronRebuild()) {
    console.error(
      '[nexusdesk] Native modules still fail under Electron. Try: nvm use && pnpm rebuild-native',
    );
    process.exit(1);
  }
  console.log('[nexusdesk] Electron native modules ready');
}
