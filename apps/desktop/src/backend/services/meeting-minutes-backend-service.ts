import { MeetingMinutesAgent } from '@nexus/meeting-agent';
import type { MeetingMinutesRequest, MeetingMinutesResult } from '@nexus/shared-types';
import type { LLMGatewayService } from './llm-gateway-service.js';
import type { SettingsService } from './settings-service.js';
import type { KartonService } from './karton-service.js';

export class MeetingMinutesBackendService {
  private results = new Map<string, MeetingMinutesResult>();
  private jobs = new Map<string, Promise<MeetingMinutesResult>>();

  constructor(
    private llmGatewayService: LLMGatewayService,
    private settingsService: SettingsService,
    private kartonService: KartonService,
  ) {}

  startGeneration(request: MeetingMinutesRequest): string {
    const jobId = crypto.randomUUID();
    const settings = this.settingsService.webSettings;
    const modelSel = settings.meetingMinutesModel ?? settings.chatModelSelection;

    if (!modelSel) throw new Error('No model configured for meeting minutes');

    const agent = new MeetingMinutesAgent(
      this.llmGatewayService.gateway,
      modelSel.providerName,
      modelSel.modelName,
      settings.settingsOfProvider,
    );

    const job = agent.generate(request).then(result => {
      this.results.set(result.id, result);
      this.kartonService.setState(draft => {
        draft.meetingMinutes.push(result);
      });
      return result;
    });

    this.jobs.set(jobId, job);
    return jobId;
  }

  async getResult(jobId: string): Promise<MeetingMinutesResult | null> {
    const job = this.jobs.get(jobId);
    if (!job) return null;
    try {
      return await job;
    } catch {
      return null;
    }
  }

  exportMarkdown(resultId: string): string {
    const r = this.results.get(resultId);
    if (!r) throw new Error(`Result ${resultId} not found`);

    const actionTable = r.actionItems.map(a =>
      `| ${a.owner} | ${a.action} | ${a.priority} | ${a.deadline ?? 'TBD'} |`
    ).join('\n');

    return [
      `# ${r.title}`,
      `**Date:** ${r.date}  `,
      `**Attendees:** ${r.attendees.join(', ')}`,
      '',
      '## Executive Summary',
      r.executiveSummary,
      '',
      '## Key Decisions',
      ...r.keyDecisions.map(d => `- ${d}`),
      '',
      '## Action Items',
      '| Owner | Action | Priority | Deadline |',
      '|-------|--------|----------|----------|',
      actionTable,
      '',
      '## Next Steps',
      r.nextSteps,
    ].join('\n');
  }
}
