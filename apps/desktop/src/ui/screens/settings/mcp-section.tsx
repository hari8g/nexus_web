import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { MCPServerConfig, McpTrustLevel } from '@nexus/shared-types';
import { ChevronDown, ChevronRight, Download, Plus, ScrollText, Trash2, Zap } from 'lucide-react';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { Button } from '../../components/ui/button';
import {
  SettingsCard,
  SettingsField,
  SettingsGroup,
  SettingsPage,
  settingsMonoInputClass,
} from './settings-primitives';
import { MCP_PRESETS_UI } from './mcp-presets';

const TRUST_OPTIONS: { value: McpTrustLevel; label: string; hint: string }[] = [
  { value: 'always_ask', label: 'Always ask', hint: 'Prompt before every MCP tool call' },
  {
    value: 'auto_readonly',
    label: 'Auto-approve read-only',
    hint: 'Skip approval only when the tool has readOnlyHint',
  },
  { value: 'auto_all', label: 'Auto-approve all', hint: 'Never prompt for this server' },
];

export function MCPSection() {
  const mcpServers = useKartonState((s) => s.settings.mcpServers);
  const mcpRuntime = useKartonState((s) => s.mcp);
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const { settings: settingsRpc, mcp: mcpRpc } = useKartonProcedure();
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [presetBusy, setPresetBusy] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [logsServerId, setLogsServerId] = useState<string | null>(null);
  const [logsLines, setLogsLines] = useState<string[]>([]);
  const [testStatus, setTestStatus] = useState<Record<string, string>>({});

  const updateServers = async (servers: MCPServerConfig[]) => {
    await settingsRpc.update({ mcpServers: servers });
  };

  const handleAdd = () => {
    const id = uuidv4();
    const next: MCPServerConfig = {
      id,
      name: 'New MCP Server',
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-filesystem', '.'],
      env: {},
      enabled: true,
      trustLevel: 'always_ask',
      configSource: 'settings',
    };
    void updateServers([...mcpServers, next]);
    setExpandedId(id);
  };

  const handleDelete = (id: string) => {
    if (!window.confirm('Remove this MCP server?')) return;
    void updateServers(mcpServers.filter((s) => s.id !== id));
    if (expandedId === id) setExpandedId(null);
    if (logsServerId === id) setLogsServerId(null);
  };

  const handleUpdate = (id: string, patch: Partial<MCPServerConfig>) => {
    void updateServers(mcpServers.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handleImport = async () => {
    setImportStatus(null);
    try {
      const result = await settingsRpc.importMcpConfig();
      if (result.imported === 0 && result.skipped === 0) return;
      setImportStatus(
        `Imported ${result.imported} server(s)` +
          (result.skipped > 0 ? `, skipped ${result.skipped} duplicate(s)` : '') +
          '. Enable each server after review.',
      );
    } catch (err) {
      setImportStatus(err instanceof Error ? err.message : String(err));
    }
  };

  const handleEnablePreset = async (presetId: string, needsFilesystemRoots?: boolean) => {
    setPresetBusy(presetId);
    try {
      let filesystemRoots: string[] | undefined;
      if (needsFilesystemRoots) {
        const defaultRoot = workspaceMounts[0]?.rootPath ?? '.';
        const input = window.prompt(
          'Filesystem root path (absolute). Separate multiple with commas.',
          defaultRoot,
        );
        if (!input?.trim()) {
          setPresetBusy(null);
          return;
        }
        filesystemRoots = input
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean);
      }
      const config = await settingsRpc.resolveMcpPreset(presetId, { filesystemRoots });
      const existing = mcpServers.find(
        (s) => s.presetId === presetId || s.name.toLowerCase() === config.name.toLowerCase(),
      );
      if (existing) {
        await updateServers(
          mcpServers.map((s) =>
            s.id === existing.id ? { ...config, id: existing.id, enabled: true } : s,
          ),
        );
      } else {
        await updateServers([...mcpServers, config]);
      }
    } catch (err) {
      window.alert(err instanceof Error ? err.message : String(err));
    } finally {
      setPresetBusy(null);
    }
  };

  const handleTest = async (server: MCPServerConfig) => {
    setTestStatus((prev) => ({ ...prev, [server.id]: 'Testing…' }));
    try {
      const result = await mcpRpc.testServer(server);
      setTestStatus((prev) => ({
        ...prev,
        [server.id]: result.ok
          ? `OK — ${result.toolCount ?? 0} tool(s)`
          : `Failed: ${result.error ?? 'unknown error'}`,
      }));
    } catch (err) {
      setTestStatus((prev) => ({
        ...prev,
        [server.id]: err instanceof Error ? err.message : String(err),
      }));
    }
  };

  const handleShowLogs = async (serverId: string) => {
    setLogsServerId(serverId);
    try {
      const lines = await mcpRpc.getServerLogs(serverId);
      setLogsLines(lines);
    } catch (err) {
      setLogsLines([err instanceof Error ? err.message : String(err)]);
    }
  };

  const statusDotClass = (serverId: string, enabled: boolean): string => {
    if (!enabled) return 'bg-fg-tertiary/40';
    const status = mcpRuntime[serverId]?.status;
    if (status === 'running') return 'bg-nexus-green';
    if (status === 'error') return 'bg-nexus-red';
    if (status === 'starting') return 'bg-amber-400';
    return 'bg-fg-tertiary/40';
  };

  const sourceLabel = (server: MCPServerConfig): string | null => {
    if (server.configSource === 'global') return 'global file';
    if (server.configSource === 'workspace') return 'workspace file';
    return null;
  };

  const updateEnv = (serverId: string, env: Record<string, string>) => {
    handleUpdate(serverId, { env });
  };

  return (
    <SettingsPage
      title="MCP Servers"
      description="Model Context Protocol servers extend the agent with external tools."
      action={
        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            className="h-7 gap-1 px-2 text-[11px]"
            onClick={() => void handleImport()}
          >
            <Download size={12} />
            Import…
          </Button>
          <Button variant="secondary" size="sm" className="h-7 gap-1 px-2 text-[11px]" onClick={handleAdd}>
            <Plus size={12} />
            Add
          </Button>
        </div>
      }
    >
      {importStatus && (
        <SettingsCard className="mb-3 text-[12px] text-fg-secondary">{importStatus}</SettingsCard>
      )}

      <SettingsGroup title="Presets">
        <div className="grid gap-2 sm:grid-cols-2">
          {MCP_PRESETS_UI.map((preset) => (
            <SettingsCard key={preset.id} className="flex flex-col gap-2">
              <div>
                <p className="text-[13px] font-medium text-fg-primary">{preset.name}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-fg-tertiary">
                  {preset.description}
                </p>
                {preset.envVarsNeeded && (
                  <p className="mt-1 text-[10px] text-fg-tertiary">
                    Needs: {preset.envVarsNeeded.join(', ')}
                  </p>
                )}
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="mt-auto h-7 w-fit px-2.5 text-[11px]"
                disabled={presetBusy === preset.id}
                onClick={() => void handleEnablePreset(preset.id, preset.needsFilesystemRoots)}
              >
                {presetBusy === preset.id ? 'Enabling…' : 'Enable'}
              </Button>
            </SettingsCard>
          ))}
        </div>
      </SettingsGroup>

      {mcpServers.length === 0 ? (
        <SettingsCard>
          <p className="text-[12px] text-fg-tertiary">No MCP servers configured yet.</p>
        </SettingsCard>
      ) : (
        <SettingsGroup title={`${mcpServers.length} server${mcpServers.length === 1 ? '' : 's'}`}>
          {mcpServers.map((server) => {
            const expanded = expandedId === server.id;
            const runtimeTools = mcpRuntime[server.id]?.tools ?? [];
            const envEntries = Object.entries(server.env ?? {});

            return (
              <SettingsCard key={server.id} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left titlebar-no-drag"
                    onClick={() => setExpandedId(expanded ? null : server.id)}
                  >
                    {expanded ? (
                      <ChevronDown size={14} className="shrink-0 text-fg-tertiary" />
                    ) : (
                      <ChevronRight size={14} className="shrink-0 text-fg-tertiary" />
                    )}
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${statusDotClass(server.id, server.enabled)}`}
                      title={
                        server.enabled ? (mcpRuntime[server.id]?.status ?? 'stopped') : 'disabled'
                      }
                    />
                    <span className="truncate text-[13px] font-medium text-fg-primary">
                      {server.name}
                    </span>
                  </button>
                  {sourceLabel(server) && (
                    <span className="shrink-0 text-[10px] text-fg-tertiary">{sourceLabel(server)}</span>
                  )}
                  <label className="flex shrink-0 items-center gap-1 text-[11px] text-fg-secondary">
                    <input
                      type="checkbox"
                      checked={server.enabled}
                      onChange={(e) => handleUpdate(server.id, { enabled: e.target.checked })}
                      className="titlebar-no-drag"
                    />
                    On
                  </label>
                  <button
                    type="button"
                    onClick={() => handleDelete(server.id)}
                    className="rounded-md p-1 text-fg-tertiary hover:bg-bg-overlay hover:text-nexus-red titlebar-no-drag"
                    title="Delete server"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                {mcpRuntime[server.id]?.lastError && (
                  <p className="text-[11px] text-nexus-red">{mcpRuntime[server.id]?.lastError}</p>
                )}

                {expanded && (
                  <div className="space-y-3 border-t border-border-subtle pt-3">
                    <SettingsField label="Display name">
                      <input
                        type="text"
                        value={server.name}
                        onChange={(e) => handleUpdate(server.id, { name: e.target.value })}
                        className={settingsMonoInputClass}
                      />
                    </SettingsField>

                    <SettingsField label="Trust level">
                      <select
                        value={server.trustLevel ?? 'always_ask'}
                        onChange={(e) =>
                          handleUpdate(server.id, {
                            trustLevel: e.target.value as McpTrustLevel,
                          })
                        }
                        className={settingsMonoInputClass}
                      >
                        {TRUST_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-[10px] text-fg-tertiary">
                        {
                          TRUST_OPTIONS.find((o) => o.value === (server.trustLevel ?? 'always_ask'))
                            ?.hint
                        }
                      </p>
                    </SettingsField>

                    <SettingsField label="Command">
                      <input
                        type="text"
                        value={server.command}
                        onChange={(e) => handleUpdate(server.id, { command: e.target.value })}
                        className={settingsMonoInputClass}
                      />
                    </SettingsField>

                    <SettingsField label="Args">
                      <input
                        type="text"
                        value={server.args.join(' ')}
                        onChange={(e) =>
                          handleUpdate(server.id, {
                            args: e.target.value.trim() ? e.target.value.trim().split(/\s+/) : [],
                          })
                        }
                        placeholder="space-separated"
                        className={settingsMonoInputClass}
                      />
                    </SettingsField>

                    <SettingsField label="Timeout (ms)">
                      <input
                        type="number"
                        min={1000}
                        step={1000}
                        value={server.timeoutMs ?? 60000}
                        onChange={(e) =>
                          handleUpdate(server.id, {
                            timeoutMs: Number.parseInt(e.target.value, 10) || 60000,
                          })
                        }
                        className={settingsMonoInputClass}
                      />
                    </SettingsField>

                    <SettingsField label="Environment variables">
                      <div className="space-y-1.5">
                        {envEntries.map(([key, value]) => (
                          <div key={key} className="flex gap-1.5">
                            <input
                              type="text"
                              value={key}
                              onChange={(e) => {
                                const next = { ...server.env };
                                delete next[key];
                                next[e.target.value] = value;
                                updateEnv(server.id, next);
                              }}
                              placeholder="KEY"
                              className={`${settingsMonoInputClass} flex-1`}
                            />
                            <input
                              type="text"
                              value={value}
                              onChange={(e) =>
                                updateEnv(server.id, { ...server.env, [key]: e.target.value })
                              }
                              placeholder="value"
                              className={`${settingsMonoInputClass} flex-[2]`}
                            />
                            <button
                              type="button"
                              className="rounded-md px-2 text-fg-tertiary hover:text-nexus-red titlebar-no-drag"
                              onClick={() => {
                                const next = { ...server.env };
                                delete next[key];
                                updateEnv(server.id, next);
                              }}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        <Button
                          variant="secondary"
                          size="sm"
                          className="h-7 px-2 text-[11px]"
                          onClick={() => updateEnv(server.id, { ...server.env, '': '' })}
                        >
                          Add variable
                        </Button>
                      </div>
                    </SettingsField>

                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="h-7 gap-1 px-2 text-[11px]"
                        onClick={() => void handleTest(server)}
                      >
                        <Zap size={12} />
                        Test
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="h-7 gap-1 px-2 text-[11px]"
                        onClick={() => void handleShowLogs(server.id)}
                      >
                        <ScrollText size={12} />
                        Logs
                      </Button>
                    </div>
                    {testStatus[server.id] && (
                      <p className="text-[11px] text-fg-secondary">{testStatus[server.id]}</p>
                    )}

                    <SettingsField
                      label={`Tools (${runtimeTools.length})`}
                      hint="Discovered from the running server"
                    >
                      {runtimeTools.length === 0 ? (
                        <p className="text-[11px] text-fg-tertiary">
                          {server.enabled ? 'No tools yet — server may still be starting.' : 'Enable the server to discover tools.'}
                        </p>
                      ) : (
                        <ul className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-border-subtle bg-bg-base p-2">
                          {runtimeTools.map((tool) => (
                            <li key={tool.namespacedName} className="text-[11px]">
                              <span className="font-mono text-fg-primary">{tool.name}</span>
                              {tool.readOnlyHint && (
                                <span className="ml-1.5 text-[10px] text-nexus-green">read-only</span>
                              )}
                              {tool.description && (
                                <p className="text-fg-tertiary">{tool.description}</p>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </SettingsField>
                  </div>
                )}
              </SettingsCard>
            );
          })}
        </SettingsGroup>
      )}

      {logsServerId && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="flex max-h-[70vh] w-full max-w-2xl flex-col rounded-xl border border-border-subtle bg-bg-elevated shadow-xl">
            <div className="flex items-center justify-between border-b border-border-subtle px-4 py-2.5">
              <h3 className="text-[13px] font-medium text-fg-primary">Server logs (stderr)</h3>
              <button
                type="button"
                className="text-[12px] text-fg-tertiary hover:text-fg-primary"
                onClick={() => setLogsServerId(null)}
              >
                Close
              </button>
            </div>
            <pre className="flex-1 overflow-auto p-4 font-mono text-[11px] leading-relaxed text-fg-secondary">
              {logsLines.length > 0 ? logsLines.join('\n') : 'No log lines captured yet.'}
            </pre>
            <div className="border-t border-border-subtle px-4 py-2">
              <Button
                variant="secondary"
                size="sm"
                className="h-7 text-[11px]"
                onClick={() => void handleShowLogs(logsServerId)}
              >
                Refresh
              </Button>
            </div>
          </div>
        </div>
      )}
    </SettingsPage>
  );
}
