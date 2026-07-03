import type { AppType } from '@nexus/karton/shared';
import type { ContextAgent } from './agent-types.js';
import type { ProcessedAttachment } from './attachment-types.js';
import type { ChatThread, SendMessageOptions, StagingSelection } from './chat-types.js';
import type {
  MeetingMinutesRequest,
  MeetingMinutesResult,
} from './meeting-types.js';
import type { CodebaseSearchResult, ExtractedSymbol, WorkspaceProfile } from './riaf-types.js';
import type { ChatMode, ModelSelection, ProviderName, SettingsOfProvider } from './settings-types.js';
import { defaultSettingsOfProvider as defaultProviderSettings } from './settings-types.js';
import type { ToolName } from './tools-types.js';
import type { McpServerRuntimeState } from './mcp-types.js';
import type { McpTrustLevel } from './mcp-types.js';
import type { WorkspaceMemory, WorkspaceRule } from './workspace-types.js';

// ─── App State (what the UI reads via useKartonState) ─────────────────────

export type NexusAppState = {
  agents: Record<string, AgentInstanceState>;
  activeAgentId: string | null;
  workspaceMounts: WorkspaceMount[];
  activeWorkspaceKey: string | null;
  /** Workspace used for "New Agent" when set from rail selection. */
  railNewAgentWorkspaceKey: string | null;
  /** Root-level entries per workspace mount key. */
  fileTree: Record<string, FileTreeNode[]>;
  settings: NexusAppSettingsState;
  riaf: Record<string, RiafWorkspaceState>;
  terminals: Record<string, TerminalState>;
  ui: {
    sidebarOpen: boolean;
    fileTreeOpen: boolean;
    activeTab: 'chat' | 'files' | 'settings';
    themeMode: 'light' | 'dark' | 'system';
    agentRailGroupBy: 'date' | 'workspace';
    filterAgentsByActiveWorkspace: boolean;
  };
  notifications: AppNotification[];
  /** Live MCP server runtime status keyed by server id. */
  mcp: Record<string, McpServerRuntimeState>;
};

export type AgentInstanceState = {
  id: string;
  displayName: string | null;
  thread: ChatThread;
  streamState: AgentStreamState;
  idleStatus: { title: string; detail?: string } | null;
  pendingApproval: PendingApproval | null;
  /** Single workspace root this agent belongs to. */
  mountedWorkspacePaths: string[];
  /** Connected mount key when the workspace is still connected. */
  workspaceMountKey: string | null;
  chatMode: ChatMode;
  modelSelection: ModelSelection | null;
  delivery: AgentDeliverySummary | null;
};

export type AgentDeliveryStatus = 'build_succeeded' | 'server_running' | 'verified';

export type AgentDeliverySummary = {
  status: AgentDeliveryStatus;
  buildCommand?: string;
  serverCommand?: string;
  previewUrl?: string;
  buildLabel?: string;
  serverLabel?: string;
  previewOpenedInEditor?: boolean;
  previewReady?: boolean;
  /** Automated install → start → probe progress for the delivery card. */
  previewPhase?: 'installing' | 'starting' | 'probing' | 'ready' | 'failed';
  previewStatusMessage?: string;
  bootstrapError?: string;
  persistentTerminalId?: string;
  pendingDiffCount?: number;
  filesChanged?: string[];
};

export type AgentStreamState =
  | { type: 'idle' }
  | {
      type: 'llm';
      requestId: string;
      /** Live reasoning tokens from the model stream (when supported). */
      reasoning?: string;
      /** Live assistant text tokens from the model stream. */
      displayContent?: string;
    }
  | { type: 'planning'; draftText: string }
  | { type: 'tool'; toolName: ToolName; toolId: string }
  | { type: 'awaiting_user'; approvalType: 'edits' | 'terminal' | 'MCP tools' };

export type PendingApproval = {
  type: 'edits' | 'terminal' | 'MCP tools';
  toolId: string;
  toolName: ToolName;
  description: string;
};

export type WorkspaceMount = {
  key: string;
  rootPath: string;
  displayName: string;
  previewBootstrap?: WorkspacePreviewBootstrapState;
};

export type WorkspacePreviewBootstrapState = {
  phase: 'idle' | 'detecting' | 'installing' | 'starting' | 'probing' | 'ready' | 'failed';
  statusMessage?: string;
  previewUrl?: string;
  error?: string;
};

export type FileTreeNode = {
  name: string;
  path: string;
  isDirectory: boolean;
  children?: FileTreeNode[];
  gitStatus?: 'modified' | 'added' | 'deleted' | 'untracked' | null;
};

export type RiafWorkspaceState = {
  status: 'idle' | 'indexing' | 'ready' | 'error';
  profile: WorkspaceProfile | null;
  lastIndexedAt: number | null;
  progress?: { phase: string; percent: number };
};

