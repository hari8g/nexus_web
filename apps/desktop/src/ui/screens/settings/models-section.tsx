import { useState } from 'react';
import {
  defaultSettingsOfProvider,
  displayInfoOfProviderName,
  inferDefaultChatModelSelection,
  isChatModelSelectionActive,
  localProviderNames,
  providerNames,
  type ModelSelection,
  type ProviderName,
  type SettingsOfProvider,
} from '@nexus/shared-types';
import { Check, ChevronDown, Eye, EyeOff } from 'lucide-react';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import {
  SettingsCard,
  SettingsField,
  SettingsGroup,
  SettingsPage,
  settingsMonoInputClass,
  settingsSelectClass,
} from './settings-primitives';

export function ModelsSection() {
  const settings = useKartonState((s) => s.settings);
  const { settings: settingsRpc } = useKartonProcedure();

  const updateProvider = async (provider: ProviderName, updates: Record<string, unknown>) => {
    const current =
      settings.settingsOfProvider[provider] ?? defaultSettingsOfProvider[provider];
    const nextProviderSettings = { ...current, ...updates };
    const nextSettingsOfProvider = {
      [provider]: nextProviderSettings,
    } as SettingsOfProvider;
    const chatActive = isChatModelSelectionActive(
      settings.settingsOfProvider,
      settings.chatModelSelection,
    );
    const inferred = !chatActive
      ? inferDefaultChatModelSelection(
          { ...settings.settingsOfProvider, ...nextSettingsOfProvider },
          provider,
        )
      : null;
    await settingsRpc.update({
      settingsOfProvider: nextSettingsOfProvider,
      ...(inferred ? { chatModelSelection: inferred } : {}),
    });
  };

  const configuredCount = providerNames.filter(
    (p) => settings.settingsOfProvider[p]?._didFillInProviderSettings,
  ).length;

  const configuredProviders = providerNames.filter(
    (p) => settings.settingsOfProvider[p]?._didFillInProviderSettings,
  );

  const chatModelOptions: ModelSelection[] = configuredProviders.flatMap((providerName) =>
    (settings.settingsOfProvider[providerName]?.models ?? [])
      .filter((m) => !m.isHidden)
      .map((m) => ({ providerName, modelName: m.modelName })),
  );

  const chatModelActive = isChatModelSelectionActive(
    settings.settingsOfProvider,
    settings.chatModelSelection,
  );

  return (
    <SettingsPage
      title="Models & Providers"
      description="Configure API keys and endpoints for each provider."
    >
      <SettingsCard>
        <SettingsField
          label="Chat model"
          hint={
            chatModelActive
              ? 'Active — agent messages use this model.'
              : 'Required before sending agent messages.'
          }
        >
          {chatModelActive && settings.chatModelSelection && (
            <p className="mb-2 flex items-center gap-1.5 rounded-lg border border-nexus-green/20 bg-nexus-green/8 px-2.5 py-2 text-[11px] text-nexus-green">
              <span className="h-1.5 w-1.5 rounded-full bg-nexus-green" aria-hidden />
              Active: {displayInfoOfProviderName(settings.chatModelSelection.providerName).title}{' '}
              — {settings.chatModelSelection.modelName}
            </p>
          )}
          {chatModelOptions.length === 0 ? (
            <p className="rounded-lg border border-nexus-amber/20 bg-nexus-amber/5 px-2.5 py-2 text-[11px] text-nexus-amber">
              Configure a provider below to enable chat.
            </p>
          ) : (
            <select
              value={
                settings.chatModelSelection
                  ? `${settings.chatModelSelection.providerName}:${settings.chatModelSelection.modelName}`
                  : ''
              }
              onChange={(e) => {
                const [providerName, modelName] = e.target.value.split(':');
                if (!providerName || !modelName) return;
                void settingsRpc.update({
                  chatModelSelection: { providerName, modelName } as ModelSelection,
                });
              }}
              className={settingsSelectClass}
            >
              {!settings.chatModelSelection && <option value="">Select a model…</option>}
              {chatModelOptions.map((opt) => (
                <option
                  key={`${opt.providerName}:${opt.modelName}`}
                  value={`${opt.providerName}:${opt.modelName}`}
                >
                  {displayInfoOfProviderName(opt.providerName).title} — {opt.modelName}
                </option>
              ))}
            </select>
          )}
        </SettingsField>
      </SettingsCard>

      <SettingsGroup title={`Providers · ${configuredCount} configured`}>
        {providerNames.map((provider) => (
          <ProviderCard
            key={provider}
            provider={provider}
            providerSettings={
              settings.settingsOfProvider[provider] ?? defaultSettingsOfProvider[provider]
            }
            onUpdate={(updates) => updateProvider(provider, updates)}
            onTest={() => settingsRpc.testProviderConnection(provider)}
            onRefreshModels={async () => {
              const modelNames = await settingsRpc.getAvailableModels(provider);
              const current =
                settings.settingsOfProvider[provider] ?? defaultSettingsOfProvider[provider];
              const nextProviderSettings = {
                ...current,
                models: modelNames.map((modelName, i) => ({
                  modelName,
                  type: 'autodetected' as const,
                  isHidden: modelNames.length >= 10 && i > 0,
                })),
              };
              const nextSettingsOfProvider = {
                [provider]: nextProviderSettings,
              } as SettingsOfProvider;
              const inferred = inferDefaultChatModelSelection(
                {
                  ...settings.settingsOfProvider,
                  ...nextSettingsOfProvider,
                },
                provider,
              );
              await settingsRpc.update({
                settingsOfProvider: nextSettingsOfProvider,
                ...(inferred && !chatModelActive ? { chatModelSelection: inferred } : {}),
              });
            }}
          />
        ))}
      </SettingsGroup>
    </SettingsPage>
  );
}

