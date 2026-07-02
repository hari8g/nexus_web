import type { CSSProperties } from 'react';
import { Minus, Square, X } from 'lucide-react';
import { MpsLogo } from '../../components/mps-logo';
import { ThemeModeControl } from '../../components/theme-mode-control';
import { useThemeModeControl } from '../../hooks/use-theme-mode';

const dragStyle = { WebkitAppRegion: 'drag' } as CSSProperties;
const noDragStyle = { WebkitAppRegion: 'no-drag' } as CSSProperties;

function WindowsTrafficLights() {
  return (
    <div className="flex h-full items-stretch" style={noDragStyle}>
      <button
        type="button"
        aria-label="Minimize"
        className="flex w-11 items-center justify-center text-fg-tertiary transition-colors hover:bg-bg-overlay hover:text-fg-primary"
        onClick={() => void window.nexusApi?.minimize()}
      >
        <Minus size={14} />
      </button>
      <button
        type="button"
        aria-label="Maximize"
        className="flex w-11 items-center justify-center text-fg-tertiary transition-colors hover:bg-bg-overlay hover:text-fg-primary"
        onClick={() => void window.nexusApi?.maximize()}
      >
        <Square size={12} />
      </button>
      <button
        type="button"
        aria-label="Close"
        className="flex w-11 items-center justify-center text-fg-tertiary transition-colors hover:bg-nexus-red hover:text-white"
        onClick={() => void window.nexusApi?.close()}
      >
        <X size={14} />
      </button>
    </div>
  );
}

export function TitleBar() {
  const platform = window.nexusApi?.platform ?? window.electron?.platform ?? 'darwin';
  const { themeMode, setThemeMode } = useThemeModeControl();

  return (
    <div
      className="nexus-glass relative flex h-11 shrink-0 select-none items-center border-b border-border-subtle"
      style={dragStyle}
    >
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-nexus-blue/25 to-transparent"
        aria-hidden
      />

      {platform === 'darwin' && <div className="w-[72px] shrink-0" />}

      <div className="pointer-events-none absolute inset-x-0 flex justify-center">
        <div className="flex items-center gap-2.5 titlebar-no-drag pointer-events-auto" style={noDragStyle}>
          <MpsLogo size="sm" interactive />
          <span className="text-[13px] font-semibold tracking-tight text-fg-primary">NexusDesk</span>
        </div>
      </div>

      <div className="ml-auto flex items-center gap-1 pr-2 titlebar-no-drag" style={noDragStyle}>
        <ThemeModeControl value={themeMode} onChange={setThemeMode} compact />
        {platform === 'win32' && <WindowsTrafficLights />}
      </div>
    </div>
  );
}
