import { SettingsField } from '../settings/settings-primitives';

export function TranscriptInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <SettingsField
      label="Transcript"
      hint="Paste your meeting transcript. Speaker labels help but are optional."
    >
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={12}
        placeholder="Paste transcript here…"
        className="w-full resize-y rounded-lg border border-border-subtle bg-bg-base px-2.5 py-2 text-[12px] leading-relaxed text-fg-primary placeholder:text-fg-tertiary outline-none focus:border-nexus-blue/40 focus:ring-2 focus:ring-nexus-blue/10 titlebar-no-drag"
      />
    </SettingsField>
  );
}
