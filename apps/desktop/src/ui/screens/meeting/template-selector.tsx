import { SettingsField } from '../settings/settings-primitives';

export type MeetingTemplate = 'enterprise' | 'standup' | 'decision-log' | 'custom';

const TEMPLATES: { id: MeetingTemplate; label: string; description: string }[] = [
  { id: 'enterprise', label: 'Enterprise', description: 'Formal minutes with executive summary' },
  { id: 'standup', label: 'Standup', description: 'Quick sync format with blockers' },
  { id: 'decision-log', label: 'Decision Log', description: 'Focus on decisions and rationale' },
  { id: 'custom', label: 'Custom', description: 'Use your own template instructions' },
];

export function TemplateSelector({
  selected,
  onChange,
  customTemplate,
  onCustomTemplateChange,
}: {
  selected: MeetingTemplate;
  onChange: (template: MeetingTemplate) => void;
  customTemplate: string;
  onCustomTemplateChange: (value: string) => void;
}) {
  return (
    <div className="space-y-3">
      <SettingsField label="Template" hint="Choose the output format for generated minutes.">
        <div className="space-y-1.5">
          {TEMPLATES.map((t) => (
            <label
              key={t.id}
              className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 transition-colors titlebar-no-drag ${
                selected === t.id
                  ? 'border-nexus-blue/40 bg-nexus-blue/5'
                  : 'border-border-subtle hover:bg-bg-overlay/60'
              }`}
            >
              <input
                type="radio"
                name="meeting-template"
                value={t.id}
                checked={selected === t.id}
                onChange={() => onChange(t.id)}
                className="mt-0.5 accent-nexus-blue"
              />
              <div className="min-w-0">
                <div className="text-[12px] font-medium text-fg-primary">{t.label}</div>
                <div className="text-[11px] text-fg-tertiary">{t.description}</div>
              </div>
            </label>
          ))}
        </div>
      </SettingsField>

      {selected === 'custom' && (
        <SettingsField label="Custom template" hint="Instructions appended to the generation prompt.">
          <textarea
            value={customTemplate}
            onChange={(e) => onCustomTemplateChange(e.target.value)}
            rows={4}
            placeholder="Describe the sections and tone you want…"
            className="w-full resize-y rounded-lg border border-border-subtle bg-bg-base px-2.5 py-2 font-mono text-[12px] leading-relaxed text-fg-primary placeholder:text-fg-tertiary outline-none focus:border-nexus-blue/40 focus:ring-2 focus:ring-nexus-blue/10 titlebar-no-drag"
          />
        </SettingsField>
      )}
    </div>
  );
}
