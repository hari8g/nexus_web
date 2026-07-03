import type { NexusAppSettingsState } from '@nexus/shared-types';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { SettingToggle } from './setting-controls';
import {
  SettingsCard,
  SettingsField,
  SettingsGroup,
  SettingsPage,
  settingsMonoInputClass,
} from './settings-primitives';

export function NetworkSection() {
  const network = useKartonState((s) => s.settings.network);
  const { settings: settingsRpc } = useKartonProcedure();

  const updateNetwork = (partial: Partial<NexusAppSettingsState['network']>) => {
    void settingsRpc.update({ network: { ...network, ...partial } });
  };

  return (
    <SettingsPage
      title="Network"
      description="Proxy and TLS settings applied to MCP child processes."
    >
      <SettingsGroup title="Proxy">
        <SettingsCard className="space-y-2.5">
          <SettingsField label="HTTP proxy">
            <input
              type="text"
              value={network.httpProxy}
              onChange={(e) => updateNetwork({ httpProxy: e.target.value })}
              placeholder="http://proxy.example.com:8080"
              className={settingsMonoInputClass}
            />
          </SettingsField>
          <SettingsField label="HTTPS proxy">
            <input
              type="text"
              value={network.httpsProxy}
              onChange={(e) => updateNetwork({ httpsProxy: e.target.value })}
              placeholder="http://proxy.example.com:8080"
              className={settingsMonoInputClass}
            />
          </SettingsField>
          <SettingsField label="NO_PROXY">
            <input
              type="text"
              value={network.noProxy}
              onChange={(e) => updateNetwork({ noProxy: e.target.value })}
              placeholder="localhost,127.0.0.1,.corp"
              className={settingsMonoInputClass}
            />
          </SettingsField>
        </SettingsCard>
      </SettingsGroup>

      <SettingsGroup title="TLS">
        <SettingsCard className="space-y-2.5">
          <SettingsField label="Extra CA certificate path">
            <input
              type="text"
              value={network.extraCaCertPath}
              onChange={(e) => updateNetwork({ extraCaCertPath: e.target.value })}
              placeholder="/path/to/corporate-ca.pem"
              className={settingsMonoInputClass}
            />
          </SettingsField>
        </SettingsCard>
      </SettingsGroup>

      <SettingsGroup title="MCP">
        <SettingsCard>
          <SettingToggle
            label="Offline server resolution (no npx)"
            description="Block npx-based MCP servers and install presets into local app data instead."
            value={network.mcpOfflineResolution}
            onChange={(v) => updateNetwork({ mcpOfflineResolution: v })}
          />
        </SettingsCard>
      </SettingsGroup>
    </SettingsPage>
  );
}
