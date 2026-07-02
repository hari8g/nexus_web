import { Compass } from 'lucide-react';
import { MpsLogo } from '../../components/mps-logo';
import { isElectron } from '../../hooks/use-karton';
import { useLayout } from '../../lib/layout-context';
import { ONBOARDING_FEATURES } from '../onboarding/onboarding-features';
import { OnboardingFeaturesGrid } from '../onboarding/onboarding-features-grid';
import { FEATURE_TOUR_STEPS } from '../onboarding/feature-tour-steps';
import { SettingsCard, SettingsGroup, SettingsPage } from './settings-primitives';

export function AboutSection() {
  const version = isElectron() ? window.electron.getAppVersion() : 'dev';
  const platform = isElectron() ? window.electron.platform : 'browser';
  const { openFeatureTour } = useLayout();

  return (
    <SettingsPage
      title="About NexusDesk"
      description="Your AI-powered coding workspace."
      className="pb-10"
    >
      <SettingsCard>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-border-subtle/80">
            <MpsLogo size="md" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-fg-primary">NexusDesk</p>
            <p className="text-[11px] text-fg-tertiary">Local-first agent IDE</p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border-subtle/80 pt-3">
          <div className="rounded-lg bg-bg-base/70 px-2.5 py-2">
            <p className="text-[10px] font-medium uppercase tracking-wider text-fg-tertiary">
              Version
            </p>
            <p className="mt-0.5 font-mono text-[12px] font-medium text-fg-primary">{version}</p>
          </div>
          <div className="rounded-lg bg-bg-base/70 px-2.5 py-2">
            <p className="text-[10px] font-medium uppercase tracking-wider text-fg-tertiary">
              Platform
            </p>
            <p className="mt-0.5 font-mono text-[12px] font-medium text-fg-primary">{platform}</p>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard>
        <button
          type="button"
          onClick={openFeatureTour}
          className="flex w-full items-center gap-3 rounded-lg border border-border-subtle/80 bg-bg-base/70 px-3 py-2.5 text-left transition-colors hover:border-nexus-blue/30 hover:bg-nexus-blue/5 titlebar-no-drag"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-nexus-blue/15 to-nexus-purple/10 ring-1 ring-border-subtle/80">
            <Compass size={18} className="text-nexus-blue" strokeWidth={1.75} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-medium text-fg-primary">Onboarding screen</span>
            <span className="mt-0.5 block text-[11px] text-fg-tertiary">
              Interactive tour of NexusDesk&apos;s UI — {FEATURE_TOUR_STEPS.length} steps covering agents,
              chat, preview, and more.
            </span>
          </span>
        </button>
      </SettingsCard>

      <SettingsGroup title="Features in NexusDesk">
        <SettingsCard className="!px-3 !py-3">
          <OnboardingFeaturesGrid features={ONBOARDING_FEATURES} variant="list" />
        </SettingsCard>
      </SettingsGroup>
    </SettingsPage>
  );
}
