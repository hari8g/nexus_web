import { defaultNexusDeskSettingsExtensions } from '@nexus/shared-types';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { NumberSetting, SettingToggle } from './setting-controls';
import { SettingsCard, SettingsField, SettingsPage } from './settings-primitives';

export function NexusDeskSettingsSection() {
  const settings = useKartonState((s) => s.settings);
  const { settings: settingsRpc, ui } = useKartonProcedure();

  const update = (partial: Record<string, unknown>) => {
    void settingsRpc.update(partial);
  };

  const enablePersistentMemory =
    settings.enablePersistentMemory ?? defaultNexusDeskSettingsExtensions.enablePersistentMemory;
  const memoryRetentionDays =
    settings.memoryRetentionDays ?? defaultNexusDeskSettingsExtensions.memoryRetentionDays;
  const enableContextAgents =
    settings.enableContextAgents ?? defaultNexusDeskSettingsExtensions.enableContextAgents;
  const attachmentMaxMB =
    settings.attachmentMaxMB ?? defaultNexusDeskSettingsExtensions.attachmentMaxMB;

  const meetingModelLabel = settings.meetingMinutesModel
    ? `${settings.meetingMinutesModel.providerName} / ${settings.meetingMinutesModel.modelName}`
    : 'Same as chat model';

  return (
    <SettingsPage
      title="NexusDesk"
      description="Memory, context agents, attachments, and meeting agent settings."
    >
      <SettingsCard className="flex justify-end">
        <button
          type="button"
          onClick={() => void ui.setRulesEditorOpen(true)}
          className="rounded-lg border border-border-subtle bg-bg-elevated px-3 py-1.5 text-[12px] font-medium text-fg-secondary transition-colors hover:bg-bg-overlay hover:text-fg-primary"
        >
          Edit Workspace Rules
        </button>
      </SettingsCard>

      <SettingsCard className="space-y-3">
        <SettingToggle
          label="Persistent memory"
          description="Store and refresh workspace memory summaries across sessions"
          value={enablePersistentMemory}
          onChange={(v) => update({ enablePersistentMemory: v })}
        />
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[13px] text-fg-primary">Memory retention</div>
              <div className="mt-0.5 text-[11px] leading-snug text-fg-tertiary">
                Days to keep workspace memory before refresh ({memoryRetentionDays} days)
              </div>
            </div>
          </div>
          <input
            type="range"
            min={7}
            max={90}
            step={1}
            value={memoryRetentionDays}
            onChange={(e) => update({ memoryRetentionDays: Number.parseInt(e.target.value, 10) })}
            className="w-full accent-nexus-blue titlebar-no-drag"
          />
        </div>
        <SettingToggle
          label="Context agents"
          description="Enable read, compose, and meeting context agents per workspace"
          value={enableContextAgents}
          onChange={(v) => update({ enableContextAgents: v })}
        />
      </SettingsCard>

      <SettingsCard className="space-y-2.5">
        <NumberSetting
          label="Attachment max size (MB)"
          description="Maximum file size for chat attachments"
          min={1}
          max={200}
          value={attachmentMaxMB}
          onChange={(v) => update({ attachmentMaxMB: v })}
        />
      </SettingsCard>

      <SettingsCard>
        <SettingsField
          label="Meeting minutes model"
          hint="Model used for meeting minutes generation. Configure in Models & Providers if unset."
        >
          <p className="rounded-lg border border-border-subtle bg-bg-base px-2.5 py-2 text-[12px] text-fg-secondary">
            {meetingModelLabel}
          </p>
          <p className="mt-1.5 text-[11px] text-fg-tertiary">
            Set <code className="font-mono">meetingMinutesModel</code> via settings API to use a
            dedicated model. When unset, the chat model is used.
          </p>
        </SettingsField>
      </SettingsCard>
    </SettingsPage>
  );
}