export type TerminalState = {
  id: string;
  agentId: string | null;
  title: string;
  cwd: string;
  isAlive: boolean;
};

/** UI-facing settings persisted in NexusDesk app state. */
export type NexusAppSettingsState = {
  settingsOfProvider: SettingsOfProvider;
  chatModelSelection: ModelSelection | null;
  autocompleteModelSelection: ModelSelection | null;
  quickEditModelSelection: ModelSelection | null;
  applyCodeModelSelection: ModelSelection | null;
  chatMode: ChatMode;
  enableAgentPlan: boolean;
  enablePromptCache: boolean;
  enableParallelReadBatching: boolean;
  maxAgentIterations: number;
  maxReadOnlyCalls: number;
  maxConsecutiveToolFails: number;
  autoApproveEdits: boolean;
  autoApproveTerminal: boolean;
  autoApproveMCP: boolean;
  webSearchApiKey: string;
  mcpServers: MCPServerConfig[];
  workspaceRules: string;
  userMemory: string;
  /** NexusDesk extensions */
  meetingMinutesModel?: ModelSelection | null;
  enablePersistentMemory?: boolean;
  memoryRetentionDays?: number;
  enableContextAgents?: boolean;
  autoInjectRules?: boolean;
  attachmentMaxMB?: number;
  enableAutoContext?: boolean;
  enableConversationCompaction?: boolean;
  network: NexusNetworkSettings;
};

export type MCPServerConfig = {
  id: string;
  name: string;
  command: string;
  args: string[];
  env: Record<string, string>;
  enabled: boolean;
  trustLevel?: McpTrustLevel;
  presetId?: string;
  timeoutMs?: number;
  /** Where this server definition originated. */
  configSource?: 'settings' | 'global' | 'workspace';
  /** Set for workspace-scoped servers from `.nexusdesk/mcp.json`. */
  workspacePath?: string;
};

/** Proxy / TLS settings for MCP child processes (Phase D). */
export type NexusNetworkSettings = {
  httpProxy: string;
  httpsProxy: string;
  noProxy: string;
  extraCaCertPath: string;
  /** When true, reject `npx` servers and prefer local installs for presets. */
  mcpOfflineResolution: boolean;
};

export type AppNotification = {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  body?: string;
  dismissedAt?: number;
};

export type SearchResult = {
  path: string;
  line?: number;
  preview?: string;
};

export type GitStatusEntry = {
  path: string;
  status: 'modified' | 'added' | 'deleted' | 'untracked' | 'renamed' | 'conflict';
};

export type CodebaseResult = CodebaseSearchResult;
export type SymbolResult = ExtractedSymbol;

// ─── Server Procedures (frontend calls backend via useKartonProcedure) ───

