import type { NexusAppSettingsState } from '@nexus/shared-types';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { SettingsCard, SettingsField, SettingsPage } from './settings-primitives';

export function RulesMemorySection() {
  const settings = useKartonState((s) => s.settings);
  const { settings: settingsRpc } = useKartonProcedure();

  const update = (partial: Partial<NexusAppSettingsState>) => {
    void settingsRpc.update(partial);
  };

  return (
    <SettingsPage
      title="Rules & Memory"
      description="Custom instructions and persistent memory injected into every conversation."
    >
      <SettingsCard>
        <SettingsField
          label="Workspace Rules"
          hint="Project-wide rules the agent should always follow."
        >
          <textarea
            value={settings.workspaceRules}
            onChange={(e) => update({ workspaceRules: e.target.value })}
            rows={6}
            placeholder="e.g. Always use TypeScript strict mode. Prefer functional components."
            className="w-full resize-y rounded-lg border border-border-subtle bg-bg-base px-2.5 py-2 font-mono text-[12px] leading-relaxed text-fg-primary placeholder:text-fg-tertiary outline-none focus:border-nexus-blue/40 focus:ring-2 focus:ring-nexus-blue/10 titlebar-no-drag"
          />
        </SettingsField>
      </SettingsCard>

      <SettingsCard>
        <SettingsField
          label="User Memory"
          hint="Facts about you or your preferences the agent should remember."
        >
          <textarea
            value={settings.userMemory}
            onChange={(e) => update({ userMemory: e.target.value })}
            rows={5}
            placeholder="e.g. I prefer concise answers. My main language is TypeScript."
            className="w-full resize-y rounded-lg border border-border-subtle bg-bg-base px-2.5 py-2 font-mono text-[12px] leading-relaxed text-fg-primary placeholder:text-fg-tertiary outline-none focus:border-nexus-blue/40 focus:ring-2 focus:ring-nexus-blue/10 titlebar-no-drag"
          />
        </SettingsField>
      </SettingsCard>
    </SettingsPage>
  );
}
