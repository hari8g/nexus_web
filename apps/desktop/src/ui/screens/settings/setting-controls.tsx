export function SettingToggle({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3 titlebar-no-drag">
      <div className="min-w-0">
        <div className="text-[13px] text-fg-primary">{label}</div>
        {description && (
          <div className="mt-0.5 text-[11px] leading-snug text-fg-tertiary">{description}</div>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        onClick={() => onChange(!value)}
        className={`relative mt-0.5 inline-flex h-[18px] w-8 flex-none rounded-full transition-colors ${
          value ? 'bg-nexus-blue' : 'border border-border-subtle bg-bg-overlay'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${
            value ? 'translate-x-3.5' : ''
          }`}
        />
      </button>
    </label>
  );
}

export function NumberSetting({
  label,
  description,
  min,
  max,
  value,
  onChange,
}: {
  label: string;
  description?: string;
  min: number;
  max: number;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="text-[13px] text-fg-primary">{label}</div>
        {description && (
          <div className="mt-0.5 text-[11px] leading-snug text-fg-tertiary">{description}</div>
        )}
      </div>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number.parseInt(e.target.value, 10) || min)}
        className="w-14 rounded-lg border border-border-subtle bg-bg-base px-2 py-1 text-center text-[12px] text-fg-primary outline-none focus:border-nexus-blue/40 titlebar-no-drag"
      />
    </div>
  );
}
