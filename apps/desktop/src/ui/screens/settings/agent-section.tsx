import type { NexusAppSettingsState } from '@nexus/shared-types';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { NumberSetting, SettingToggle } from './setting-controls';
import {
  SettingsCard,
  SettingsGroup,
  SettingsPage,
  settingsMonoInputClass,
} from './settings-primitives';

export function AgentSection() {
  const settings = useKartonState((s) => s.settings);
  const { settings: settingsRpc } = useKartonProcedure();

  const update = (partial: Partial<NexusAppSettingsState>) => {
    void settingsRpc.update(partial);
  };

  return (
    <SettingsPage
      title="Agent Behavior"
      description="Configure the agent loop, token limits, and approval settings."
    >
      <SettingsCard className="space-y-3">
        <SettingToggle
          label="Agent Plan"
          description="Generate a plan before starting each task"
          value={settings.enableAgentPlan}
          onChange={(v) => update({ enableAgentPlan: v })}
        />
        <SettingToggle
          label="Prompt Caching"
          description="Cache stable system prompts for lower input usage"
          value={settings.enablePromptCache}
          onChange={(v) => update({ enablePromptCache: v })}
        />
        <SettingToggle
          label="Parallel Read Batching"
          description="Batch read-only tool calls in parallel passes"
          value={settings.enableParallelReadBatching}
          onChange={(v) => update({ enableParallelReadBatching: v })}
        />
        <SettingToggle
          label="Auto-context injection"
          description="Inject workspace memory, search hits, and rules before each user message"
          value={settings.enableAutoContext !== false}
          onChange={(v) => update({ enableAutoContext: v })}
        />
        <SettingToggle
          label="Conversation compaction"
          description="Summarize older turns when the thread exceeds ~60% of the model context window"
          value={settings.enableConversationCompaction === true}
          onChange={(v) => update({ enableConversationCompaction: v })}
        />
      </SettingsCard>

      <SettingsGroup title="Loop limits">
        <SettingsCard className="space-y-2.5">
          <NumberSetting
            label="Max iterations"
            description="Max agent turns per message"
            min={1}
            max={100}
            value={settings.maxAgentIterations}
            onChange={(v) => update({ maxAgentIterations: v })}
          />
          <NumberSetting
            label="Max read-only calls"
            description="Cap on read/search tool calls per run"
            min={1}
            max={50}
            value={settings.maxReadOnlyCalls}
            onChange={(v) => update({ maxReadOnlyCalls: v })}
          />
          <NumberSetting
            label="Max consecutive tool fails"
            description="Stop after N repeated tool errors"
            min={1}
            max={10}
            value={settings.maxConsecutiveToolFails}
            onChange={(v) => update({ maxConsecutiveToolFails: v })}
          />
        </SettingsCard>
      </SettingsGroup>

      <SettingsGroup title="Auto-approval">
        <SettingsCard className="space-y-3">
          <SettingToggle
            label="Auto-approve file edits"
            description="Skip confirmation for edit, rewrite, create, delete"
            value={settings.autoApproveEdits}
            onChange={(v) => update({ autoApproveEdits: v })}
          />
          <SettingToggle
            label="Auto-approve terminal commands"
            description="Skip confirmation for run_command and terminals"
            value={settings.autoApproveTerminal}
            onChange={(v) => update({ autoApproveTerminal: v })}
          />
          <SettingToggle
            label="Auto-approve MCP tools"
            description="Legacy override — approves all MCP tools regardless of per-server trust"
            value={settings.autoApproveMCP}
            onChange={(v) => update({ autoApproveMCP: v })}
          />
        </SettingsCard>
      </SettingsGroup>

      <SettingsCard>
        <label className="mb-1 block text-[12px] font-medium text-fg-secondary">
          Tavily API key
        </label>
        <p className="mb-1.5 text-[11px] text-fg-tertiary">Enables web search in agent tools.</p>
        <input
          type="password"
          value={settings.webSearchApiKey}
          onChange={(e) => update({ webSearchApiKey: e.target.value })}
          placeholder="tvly-..."
          className={settingsMonoInputClass}
        />
      </SettingsCard>
    </SettingsPage>
  );
}
