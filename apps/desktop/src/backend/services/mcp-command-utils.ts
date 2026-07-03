import { execFileSync } from 'node:child_process';
import path from 'node:path';

const RESOLVABLE_COMMANDS = new Set(['npx', 'node', 'npm', 'python', 'python3']);

export function resolveCommand(
  cmd: string,
  args: string[],
): { command: string; args: string[] } {
  if (process.platform !== 'win32') {
    return { command: cmd, args };
  }

  const base = path.basename(cmd).replace(/\.exe$/i, '').toLowerCase();
  const needsResolution = RESOLVABLE_COMMANDS.has(base) && !cmd.includes('\\') && !cmd.includes('/');

  if (needsResolution) {
    try {
      const whereOut = execFileSync('where', [base], {
        encoding: 'utf-8',
        windowsHide: true,
      }).trim();
      const first = whereOut.split(/\r?\n/).find((line) => line.trim().length > 0);
      if (first) {
        return { command: first.trim(), args };
      }
    } catch {
      // fall through to cmd.exe wrapper
    }
    return { command: 'cmd.exe', args: ['/c', cmd, ...args] };
  }

  if (!cmd.includes('\\') && !cmd.includes('/') && !base.endsWith('.exe')) {
    return { command: 'cmd.exe', args: ['/c', cmd, ...args] };
  }

  return { command: cmd, args };
}

export function wrapWindowsUtf8Command(command: string): string {
  if (process.platform !== 'win32') return command;
  return `chcp 65001 >nul && ${command}`;
}
