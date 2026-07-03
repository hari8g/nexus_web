export type McpServerStatus = 'stopped' | 'starting' | 'running' | 'error';

export type McpToolDef = {
  serverId: string;
  serverName: string;
  name: string;
  namespacedName: string;
  description: string;
  inputSchema: Record<string, unknown>;
  readOnlyHint?: boolean;
};

export type McpServerRuntimeState = {
  id: string;
  status: McpServerStatus;
  tools: McpToolDef[];
  lastError?: string;
  restartCount: number;
  startedAt?: number;
};

export type McpTrustLevel = 'always_ask' | 'auto_readonly' | 'auto_all';
