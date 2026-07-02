const ONBOARDING_COMPLETE_KEY = 'nexus:onboarding-complete';

export function isOnboardingComplete(): boolean {
  try {
    if (localStorage.getItem(ONBOARDING_COMPLETE_KEY) === '1') return true;
    return localStorage.getItem('trove:onboarding-complete') === '1';
  } catch {
    return false;
  }
}

export function markOnboardingComplete(): void {
  try {
    localStorage.setItem(ONBOARDING_COMPLETE_KEY, '1');
  } catch {
    // ignore storage failures
  }
}
