import type { ChatMode } from '@nexus/shared-types';
import { cn } from '../lib/utils';

/** User-facing Chat / Build toggle (maps to gather / agent internally). */
export function ModeToggle({
  mode,
  disabled,
  onChange,
}: {
  mode: ChatMode;
  disabled?: boolean;
  onChange: (mode: 'gather' | 'agent') => void;
}) {
  const isBuild = mode === 'agent';
  const isChat = mode === 'gather' || mode === 'normal';

  return (
    <div
      className={cn(
        'inline-flex rounded-lg border border-border-subtle bg-bg-base p-0.5',
        disabled && 'opacity-50',
      )}
      role="group"
      aria-label="Chat mode"
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange('gather')}
        className={cn(
          'rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors',
          isChat
            ? 'bg-nexus-blue/15 text-nexus-blue'
            : 'text-fg-tertiary hover:text-fg-secondary',
        )}
      >
        Chat
      </button>
      <button
        type="button"
        disabled={disabled || mode === 'normal'}
        title={mode === 'normal' ? 'Connect a workspace to use Build mode' : undefined}
        onClick={() => onChange('agent')}
        className={cn(
          'rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors',
          isBuild
            ? 'bg-nexus-amber/15 text-nexus-amber'
            : 'text-fg-tertiary hover:text-fg-secondary',
        )}
      >
        Build
      </button>
    </div>
  );
}
