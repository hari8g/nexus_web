import { useCallback } from 'react';
import { useTheme, type ThemeMode } from '../components/theme-provider';
import { persistThemeMode } from '../lib/theme-storage';
import { useKartonProcedure, useKartonState } from './use-karton';

export function useThemeModeControl() {
  const themeMode = useKartonState((s) => s.ui.themeMode);
  const { resolvedTheme } = useTheme();
  const { ui } = useKartonProcedure();

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      persistThemeMode(mode);
      void ui.setThemeMode(mode);
    },
    [ui],
  );

  return { themeMode, resolvedTheme, setThemeMode };
}