export type NexusAppServerProcedures = {
    agent: {
    create: (opts: {
      workspacePaths: string[];
      chatMode?: ChatMode;
    }) => Promise<{ agentId: string }>;
    select: (agentId: string) => Promise<void>;
    delete: (agentId: string) => Promise<void>;
    sendMessage: (
      agentId: string,
      content: string,
      stagingSelections?: StagingSelection[],
      options?: SendMessageOptions,
    ) => Promise<void>;
    resumeAfterModeEscalation: (agentId: string) => Promise<void>;
    cancelRun: (agentId: string) => Promise<void>;
    rename: (agentId: string, name: string | null) => Promise<void>;
    approveAction: (agentId: string, toolId: string) => Promise<void>;
    rejectAction: (agentId: string, toolId: string) => Promise<void>;
    rewindToCheckpoint: (agentId: string, checkpointIdx: number) => Promise<void>;
    mountWorkspace: (agentId: string, rootPath: string) => Promise<{ key: string }>;
    unmountWorkspace: (agentId: string, key: string) => Promise<void>;
    setMode: (agentId: string, mode: ChatMode) => Promise<void>;
    setModel: (agentId: string, selection: ModelSelection) => Promise<void>;
    ensurePreviewLive: (
      agentId: string,
    ) => Promise<{ opened: boolean; restartedServer: boolean }>;
    clearDeliveryPendingDiffs: (agentId: string, filePath?: string) => Promise<void>;
    editUserMessage: (
      agentId: string,
      messageIdx: number,
      content: string,
    ) => Promise<void>;
  };
  fileSystem: {
    listDirectory: (path: string) => Promise<FileTreeNode[]>;
    readFile: (path: string) => Promise<string>;
    writeFile: (path: string, content: string) => Promise<void>;
    createEntry: (path: string, isDirectory: boolean) => Promise<void>;
    deleteEntry: (path: string, recursive: boolean) => Promise<void>;
    renameEntry: (oldPath: string, newPath: string) => Promise<void>;
    searchFiles: (
      query: string,
      workspaceRoots: string[],
      options?: { isRegex?: boolean; includeGitignored?: boolean },
    ) => Promise<SearchResult[]>;
    getGitStatus: (workspacePath: string) => Promise<GitStatusEntry[]>;
    openInFinder: (path: string) => Promise<void>;
  };
  riaf: {
    indexWorkspace: (rootPath: string) => Promise<void>;
    searchCodebase: (
      workspacePath: string,
      query: string,
      maxResults: number,
    ) => Promise<CodebaseResult[]>;
    searchSymbols: (
      workspacePath: string,
      query: string,
      maxResults: number,
    ) => Promise<SymbolResult[]>;
    getFileOutline: (path: string) => Promise<SymbolResult[]>;
    getWorkspaceProfile: (rootPath: string) => Promise<WorkspaceProfile | null>;
  };
  terminal: {
    create: (opts: { cwd?: string; agentId?: string }) => Promise<{ terminalId: string }>;
    write: (terminalId: string, data: string) => Promise<void>;
    resize: (terminalId: string, cols: number, rows: number) => Promise<void>;
    getOutputBuffer: (terminalId: string) => Promise<string>;
    kill: (terminalId: string) => Promise<void>;
  };
  preview: {
    probeUrl: (url: string) => Promise<boolean>;
  };
  settings: {
    get: () => Promise<NexusAppSettingsState>;
    update: (partial: Partial<NexusAppSettingsState>) => Promise<void>;
    getAvailableModels: (providerName: ProviderName) => Promise<string[]>;
    testProviderConnection: (
      providerName: ProviderName,
    ) => Promise<{ ok: boolean; error?: string }>;
    importMcpConfig: () => Promise<{ imported: number; skipped: number }>;
    resolveMcpPreset: (
      presetId: string,
      options?: { filesystemRoots?: string[] },
    ) => Promise<MCPServerConfig>;
  };
  mcp: {
    testServer: (cfg: MCPServerConfig) => Promise<{ ok: boolean; toolCount?: number; error?: string }>;
    getServerLogs: (serverId: string) => Promise<string[]>;
    listTools: (serverId: string) => Promise<import('./mcp-types.js').McpToolDef[]>;
  };
  workspace: {
    openPicker: () => Promise<string | null>;
    getRecentWorkspaces: () => Promise<string[]>;
    refreshTree: (mountKey: string) => Promise<void>;
    connect: (opts: {
      rootPath: string;
      createAgent?: boolean;
    }) => Promise<{ mountKey: string; agentId: string | null }>;
    connectFromPicker: (opts?: {
      createAgent?: boolean;
    }) => Promise<{ mountKey: string | null; agentId: string | null }>;
    selectActive: (mountKey: string) => Promise<void>;
    disconnect: (mountKey: string) => Promise<void>;
    setAgentRailGroupBy: (mode: 'date' | 'workspace') => Promise<void>;
    setFilterByActiveWorkspace: (enabled: boolean) => Promise<void>;
    setRailNewAgentWorkspace: (mountKey: string | null) => Promise<void>;
    bootstrapPreview: (opts: {
      rootPath: string;
      mountKey: string;
    }) => Promise<{ opened: boolean; previewUrl: string | null; profileFound: boolean; started: boolean }>;
    getMemory: (workspacePath: string) => Promise<WorkspaceMemory | null>;
    indexWorkspace: (rootPath: string) => Promise<void>;
  };
  ui: {
    setActivePanel: (panel: 'chat' | 'workspace' | 'meeting' | 'settings') => Promise<void>;
    setRulesEditorOpen: (open: boolean) => Promise<void>;
    setFileTreeOpen: (open: boolean) => Promise<void>;
    setThemeMode: (mode: 'light' | 'dark' | 'system') => Promise<void>;
  };
  contextAgent: {
    create: (workspacePath: string, role: ContextAgent['role']) => Promise<{ agentId: string }>;
    updateSystemPrompt: (agentId: string, systemPrompt: string) => Promise<void>;
    getMemory: (workspacePath: string) => Promise<WorkspaceMemory | null>;
    refreshMemory: (workspacePath: string) => Promise<void>;
  };
  rules: {
    list: (workspacePath?: string) => Promise<WorkspaceRule[]>;
    create: (rule: Omit<WorkspaceRule, 'id' | 'createdAt'>) => Promise<WorkspaceRule>;
    update: (id: string, partial: Partial<WorkspaceRule>) => Promise<void>;
    delete: (id: string) => Promise<void>;
    injectIntoPrompt: (workspacePath: string) => Promise<string>;
  };
  attachment: {
    process: (filePath: string) => Promise<ProcessedAttachment>;
    processBase64: (base64: string, fileName: string) => Promise<ProcessedAttachment>;
    delete: (attachmentId: string) => Promise<void>;
  };
  meeting: {
    generateMinutes: (request: MeetingMinutesRequest) => Promise<{ jobId: string }>;
    getResult: (jobId: string) => Promise<MeetingMinutesResult | null>;
    exportMarkdown: (resultId: string) => Promise<string>;
    exportDocx: (resultId: string) => Promise<string>;
  };
};

