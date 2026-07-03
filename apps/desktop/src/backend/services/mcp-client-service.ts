import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type {
  MCPServerConfig,
  McpServerRuntimeState,
  McpToolDef,
  NexusNetworkSettings,
  RawMCPToolCall,
} from '@nexus/shared-types';
import type { McpAuditStore } from '@nexus/waif';
import type { KartonService } from './karton-service.js';
import { hashMcpArgs, redactMcpArgsPreview } from './mcp-audit-utils.js';
import { resolveCommand } from './mcp-command-utils.js';
import { buildMcpSpawnEnv } from './network-settings-service.js';
import {
  buildNamespacedMcpToolName,
  mapMcpResultToRawToolCall,
  slugifyMcpName,
} from './mcp-tool-utils.js';

const STDERR_RING_MAX = 500;
const DEFAULT_CALL_TIMEOUT_MS = 60_000;

type Runtime = {
  config: MCPServerConfig;
  client: Client | null;
  transport: StdioClientTransport | null;
  status: McpServerRuntimeState['status'];
  tools: McpToolDef[];
  lastError?: string;
  restartCount: number;
  startedAt?: number;
  stderrLog: string[];
};

export type McpCallContext = {
  agentId?: string | null;
};

function combineAbortSignals(signals: AbortSignal[]): AbortSignal {
  const active = signals.filter(Boolean);
  if (active.length === 0) {
    return new AbortController().signal;
  }
  if (typeof AbortSignal.any === 'function') {
    return AbortSignal.any(active);
  }
  const controller = new AbortController();
  for (const signal of active) {
    if (signal.aborted) {
      controller.abort();
      return controller.signal;
    }
    signal.addEventListener('abort', () => controller.abort(), { once: true });
  }
  return controller.signal;
}

function appendStderrLines(buffer: string[], chunk: Buffer): void {
  const lines = chunk.toString().split('\n');
  for (const line of lines) {
    const trimmed = line.trimEnd();
    if (!trimmed) continue;
    buffer.push(trimmed);
  }
  while (buffer.length > STDERR_RING_MAX) {
    buffer.shift();
  }
}

export class McpClientService {
  private runtimes = new Map<string, Runtime>();
  private toolsByNamespacedName = new Map<string, McpToolDef>();

  constructor(
    private opts: {
      kartonService: KartonService;
      getNetworkSettings: () => NexusNetworkSettings;
      auditStore?: McpAuditStore;
    },
  ) {}

  async startServer(cfg: MCPServerConfig): Promise<void> {
    const network = this.opts.getNetworkSettings();
    if (network.mcpOfflineResolution && cfg.command === 'npx') {
      const runtime: Runtime = {
        config: cfg,
        client: null,
        transport: null,
        status: 'error',
        tools: [],
        restartCount: 0,
        stderrLog: [],
        lastError:
          'Offline MCP resolution is enabled: npx-based servers are blocked. Install the package locally or disable offline mode in Settings → Network.',
      };
      this.runtimes.set(cfg.id, runtime);
      this.publishState();
      return;
    }

    const existing = this.runtimes.get(cfg.id);
    if (existing?.status === 'running') {
      await this.stopServer(cfg.id);
    }

    const stderrLog = existing?.stderrLog ?? [];
    const runtime: Runtime = {
      config: cfg,
      client: null,
      transport: null,
      status: 'starting',
      tools: [],
      restartCount: existing?.restartCount ?? 0,
      stderrLog,
    };
    this.runtimes.set(cfg.id, runtime);
    this.publishState();

    try {
      const env = buildMcpSpawnEnv({
        network,
        serverEnv: cfg.env,
      });

      const resolved = resolveCommand(cfg.command, cfg.args);
      const transport = new StdioClientTransport({
        command: resolved.command,
        args: resolved.args,
        env,
        stderr: 'pipe',
      });
      const stderrStream = transport.stderr;
      if (stderrStream && typeof stderrStream.on === 'function') {
        stderrStream.on('data', (chunk: Buffer) => {
          appendStderrLines(runtime.stderrLog, chunk);
        });
      }

      const client = new Client({ name: 'nexusdesk', version: '0.1.0' });
      await client.connect(transport);

      const listResult = await client.listTools();
      const serverName = cfg.name;
      const tools: McpToolDef[] = (listResult.tools ?? []).map((tool) => {
        const annotations = tool.annotations as { readOnlyHint?: boolean } | undefined;
        return {
          serverId: cfg.id,
          serverName,
          name: tool.name,
          namespacedName: buildNamespacedMcpToolName(serverName, tool.name),
          description: tool.description ?? '',
          inputSchema: (tool.inputSchema as Record<string, unknown>) ?? {},
          readOnlyHint: annotations?.readOnlyHint,
        };
      });

      runtime.client = client;
      runtime.transport = transport;
      runtime.tools = tools;
      runtime.status = 'running';
      runtime.lastError = undefined;
      runtime.startedAt = Date.now();

      for (const tool of tools) {
        this.toolsByNamespacedName.set(tool.namespacedName, tool);
      }
    } catch (err) {
      runtime.status = 'error';
      const stderrTail = runtime.stderrLog.slice(-8).join('\n');
      runtime.lastError = stderrTail ? `${String(err)}\n${stderrTail}` : String(err);
      runtime.client = null;
      runtime.transport = null;
      runtime.tools = [];
    }

    this.publishState();
  }

