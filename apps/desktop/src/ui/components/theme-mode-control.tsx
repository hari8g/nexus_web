import { Laptop, Moon, Sun } from 'lucide-react';
import type { ThemeMode } from './theme-provider';
import { cn } from '../lib/utils';

const MODES: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Laptop },
];

export function ThemeModeControl({
  value,
  onChange,
  compact = false,
  className = '',
}: {
  value: ThemeMode;
  onChange: (mode: ThemeMode) => void;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'inline-flex items-center rounded-lg border border-border-subtle bg-bg-elevated/80 p-0.5 titlebar-no-drag',
        className,
      )}
      role="radiogroup"
      aria-label="Theme"
    >
      {MODES.map(({ id, label, icon: Icon }) => {
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            title={label}
            onClick={() => onChange(id)}
            className={cn(
              'inline-flex items-center justify-center rounded-md transition-colors',
              compact ? 'h-7 w-7' : 'gap-1.5 px-2.5 py-1.5 text-[11px] font-medium',
              active
                ? 'bg-bg-base text-fg-primary shadow-sm ring-1 ring-border-subtle/80'
                : 'text-fg-tertiary hover:bg-bg-overlay/60 hover:text-fg-secondary',
            )}
          >
            <Icon size={compact ? 14 : 13} strokeWidth={1.75} />
            {!compact && <span>{label}</span>}
          </button>
        );
      })}
    </div>
  );
}
