import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { MCPServerConfig } from '@nexus/shared-types';
import { Plus, Trash2 } from 'lucide-react';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { Button } from '../../components/ui/button';
import {
  SettingsCard,
  SettingsField,
  SettingsGroup,
  SettingsPage,
  settingsMonoInputClass,
} from './settings-primitives';

export function MCPSection() {
  const mcpServers = useKartonState((s) => s.settings.mcpServers);
  const { settings: settingsRpc } = useKartonProcedure();
  const [editingId, setEditingId] = useState<string | null>(null);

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
    };
    void updateServers([...mcpServers, next]);
    setEditingId(id);
  };

  const handleDelete = (id: string) => {
    if (!window.confirm('Remove this MCP server?')) return;
    void updateServers(mcpServers.filter((s) => s.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const handleUpdate = (id: string, patch: Partial<MCPServerConfig>) => {
    void updateServers(mcpServers.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  return (
    <SettingsPage
      title="MCP Servers"
      description="Model Context Protocol servers extend the agent with external tools."
      action={
        <Button variant="secondary" size="sm" className="h-7 gap-1 px-2 text-[11px]" onClick={handleAdd}>
          <Plus size={12} />
          Add
        </Button>
      }
    >
      {mcpServers.length === 0 ? (
        <SettingsCard>
          <p className="text-[12px] text-fg-tertiary">No MCP servers configured yet.</p>
        </SettingsCard>
      ) : (
        <SettingsGroup title={`${mcpServers.length} server${mcpServers.length === 1 ? '' : 's'}`}>
          {mcpServers.map((server) => (
            <SettingsCard key={server.id} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={server.name}
                  onChange={(e) => handleUpdate(server.id, { name: e.target.value })}
                  className="flex-1 rounded-lg border border-border-subtle bg-bg-base px-2 py-1 text-[13px] text-fg-primary outline-none focus:border-nexus-blue/40 titlebar-no-drag"
                />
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
            </SettingsCard>
          ))}
        </SettingsGroup>
      )}
    </SettingsPage>
  );
}
