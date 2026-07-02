import { cn } from '../../lib/utils';

const ROLE_STYLES: Record<string, string> = {
  read: 'bg-nexus-blue/10 text-nexus-blue border-nexus-blue/20',
  compose: 'bg-nexus-purple/10 text-nexus-purple border-nexus-purple/20',
  meeting: 'bg-nexus-amber/10 text-nexus-amber border-nexus-amber/20',
  custom: 'bg-bg-overlay text-fg-secondary border-border-subtle',
};

export function AgentRoleBadge({ role }: { role: string }) {
  return (
    <span
      className={cn(
        'inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium capitalize border',
        ROLE_STYLES[role] ?? ROLE_STYLES.custom,
      )}
    >
      {role}
    </span>
  );
}