  async stopServer(id: string): Promise<void> {
    const runtime = this.runtimes.get(id);
    if (!runtime) return;

    for (const tool of runtime.tools) {
      this.toolsByNamespacedName.delete(tool.namespacedName);
    }

    try {
      await runtime.client?.close();
    } catch {
      // ignore close errors
    }

    this.runtimes.delete(id);
    this.publishState();
  }

  async restartServer(cfg: MCPServerConfig): Promise<void> {
    await this.stopServer(cfg.id);
    await this.startServer(cfg);
  }

  async testServer(
    cfg: MCPServerConfig,
  ): Promise<{ ok: boolean; toolCount?: number; error?: string }> {
    const testId = `__test__${cfg.id}`;
    const testCfg = { ...cfg, id: testId, enabled: true };
    try {
      await this.startServer(testCfg);
      const runtime = this.runtimes.get(testId);
      if (runtime?.status === 'running') {
        const toolCount = runtime.tools.length;
        await this.stopServer(testId);
        return { ok: true, toolCount };
      }
      const error = runtime?.lastError ?? 'Failed to start server';
      await this.stopServer(testId);
      return { ok: false, error };
    } catch (err) {
      await this.stopServer(testId).catch(() => {});
      return { ok: false, error: String(err) };
    }
  }

  getServerLogs(serverId: string): string[] {
    return [...(this.runtimes.get(serverId)?.stderrLog ?? [])];
  }

  listToolsForServer(serverId: string): McpToolDef[] {
    const runtime = this.runtimes.get(serverId);
    if (!runtime || runtime.status !== 'running') return [];
    return [...runtime.tools];
  }

  async callTool(
    namespacedName: string,
    args: Record<string, unknown>,
    signal?: AbortSignal,
    ctx?: McpCallContext,
  ): Promise<RawMCPToolCall> {
    const toolDef = this.toolsByNamespacedName.get(namespacedName);
    if (!toolDef) {
      return {
        event: 'error',
        toolName: namespacedName,
        text: `MCP tool not found: ${namespacedName}`,
      };
    }

    const runtime = this.runtimes.get(toolDef.serverId);
    if (!runtime?.client || runtime.status !== 'running') {
      return {
        event: 'error',
        toolName: toolDef.name,
        serverName: toolDef.serverName,
        text: `MCP server "${toolDef.serverName}" is not running.`,
      };
    }

    const timeoutMs = runtime.config.timeoutMs ?? DEFAULT_CALL_TIMEOUT_MS;
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const combinedSignal = signal
      ? combineAbortSignals([signal, timeoutSignal])
      : timeoutSignal;

    const startedAt = Date.now();
    try {
      const result = await runtime.client.callTool(
        { name: toolDef.name, arguments: args },
        undefined,
        { signal: combinedSignal },
      );
      const mapped = mapMcpResultToRawToolCall(result, toolDef.name, toolDef.serverName);
      this.recordAudit({
        serverId: toolDef.serverId,
        serverName: toolDef.serverName,
        toolName: toolDef.name,
        args,
        agentId: ctx?.agentId ?? null,
        durationMs: Date.now() - startedAt,
        outcome: mapped.event === 'error' ? 'error' : 'success',
      });
      return mapped;
    } catch (err) {
      const cancelled = signal?.aborted || combinedSignal.aborted;
      const text = cancelled
        ? 'MCP tool call was cancelled.'
        : String(err);
      this.recordAudit({
        serverId: toolDef.serverId,
        serverName: toolDef.serverName,
        toolName: toolDef.name,
        args,
        agentId: ctx?.agentId ?? null,
        durationMs: Date.now() - startedAt,
        outcome: 'error',
      });
      return {
        event: 'error',
        toolName: toolDef.name,
        serverName: toolDef.serverName,
        text,
      };
    }
  }

