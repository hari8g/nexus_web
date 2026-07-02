import fs from 'fs/promises';
import {
  defaultGlobalSettings,
  defaultOverridesOfModel,
  defaultSettingsOfProvider,
  defaultNexusAppSettingsState,
  repairChatModelSettings,
  isChatModelSelectionActive,
  providerNames,
  type ProviderName,
  type SettingsOfProvider,
  type NexusSettingsState,
  type NexusAppSettingsState,
} from '@nexus/shared-types';
import type { KartonService } from './karton-service.js';

export function toAgentCoreSettings(web: NexusAppSettingsState): NexusSettingsState {
  return {
    settingsOfProvider: web.settingsOfProvider,
    modelSelectionOfFeature: {
      Chat: web.chatModelSelection,
      'Ctrl+K': web.quickEditModelSelection,
      Autocomplete: web.autocompleteModelSelection,
      Apply: web.applyCodeModelSelection,
      SCM: null,
    },
    optionsOfModelSelection: {
      Chat: {},
      'Ctrl+K': {},
      Autocomplete: {},
      Apply: {},
      SCM: {},
    },
    overridesOfModel: defaultOverridesOfModel,
    globalSettings: {
      ...defaultGlobalSettings,
      chatMode: web.chatMode,
      enableAgentPlan: web.enableAgentPlan,
      enablePromptCache: web.enablePromptCache,
      enableParallelReadBatching: web.enableParallelReadBatching,
      maxAgentIterations: web.maxAgentIterations,
      maxReadOnlyCalls: web.maxReadOnlyCalls,
      maxConsecutiveToolFails: web.maxConsecutiveToolFails,
      webSearchApiKey: web.webSearchApiKey,
      autoApprove: {
        edits: web.autoApproveEdits,
        terminal: web.autoApproveTerminal,
        'MCP tools': web.autoApproveMCP,
      },
    },
    mcpUserStateOfName: {},
    _modelOptions: [],
  };
}

function mergeSettingsOfProvider(
  parsed: Partial<SettingsOfProvider> | undefined,
): SettingsOfProvider {
  const merged = structuredClone(defaultSettingsOfProvider) as Record<
    ProviderName,
    SettingsOfProvider[ProviderName]
  >;
  for (const providerName of providerNames) {
    const saved = parsed?.[providerName];
    if (saved) {
      merged[providerName] = {
        ...merged[providerName],
        ...saved,
      };
    }
  }
  return merged as SettingsOfProvider;
}

function mergeProviderSettings(
  current: SettingsOfProvider,
  partial: Partial<SettingsOfProvider>,
): SettingsOfProvider {
  const merged = structuredClone(current) as Record<
    ProviderName,
    SettingsOfProvider[ProviderName]
  >;
  for (const providerName of providerNames) {
    const providerPartial = partial[providerName];
    if (providerPartial) {
      merged[providerName] = {
        ...merged[providerName],
        ...providerPartial,
      };
    }
  }
  return merged as SettingsOfProvider;
}

function repairAppSettings(
  settings: NexusAppSettingsState,
  preferredProvider?: ProviderName,
): NexusAppSettingsState {
  return repairChatModelSettings(settings, preferredProvider);
}

export { isChatModelSelectionActive };

export class SettingsService {
  private current: NexusAppSettingsState;
  private readonly filePath: string;
  private readonly kartonService: KartonService;

  private constructor(opts: {
    filePath: string;
    initial: NexusAppSettingsState;
    kartonService: KartonService;
  }) {
    this.current = opts.initial;
    this.filePath = opts.filePath;
    this.kartonService = opts.kartonService;
    this.syncToKarton();
  }

  static async create(filePath: string, kartonService: KartonService): Promise<SettingsService> {
    let initial: NexusAppSettingsState = {
      ...defaultNexusAppSettingsState,
      settingsOfProvider: structuredClone(defaultSettingsOfProvider),
    };
    try {
      const raw = await fs.readFile(filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<NexusAppSettingsState> & {
        troveRules?: string;
      };
      const workspaceRules =
        parsed.workspaceRules ??
        (typeof parsed.troveRules === 'string' ? parsed.troveRules : undefined);
      initial = {
        ...initial,
        ...parsed,
        ...(workspaceRules !== undefined ? { workspaceRules } : {}),
        settingsOfProvider: mergeSettingsOfProvider(parsed.settingsOfProvider),
      };
    } catch {
      // first run
    }

    const withModel = repairAppSettings(initial);
    const service = new SettingsService({ filePath, initial: withModel, kartonService });
    if (JSON.stringify(withModel) !== JSON.stringify(initial)) {
      await fs.writeFile(filePath, JSON.stringify(withModel, null, 2));
    }
    return service;
  }

  get webSettings(): NexusAppSettingsState {
    return this.current;
  }

  get agentSettings(): NexusSettingsState {
    return toAgentCoreSettings(this.current);
  }

  async update(partial: Partial<NexusAppSettingsState>): Promise<void> {
    const { settingsOfProvider, ...rest } = partial;
    this.current = { ...this.current, ...rest };
    if (settingsOfProvider) {
      this.current.settingsOfProvider = mergeProviderSettings(
        this.current.settingsOfProvider,
        settingsOfProvider,
      );
    }

    const preferredProvider = settingsOfProvider
      ? (Object.keys(settingsOfProvider)[0] as ProviderName | undefined)
      : undefined;
    this.current = repairAppSettings(this.current, preferredProvider);

    await fs.writeFile(this.filePath, JSON.stringify(this.current, null, 2));
    this.syncToKarton();
  }

  private syncToKarton(): void {
    this.kartonService.setState((draft) => {
      draft.settings = this.current;
    });
  }
}
