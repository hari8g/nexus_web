import { WorkspaceMemoryService } from '@nexus/waif';
import type { WorkspaceMemory } from '@nexus/shared-types';
import type { KartonService } from './karton-service.js';
import type { LLMGatewayService } from './llm-gateway-service.js';
import type { SettingsService } from './settings-service.js';

export class WorkspaceMemoryBackendService {
  private memoryService: WorkspaceMemoryService;
  private refreshTimers = new Map<string, NodeJS.Timeout>();

  constructor(
    dbPath: string,
    private kartonService: KartonService,
    private llmGatewayService: LLMGatewayService,
    private settingsService: SettingsService,
  ) {
    this.memoryService = new WorkspaceMemoryService(dbPath);
  }

  recordQueryEvent(params: {
    workspacePath: string;
    queryText: string;
    filesAccessed: string[];
    agentId?: string;
  }): void {
    this.memoryService.recordQueryEvent(params);

    const existing = this.refreshTimers.get(params.workspacePath);
    if (existing) clearTimeout(existing);

    const timer = setTimeout(() => {
      void this.refreshMemory(params.workspacePath);
    }, 5000);
    this.refreshTimers.set(params.workspacePath, timer);
  }

  async refreshMemory(workspacePath: string): Promise<WorkspaceMemory> {
    const settings = this.settingsService.webSettings;
    if (!settings.chatModelSelection) {
      throw new Error('No model selected for memory refresh');
    }

    const memory = await this.memoryService.updateMemory(
      workspacePath,
      async (prompt) => {
        return new Promise((resolve) => {
          let text = '';
          this.llmGatewayService.gateway.sendChat(crypto.randomUUID(), {
            messages: [{ role: 'user', content: prompt }],
            separateSystemMessage: undefined,
            chatMode: 'normal',
            providerName: settings.chatModelSelection!.providerName,
            modelName: settings.chatModelSelection!.modelName,
            settingsOfProvider: settings.settingsOfProvider,
            onText: ({ fullText }) => { text = fullText; },
            onFinalMessage: () => resolve(text),
            onError: () => resolve(''),
          });
        });
      },
    );

    this.kartonService.setState((draft) => {
      draft.workspaceMemories[workspacePath] = memory;
    });

    return memory;
  }

  getMemory(workspacePath: string): WorkspaceMemory | null {
    return this.memoryService.getMemory(workspacePath);
  }

  teardown(): void {
    for (const t of this.refreshTimers.values()) clearTimeout(t);
    this.memoryService.close();
  }
}
