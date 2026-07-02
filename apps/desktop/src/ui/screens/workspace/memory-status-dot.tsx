import { formatDistanceToNow } from 'date-fns';

export function MemoryStatusDot({ lastUpdated }: { lastUpdated: number }) {
  const ageMs = Date.now() - lastUpdated;
  const isStale = ageMs > 24 * 60 * 60 * 1000;

  return (
    <div
      title={`Memory last updated ${formatDistanceToNow(lastUpdated, { addSuffix: true })}`}
      className={`h-2 w-2 shrink-0 rounded-full ${isStale ? 'bg-nexus-amber' : 'bg-nexus-green'}`}
    />
  );
}