// ─── Client Procedures (backend calls frontend via Karton push) ──────────

export type NexusAppClientProcedures = {
  llm: {
    onText: (agentId: string, requestId: string, text: string) => Promise<void>;
    onToolCall: (
      agentId: string,
      requestId: string,
      toolName: string,
      toolId: string,
      params: unknown,
    ) => Promise<void>;
    onFinalMessage: (agentId: string, requestId: string) => Promise<void>;
    onError: (agentId: string, requestId: string, error: string) => Promise<void>;
  };
  terminal: {
    onData: (terminalId: string, data: string) => Promise<void>;
    onExit: (terminalId: string, code: number) => Promise<void>;
  };
  fileSystem: {
    onFileChanged: (
      filePath: string,
      changeType: 'edit' | 'create' | 'delete',
      beforeContent?: string,
    ) => Promise<void>;
  };
  preview: {
    onOpen: (url: string) => Promise<void>;
    onReload: () => Promise<void>;
  };
};

// ─── Karton Contract Type ─────────────────────────────────────────────────

export type NexusAppContract = AppType<{
  state: NexusAppState;
  serverProcedures: NexusAppServerProcedures;
  clientProcedures: NexusAppClientProcedures;
}>;

export type NexusDeskState = NexusAppState & {
  contextAgents: Record<string, ContextAgent>;
  workspaceMemories: Record<string, WorkspaceMemory>;
  workspaceRules: WorkspaceRule[];
  meetingMinutes: MeetingMinutesResult[];
  attachments: Record<string, ProcessedAttachment>;
  ui: NexusAppState['ui'] & {
    activePanel: 'chat' | 'workspace' | 'meeting' | 'settings';
    rulesEditorOpen: boolean;
    meetingPanelOpen: boolean;
    /** Set after boot when persisted threads are hydrated into the agent rail. */
    hydratedThreadCount?: number;
  };
};

export type NexusDeskContract = AppType<{
  state: NexusDeskState;
  serverProcedures: NexusAppServerProcedures;
  clientProcedures: NexusAppClientProcedures;
}>;

// ─── Default state ────────────────────────────────────────────────────────

export const defaultNexusAppSettingsState: NexusAppSettingsState = {
  settingsOfProvider: defaultProviderSettings,
  chatModelSelection: null,
  autocompleteModelSelection: null,
  quickEditModelSelection: null,
  applyCodeModelSelection: null,
  chatMode: 'agent',
  enableAgentPlan: true,
  enablePromptCache: true,
  enableParallelReadBatching: true,
  maxAgentIterations: 25,
  maxReadOnlyCalls: 12,
  maxConsecutiveToolFails: 3,
  autoApproveEdits: true,
  autoApproveTerminal: false,
  autoApproveMCP: false,
  webSearchApiKey: '',
  mcpServers: [],
  workspaceRules: '',
  userMemory: '',
  meetingMinutesModel: null,
  enablePersistentMemory: true,
  memoryRetentionDays: 30,
  enableContextAgents: true,
  autoInjectRules: true,
  attachmentMaxMB: 50,
  enableAutoContext: true,
  enableConversationCompaction: false,
  network: {
    httpProxy: '',
    httpsProxy: '',
    noProxy: '',
    extraCaCertPath: '',
    mcpOfflineResolution: false,
  },
};

export const defaultNexusAppState: NexusAppState = {
  agents: {},
  activeAgentId: null,
  workspaceMounts: [],
  activeWorkspaceKey: null,
  railNewAgentWorkspaceKey: null,
  fileTree: {},
  settings: defaultNexusAppSettingsState,
  riaf: {},
  terminals: {},
  ui: {
    sidebarOpen: true,
    fileTreeOpen: false,
    activeTab: 'chat',
    themeMode: 'light',
    agentRailGroupBy: 'workspace',
    filterAgentsByActiveWorkspace: false,
  },
  notifications: [],
  mcp: {},
};

export const defaultNexusDeskState: NexusDeskState = {
  ...defaultNexusAppState,
  contextAgents: {},
  workspaceMemories: {},
  workspaceRules: [],
  meetingMinutes: [],
  attachments: {},
  ui: {
    ...defaultNexusAppState.ui,
    activePanel: 'chat',
    rulesEditorOpen: false,
    meetingPanelOpen: false,
  },
};
