import type { ThemeMode } from '../components/theme-provider';

const THEME_MODE_KEY = 'nexus:theme-mode';

const isThemeMode = (value: string | null): value is ThemeMode =>
  value === 'light' || value === 'dark' || value === 'system';

export function getStoredThemeMode(): ThemeMode | null {
  try {
    const stored = localStorage.getItem(THEME_MODE_KEY);
    if (isThemeMode(stored)) return stored;
    return null;
  } catch {
    return null;
  }
}

export function persistThemeMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(THEME_MODE_KEY, mode);
  } catch {
    // ignore storage failures
  }
}