  logRejectedCall(details: {
    serverId: string;
    serverName: string;
    toolName: string;
    args: Record<string, unknown>;
    agentId?: string | null;
  }): void {
    this.recordAudit({
      ...details,
      durationMs: null,
      outcome: 'rejected',
    });
  }

  private recordAudit(details: {
    serverId: string;
    serverName: string;
    toolName: string;
    args: Record<string, unknown>;
    agentId?: string | null;
    durationMs: number | null;
    outcome: 'success' | 'error' | 'rejected';
  }): void {
    if (!this.opts.auditStore) return;
    this.opts.auditStore.insert({
      serverId: details.serverId,
      serverName: details.serverName,
      toolName: details.toolName,
      argsHash: hashMcpArgs(details.args),
      argsPreview: redactMcpArgsPreview(details.args),
      agentId: details.agentId ?? null,
      durationMs: details.durationMs,
      outcome: details.outcome,
    });
  }

  getEnabledTools(): McpToolDef[] {
    const tools: McpToolDef[] = [];
    for (const runtime of this.runtimes.values()) {
      if (runtime.status === 'running' && !runtime.config.id.startsWith('__test__')) {
        tools.push(...runtime.tools);
      }
    }
    return tools;
  }

  getToolDef(namespacedName: string): McpToolDef | undefined {
    return this.toolsByNamespacedName.get(namespacedName);
  }

  getServerConfig(serverId: string): MCPServerConfig | undefined {
    return this.runtimes.get(serverId)?.config;
  }

  listRuntimeIds(): string[] {
    return [...this.runtimes.keys()];
  }

  async syncServers(configs: MCPServerConfig[]): Promise<void> {
    const enabled = configs.filter((c) => c.enabled);
    const enabledIds = new Set(enabled.map((c) => c.id));
    const currentIds = [...this.runtimes.keys()].filter((id) => !id.startsWith('__test__'));

    for (const id of currentIds) {
      if (!enabledIds.has(id)) {
        await this.stopServer(id);
      }
    }

    for (const cfg of enabled) {
      const existing = this.runtimes.get(cfg.id);
      if (!existing) {
        await this.startServer(cfg);
        continue;
      }
      const changed =
        existing.config.command !== cfg.command ||
        existing.config.name !== cfg.name ||
        JSON.stringify(existing.config.args) !== JSON.stringify(cfg.args) ||
        JSON.stringify(existing.config.env) !== JSON.stringify(cfg.env) ||
        existing.config.enabled !== cfg.enabled ||
        existing.config.workspacePath !== cfg.workspacePath ||
        existing.config.configSource !== cfg.configSource ||
        existing.config.trustLevel !== cfg.trustLevel ||
        existing.config.timeoutMs !== cfg.timeoutMs;
      if (changed) {
        await this.restartServer(cfg);
      }
    }
  }

  async stopAll(timeoutMs = 3000): Promise<void> {
    const ids = [...this.runtimes.keys()];
    await Promise.allSettled(
      ids.map((id) =>
        Promise.race([
          this.stopServer(id),
          new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
        ]),
      ),
    );
  }

  private publishState(): void {
    const mcp: Record<string, McpServerRuntimeState> = {};
    for (const [id, runtime] of this.runtimes) {
      if (id.startsWith('__test__')) continue;
      mcp[id] = {
        id,
        status: runtime.status,
        tools: runtime.tools,
        lastError: runtime.lastError,
        restartCount: runtime.restartCount,
        startedAt: runtime.startedAt,
      };
    }
    this.opts.kartonService.setState((draft) => {
      draft.mcp = mcp;
    });
  }
}

/** Exported for tests — matches server slug used in namespaced tool names. */
export { slugifyMcpName };
