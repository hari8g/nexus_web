import type { ActionItem } from '@nexus/shared-types';
import { cn } from '../../lib/utils';

const PRIORITY_STYLES = {
  high: 'bg-nexus-red/10 text-nexus-red border-nexus-red/30',
  medium: 'bg-nexus-amber/10 text-nexus-amber border-nexus-amber/30',
  low: 'bg-nexus-green/10 text-nexus-green border-nexus-green/30',
};

export function ActionItemsTable({ items }: { items: ActionItem[] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border-subtle">
      <table className="w-full text-sm">
        <thead className="border-b border-border-subtle bg-bg-surface">
          <tr>
            {['Owner', 'Action', 'Priority', 'Deadline'].map((h) => (
              <th key={h} className="px-3 py-2 text-left text-xs font-medium text-fg-tertiary">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item, i) => (
            <tr
              key={i}
              className={cn(
                'border-b border-border-subtle last:border-0',
                i % 2 === 0 ? 'bg-bg-base' : 'bg-bg-surface/50',
              )}
            >
              <td className="whitespace-nowrap px-3 py-2.5 font-medium text-fg-primary">
                {item.owner}
              </td>
              <td className="px-3 py-2.5 text-fg-secondary">{item.action}</td>
              <td className="px-3 py-2.5">
                <span
                  className={cn(
                    'inline-flex rounded-full border px-2 py-0.5 text-xs font-medium capitalize',
                    PRIORITY_STYLES[item.priority],
                  )}
                >
                  {item.priority}
                </span>
              </td>
              <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-fg-tertiary">
                {item.deadline ?? 'TBD'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
