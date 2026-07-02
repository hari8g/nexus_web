import type { ReactNode } from 'react';

export function SettingsPage({
  title,
  description,
  action,
  className = '',
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`mx-auto w-full max-w-2xl space-y-3 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold tracking-tight text-fg-primary">{title}</h2>
          {description && (
            <p className="mt-0.5 text-[12px] leading-snug text-fg-tertiary">{description}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

export function SettingsCard({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-border-subtle/80 bg-bg-elevated/50 px-3.5 py-3 backdrop-blur-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function SettingsGroup({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      {title && (
        <p className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-tertiary">
          {title}
        </p>
      )}
      <div className="space-y-2">{children}</div>
    </div>
  );
}

export function SettingsField({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-[12px] font-medium text-fg-secondary">{label}</label>
      {hint && <p className="text-[11px] leading-snug text-fg-tertiary">{hint}</p>}
      {children}
    </div>
  );
}

export const settingsInputClass =
  'w-full rounded-lg border border-border-subtle bg-bg-base px-2.5 py-1.5 text-[13px] text-fg-primary outline-none transition-colors placeholder:text-fg-tertiary focus:border-nexus-blue/40 focus:ring-2 focus:ring-nexus-blue/10 titlebar-no-drag';

export const settingsMonoInputClass = `${settingsInputClass} font-mono text-[12px]`;

export const settingsSelectClass = settingsInputClass;
