import type { ToolName } from '@nexus/shared-types';
import { NEXUS_EVENTS } from './nexus-events';
import { parentDirectory } from './path-utils';

const ESCALATION_VERBS: Record<string, string> = {
  edit_file: 'edit files',
  rewrite_file: 'rewrite files',
  create_file_or_folder: 'create files or folders',
  delete_file_or_folder: 'delete files or folders',
  run_command: 'run terminal commands',
  run_persistent_command: 'run persistent commands',
  open_persistent_terminal: 'open terminals',
  kill_persistent_terminal: 'kill terminals',
};

export function escalationLabel(toolName: ToolName): string {
  if (toolName in ESCALATION_VERBS) {
    return ESCALATION_VERBS[toolName]!;
  }
  if (toolName.includes('__')) {
    return 'use external MCP tools';
  }
  return `use ${toolName.replace(/_/g, ' ')}`;
}

export function dispatchFileHighlight(filePath: string): void {
  window.dispatchEvent(
    new CustomEvent(NEXUS_EVENTS.fileHighlight, { detail: { filePath } }),
  );
}

/** Ask expanded directory nodes to reload children after agent or UI file operations. */
export function dispatchFileTreeReload(filePath: string): void {
  window.dispatchEvent(
    new CustomEvent(NEXUS_EVENTS.fileTreeReload, {
      detail: { dirPath: parentDirectory(filePath) },
    }),
  );
}
