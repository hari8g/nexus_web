import { ThemeModeControl } from '../../components/theme-mode-control';
import { useThemeModeControl } from '../../hooks/use-theme-mode';
import { SettingsCard, SettingsField, SettingsPage } from './settings-primitives';

export function AppearanceSection() {
  const { themeMode, resolvedTheme, setThemeMode } = useThemeModeControl();

  const resolvedLabel =
    themeMode === 'system'
      ? `System (${resolvedTheme === 'dark' ? 'dark' : 'light'})`
      : themeMode === 'dark'
        ? 'Dark'
        : 'Light';

  return (
    <SettingsPage
      title="Appearance"
      description="Choose how NexusDesk looks. System follows your OS light or dark preference."
    >
      <SettingsCard>
        <SettingsField
          label="Theme"
          hint={`Currently using ${resolvedLabel}. Applies to the whole app, including the editor and terminal.`}
        >
          <ThemeModeControl value={themeMode} onChange={setThemeMode} />
        </SettingsField>
      </SettingsCard>
    </SettingsPage>
  );
}
