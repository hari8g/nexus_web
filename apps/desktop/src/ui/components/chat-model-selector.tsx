import { useMemo, useState } from 'react';
import {
  displayInfoOfProviderName,
  isChatModelSelectionActive,
  providerNames,
  type ModelSelection,
} from '@nexus/shared-types';
import { ChevronDown, Settings2 } from 'lucide-react';
import { useKartonProcedure, useKartonState } from '../hooks/use-karton';

function formatModelLabel(modelName: string): string {
  return modelName
    .replace(/^(claude-|gpt-|gemini-)/i, '')
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => {
      if (/^\d/.test(part) || part.includes('.')) return part;
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(' ');
}

export function ChatModelSelector() {
  const settings = useKartonState((s) => s.settings);
  const { settings: settingsRpc, ui } = useKartonProcedure();
  const [open, setOpen] = useState(false);

  const options = useMemo(() => {
    const configured = providerNames.filter(
      (p) => settings.settingsOfProvider[p]?._didFillInProviderSettings,
    );
    return configured.flatMap((providerName) =>
      (settings.settingsOfProvider[providerName]?.models ?? [])
        .filter((m) => !m.isHidden)
        .map((m) => ({ providerName, modelName: m.modelName } as ModelSelection)),
    );
  }, [settings.settingsOfProvider]);

  const current = settings.chatModelSelection;
  const isActive = isChatModelSelectionActive(settings.settingsOfProvider, current);
  const currentLabel = current ? formatModelLabel(current.modelName) : 'Select model';

  const handleSelect = async (selection: ModelSelection) => {
    await settingsRpc.update({ chatModelSelection: selection });
    setOpen(false);
  };

  const openSettings = () => {
    void ui.setActivePanel('settings');
  };

  if (options.length === 0) {
    return (
      <button
        type="button"
        onClick={openSettings}
        className="inline-flex items-center gap-1.5 rounded-lg border border-nexus-amber/25 bg-nexus-amber/8 px-2 py-1 text-[11px] font-medium text-nexus-amber transition-colors hover:bg-nexus-amber/12"
      >
        <Settings2 size={12} />
        Configure model
      </button>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] transition-colors ${
          isActive
            ? 'bg-nexus-green/10 text-fg-primary ring-1 ring-nexus-green/20 hover:bg-nexus-green/15'
            : 'border border-nexus-amber/25 bg-nexus-amber/8 text-nexus-amber hover:bg-nexus-amber/12'
        }`}
        title={
          current && isActive
            ? `${displayInfoOfProviderName(current.providerName).title} — ${current.modelName}`
            : 'Choose an active chat model'
        }
      >
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
            isActive ? 'bg-nexus-green shadow-[0_0_6px_rgba(52,211,153,0.55)]' : 'bg-nexus-amber'
          }`}
          aria-hidden
        />
        <span className="max-w-[140px] truncate font-medium">{currentLabel}</span>
        <ChevronDown size={12} className="shrink-0 opacity-70" />
      </button>

      {open && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-10 cursor-default"
            aria-label="Close model menu"
            onClick={() => setOpen(false)}
          />
          <div className="absolute bottom-full left-0 z-20 mb-1 max-h-48 min-w-[220px] overflow-y-auto rounded-lg border border-border-default bg-bg-base py-1 shadow-lg">
            {!isActive && (
              <p className="border-b border-border-subtle px-3 py-2 text-[10px] leading-snug text-nexus-amber">
                Select a model below to activate chat.
              </p>
            )}
            {options.map((opt) => {
              const selected =
                current?.providerName === opt.providerName &&
                current?.modelName === opt.modelName;
              return (
                <button
                  key={`${opt.providerName}:${opt.modelName}`}
                  type="button"
                  onClick={() => void handleSelect(opt)}
                  className={`flex w-full flex-col gap-0.5 px-3 py-1.5 text-left transition-colors ${
                    selected ? 'bg-nexus-blue/10 text-nexus-blue' : 'text-fg-secondary hover:bg-bg-surface'
                  }`}
                >
                  <span className="text-xs font-medium">{formatModelLabel(opt.modelName)}</span>
                  <span className="text-[10px] text-fg-tertiary">
                    {displayInfoOfProviderName(opt.providerName).title}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                openSettings();
              }}
              className="flex w-full items-center gap-1.5 border-t border-border-subtle px-3 py-2 text-left text-[11px] text-fg-tertiary transition-colors hover:bg-bg-surface hover:text-fg-secondary"
            >
              <Settings2 size={12} />
              Models &amp; providers…
            </button>
          </div>
        </>
      )}
    </div>
  );
}