function ProviderCard({
  provider,
  providerSettings,
  onUpdate,
  onTest,
  onRefreshModels,
}: {
  provider: ProviderName;
  providerSettings: SettingsOfProvider[ProviderName];
  onUpdate: (updates: Record<string, unknown>) => Promise<void>;
  onTest: () => Promise<{ ok: boolean; error?: string }>;
  onRefreshModels: () => Promise<void>;
}) {
  const display = displayInfoOfProviderName(provider);
  const isLocal = (localProviderNames as readonly string[]).includes(provider);
  const [expanded, setExpanded] = useState(
    providerSettings?._didFillInProviderSettings === true,
  );
  const [showApiKey, setShowApiKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; error?: string } | null>(null);

  const visibleModels = providerSettings.models?.filter((m) => !m.isHidden) ?? [];

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await onTest();
      setTestResult(result);
      if (result.ok) {
        await onRefreshModels();
      }
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border-subtle/80 bg-bg-elevated/40">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-bg-base/50 titlebar-no-drag"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[13px] font-medium text-fg-primary">{display.title}</span>
          {providerSettings?._didFillInProviderSettings && (
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-nexus-green/10 px-1.5 py-0.5 text-[10px] font-medium text-nexus-green">
              <Check size={9} />
              ready
            </span>
          )}
        </div>
        <ChevronDown
          size={13}
          className={`shrink-0 text-fg-tertiary transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>

      {expanded && (
        <div className="space-y-2.5 border-t border-border-subtle/80 px-3 py-2.5">
          {!isLocal && (
            <SettingsField label="API key">
              <div className="flex gap-1.5">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={'apiKey' in providerSettings ? (providerSettings.apiKey ?? '') : ''}
                  onChange={(e) =>
                    void onUpdate({
                      apiKey: e.target.value,
                      _didFillInProviderSettings: e.target.value.length > 0,
                    })
                  }
                  placeholder="sk-..."
                  className={settingsMonoInputClass}
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey((s) => !s)}
                  className="rounded-lg border border-border-subtle px-2 text-fg-tertiary hover:bg-bg-base hover:text-fg-secondary titlebar-no-drag"
                >
                  {showApiKey ? <EyeOff size={13} /> : <Eye size={13} />}
                </button>
              </div>
            </SettingsField>
          )}

          {isLocal && (
            <>
              <SettingsField label="Endpoint">
                <input
                  type="text"
                  value={'endpoint' in providerSettings ? (providerSettings.endpoint ?? '') : ''}
                  onChange={(e) =>
                    void onUpdate({
                      endpoint: e.target.value,
                      _didFillInProviderSettings: e.target.value.length > 0,
                    })
                  }
                  placeholder="http://localhost:11434"
                  className={settingsMonoInputClass}
                />
              </SettingsField>
              <button
                type="button"
                onClick={() => void onUpdate({ _didFillInProviderSettings: true })}
                className="text-[11px] font-medium text-nexus-blue hover:underline titlebar-no-drag"
              >
                Mark as configured
              </button>
            </>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleTest()}
              disabled={testing}
              className="rounded-lg border border-border-subtle bg-bg-base px-2.5 py-1 text-[11px] font-medium text-fg-secondary transition-colors hover:bg-bg-overlay disabled:opacity-50 titlebar-no-drag"
            >
              {testing ? 'Testing…' : 'Test connection'}
            </button>
            {testResult && (
              <span className={`text-[11px] ${testResult.ok ? 'text-nexus-green' : 'text-nexus-red'}`}>
                {testResult.ok ? 'Connected' : testResult.error ?? 'Failed'}
              </span>
            )}
          </div>

          {providerSettings.models && providerSettings.models.length > 0 && (
            <div>
              <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-fg-tertiary">
                Models · {visibleModels.length} visible
              </p>
              <div className="max-h-32 space-y-0.5 overflow-y-auto rounded-lg border border-border-subtle/60 bg-bg-base/60 p-1">
                {providerSettings.models.map((model) => (
                  <label
                    key={model.modelName}
                    className="flex items-center justify-between gap-2 rounded-md px-1.5 py-1 text-[11px] hover:bg-bg-overlay/60"
                  >
                    <span className="truncate font-mono text-fg-secondary">{model.modelName}</span>
                    <input
                      type="checkbox"
                      checked={!model.isHidden}
                      onChange={(e) => {
                        const models = providerSettings.models.map((m) =>
                          m.modelName === model.modelName
                            ? { ...m, isHidden: !e.target.checked }
                            : m,
                        );
                        void onUpdate({ models });
                      }}
                      className="titlebar-no-drag"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
