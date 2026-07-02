import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import { KartonProvider, useKartonProcedure, useKartonState } from '../hooks/use-karton';
import { getStoredThemeMode, persistThemeMode } from '../lib/theme-storage';
import { ThemeProvider, useThemeModeFromKarton } from './theme-provider';

function ThemeKartonSync() {
  const themeMode = useKartonState((s) => s.ui.themeMode);
  const { ui } = useKartonProcedure();
  const hydrated = useRef(false);
  useThemeModeFromKarton(themeMode);

  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    const stored = getStoredThemeMode();
    if (stored) {
      void ui.setThemeMode(stored);
    }
  }, [ui]);

  useEffect(() => {
    persistThemeMode(themeMode);
  }, [themeMode]);

  return null;
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <div className="flex h-full min-h-0 flex-1 flex-col">
        <KartonProvider>
          <ThemeKartonSync />
          {children}
        </KartonProvider>
      </div>
    </ThemeProvider>
  );
}
