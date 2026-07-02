import { useState } from 'react';
import { useKartonState } from '../hooks/use-karton';
import {
  isOnboardingComplete,
  markOnboardingComplete,
} from '../lib/onboarding-storage';
import { Onboarding } from './onboarding/onboarding';
import { NexusDeskShell } from './nexusdesk/nexusdesk-shell';

export function AppShell() {
  const settings = useKartonState((s) => s.settings);
  const [onboardingDone, setOnboardingDone] = useState(isOnboardingComplete);

  const hasAnyProvider = Object.values(settings.settingsOfProvider).some(
    (p) => p?._didFillInProviderSettings === true,
  );

  if (!onboardingDone) {
    return (
      <Onboarding
        initialStep={hasAnyProvider ? 'workspace' : 'welcome'}
        onComplete={() => {
          markOnboardingComplete();
          setOnboardingDone(true);
        }}
      />
    );
  }

  if (!hasAnyProvider) {
    return (
      <Onboarding
        onComplete={() => {
          markOnboardingComplete();
          setOnboardingDone(true);
        }}
      />
    );
  }

  return <NexusDeskShell />;
}
