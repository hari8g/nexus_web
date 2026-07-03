import {
  ensureExportExtension,
  resolveExportPath,
  type ExportFormat,
} from './conversation-export.js';

export type SlashCommandId = 'plan' | 'preview' | 'new' | 'doc' | 'md' | 'txt';

export type SlashCommand = {
  id: SlashCommandId;
  label: string;
  description: string;
  example: string;
};

export const SLASH_COMMANDS: SlashCommand[] = [
  {
    id: 'doc',
    label: '/doc',
    description: 'Save the last assistant reply to a Word .doc file.',
    example: '/doc report.doc',
  },
  {
    id: 'md',
    label: '/md',
    description: 'Save the last assistant reply to Markdown.',
    example: '/md notes/summary.md',
  },
  {
    id: 'txt',
    label: '/txt',
    description: 'Save the last assistant reply to plain text.',
    example: '/txt export.txt',
  },
  {
    id: 'plan',
    label: '/plan',
    description: 'Generate a step-by-step plan before the agent uses tools.',
    example: '/plan add dark mode to settings',
  },
  {
    id: 'preview',
    label: '/preview',
    description: 'Open the workspace browser preview, then continue in chat.',
    example: '/preview',
  },
  {
    id: 'new',
    label: '/new',
    description: 'Create an empty file or folder instantly (no LLM).',
    example: '/new src/hooks/use-thing.ts',
  },
];

export function detectSlashQuery(text: string): string | null {
  const match = /(?:^|\s)\/([\w-]*)$/.exec(text);
  return match ? (match[1] ?? '') : null;
}

export function filterSlashCommands(query: string): SlashCommand[] {
  const q = query.toLowerCase();
  return SLASH_COMMANDS.filter(
    (cmd) =>
      cmd.id.startsWith(q) ||
      cmd.label.slice(1).startsWith(q) ||
      cmd.description.toLowerCase().includes(q),
  );
}

export type ParsedSlashCommand = {
  command: SlashCommandId | null;
  message: string;
  forceAgentPlan: boolean;
  openPreview: boolean;
  createEntry?: { path: string; isDirectory: boolean };
  exportFromConversation?: { path: string; format: ExportFormat };
};

function looksLikeDirectoryPath(targetPath: string): boolean {
  if (targetPath.endsWith('/')) return true;
  const base = targetPath.split(/[/\\]/).pop() ?? targetPath;
  return !base.includes('.');
}

function parseExportSlashCommand(
  format: ExportFormat,
  trimmed: string,
  workspaceRoot?: string | null,
): ParsedSlashCommand {
  const prefix = `/${format}`;
  const lower = trimmed.toLowerCase();
  const rest = trimmed.slice(lower.startsWith(`${prefix} `) ? prefix.length + 1 : prefix.length).trim();
  const path = ensureExportExtension(resolveExportPath(rest || undefined, format, workspaceRoot), format);
  return {
    command: format,
    message: `Export conversation to ${path}`,
    forceAgentPlan: false,
    openPreview: false,
    exportFromConversation: { path, format },
  };
}

export function parseSlashCommand(text: string, workspaceRoot?: string | null): ParsedSlashCommand {
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();

  if (lower === '/doc' || lower.startsWith('/doc ')) {
    return parseExportSlashCommand('doc', trimmed, workspaceRoot);
  }
  if (lower === '/md' || lower.startsWith('/md ')) {
    return parseExportSlashCommand('md', trimmed, workspaceRoot);
  }
  if (lower === '/txt' || lower.startsWith('/txt ')) {
    return parseExportSlashCommand('txt', trimmed, workspaceRoot);
  }

  if (lower === '/plan' || lower.startsWith('/plan ')) {
    const rest = trimmed.slice(lower.startsWith('/plan ') ? 6 : 5).trim();
    return {
      command: 'plan',
      message: rest || 'Create a plan for this task.',
      forceAgentPlan: true,
      openPreview: false,
    };
  }

  if (lower === '/preview' || lower.startsWith('/preview ')) {
    const rest = trimmed.slice(lower.startsWith('/preview ') ? 9 : 8).trim();
    return {
      command: 'preview',
      message: rest || 'Open and verify the browser preview for this workspace.',
      forceAgentPlan: false,
      openPreview: true,
    };
  }

  if (lower === '/new' || lower.startsWith('/new ')) {
    const rest = trimmed.slice(lower.startsWith('/new ') ? 5 : 4).trim();
    if (!rest) {
      return {
        command: 'new',
        message: 'Specify a path after /new, e.g. /new src/hooks/use-thing.ts',
        forceAgentPlan: false,
        openPreview: false,
      };
    }
    const isDirectory = looksLikeDirectoryPath(rest);
    const normalized = rest.replace(/\\/g, '/').replace(/\/+$/, '');
    const fullPath =
      workspaceRoot && !normalized.startsWith('/')
        ? `${workspaceRoot.replace(/\\/g, '/').replace(/\/+$/, '')}/${normalized}`
        : normalized;
    return {
      command: 'new',
      message: `Created ${isDirectory ? 'folder' : 'file'}: ${normalized}`,
      forceAgentPlan: false,
      openPreview: false,
      createEntry: { path: fullPath, isDirectory },
    };
  }

  return {
    command: null,
    message: text,
    forceAgentPlan: false,
    openPreview: false,
  };
}
