import type { OnboardingFeature } from './onboarding-features';

export function OnboardingFeaturesGrid({
  features,
  compact = false,
  variant = 'grid',
}: {
  features: OnboardingFeature[];
  compact?: boolean;
  /** Single-column list — easier to read in Settings → About */
  variant?: 'grid' | 'list';
}) {
  const isList = variant === 'list';

  return (
    <div
      className={
        compact
          ? 'grid grid-cols-2 gap-2'
          : isList
            ? 'flex flex-col gap-2'
            : 'grid gap-2 sm:grid-cols-2'
      }
    >
      {features.map((feature, index) => {
        const Icon = feature.icon;
        return (
          <div
            key={feature.id}
            className={`flex gap-2.5 rounded-lg border border-border-subtle/80 bg-bg-base/70 ${
              compact ? 'px-2.5 py-2' : isList ? 'px-3.5 py-3' : 'px-3 py-2.5'
            }`}
          >
            {isList && (
              <span className="flex h-8 w-5 shrink-0 items-start pt-0.5 text-[11px] font-semibold tabular-nums text-fg-tertiary">
                {index + 1}
              </span>
            )}
            <span
              className={`flex shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-nexus-blue/10 to-nexus-purple/5 ring-1 ring-border-subtle/60 ${
                compact ? 'h-7 w-7' : 'h-8 w-8'
              }`}
            >
              <Icon
                size={compact ? 14 : 15}
                className="text-nexus-blue"
                strokeWidth={1.75}
              />
            </span>
            <span className="min-w-0 flex-1 text-left">
              <span
                className={`block font-medium text-fg-primary ${
                  compact ? 'text-[11px] leading-tight' : isList ? 'text-[13px]' : 'text-[12px]'
                }`}
              >
                {feature.title}
              </span>
              <span
                className={`mt-0.5 block leading-snug text-fg-secondary ${
                  compact ? 'text-[10px] line-clamp-2' : isList ? 'text-[12px]' : 'text-[11px]'
                }`}
              >
                {feature.description}
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
}
