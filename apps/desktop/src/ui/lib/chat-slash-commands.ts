export type SlashCommandId = 'plan' | 'preview';

export type SlashCommand = {
  id: SlashCommandId;
  label: string;
  description: string;
};

export const SLASH_COMMANDS: SlashCommand[] = [
  {
    id: 'plan',
    label: '/plan',
    description: 'Generate a step-by-step plan before the agent uses tools.',
  },
  {
    id: 'preview',
    label: '/preview',
    description: 'Open the workspace browser preview, then continue in chat.',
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
};

export function parseSlashCommand(text: string): ParsedSlashCommand {
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();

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

  return {
    command: null,
    message: text,
    forceAgentPlan: false,
    openPreview: false,
  };
}
