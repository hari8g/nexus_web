/** Custom events dispatched from Karton client procedures (backend → renderer). */

export type NexusLlmTextDetail = {
  agentId: string;
  requestId: string;
  text: string;
};

export type NexusLlmFinalDetail = {
  agentId: string;
  requestId: string;
};

export type NexusLlmErrorDetail = {
  agentId: string;
  requestId: string;
  error: string;
};

export type NexusToolCallDetail = {
  agentId: string;
  requestId: string;
  toolName: string;
  toolId: string;
  params: unknown;
};

export type NexusTerminalDataDetail = {
  terminalId: string;
  data: string;
};

export type NexusTerminalExitDetail = {
  terminalId: string;
  code: number;
};

export type NexusFileChangedDetail = {
  filePath: string;
  changeType: 'edit' | 'create' | 'delete';
  beforeContent?: string;
};

export type NexusPreviewOpenDetail = {
  url: string;
};

export type NexusFileHighlightDetail = {
  filePath: string;
};

export type NexusFileTreeReloadDetail = {
  dirPath: string;
};

export const NEXUS_EVENTS = {
  llmText: 'nexus:llm-text',
  llmFinal: 'nexus:llm-final',
  llmError: 'nexus:llm-error',
  toolCall: 'nexus:tool-call',
  terminalData: 'nexus:terminal-data',
  terminalExit: 'nexus:terminal-exit',
  fileChanged: 'nexus:file-changed',
  fileHighlight: 'nexus:file-highlight',
  fileTreeReload: 'nexus:file-tree-reload',
  saveFile: 'nexus:save-file',
  previewOpen: 'nexus:preview-open',
  previewReload: 'nexus:preview-reload',
} as const;
