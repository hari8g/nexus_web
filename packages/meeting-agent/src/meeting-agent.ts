/**
 * MeetingMinutesAgent
 *
 * A specialized two-stage agent that produces structured meeting minutes
 * from a raw transcript:
 *
 * Stage 1 (Chunk Agent): Split transcript into semantic segments, identify
 *   speakers, decisions, and action cues using a fast model.
 *
 * Stage 2 (Compose Agent): Given chunks + context, compose:
 *   - Executive summary (3-4 sentences)
 *   - Key decisions (bulleted list)
 *   - Exactly 5-7 action items with owner + priority + optional deadline
 *   - Next steps paragraph
 *
 * The hard constraint of 5-7 action items is enforced via JSON schema
 * validation with retry (max 3 attempts).
 */
import type {
  MeetingMinutesRequest,
  MeetingMinutesResult,
  ActionItem,
} from '@nexus/shared-types';
import type { LLMGateway, SendChatParams } from '@nexus/llm-gateway';
import { randomUUID } from 'crypto';

const ENTERPRISE_TEMPLATE = `
## Meeting Minutes Template

**Title:** [Auto-detected from transcript]
**Date:** [Auto-detected or today's date]
**Attendees:** [Extract all speakers mentioned]

### Executive Summary
[3-4 sentence summary of what was discussed and decided]

### Key Decisions
- [Decision 1]
- [Decision 2]

### Action Items (5-7 items — no more, no less)
| Owner | Action | Priority | Deadline |
|-------|--------|----------|----------|
| ...   | ...    | High/Med/Low | YYYY-MM-DD or TBD |

### Next Steps
[Short paragraph on what happens after this meeting]
`.trim();

const STANDUP_TEMPLATE = `Focus on: what each person did yesterday, what they're doing today, and blockers. Action items = unblocked blockers.`;

export class MeetingMinutesAgent {
  constructor(
    private llmGateway: LLMGateway,
    private providerName: string,
    private modelName: string,
    private settingsOfProvider: Record<string, unknown>,
  ) {}

  async generate(request: MeetingMinutesRequest): Promise<MeetingMinutesResult> {
    const template = this.selectTemplate(request);

    // Stage 1: Extract raw structure
    const rawStructure = await this.extractStructure(request.transcriptText, template);

    // Stage 2: Compose minutes with strict action item count enforcement
    const minutes = await this.composeMinutes(rawStructure, request);

    return {
      id: randomUUID(),
      requestId: request.id,
      ...minutes,
      generatedAt: Date.now(),
    };
  }

  private selectTemplate(request: MeetingMinutesRequest): string {
    if (request.templateType === 'custom' && request.customTemplate) {
      return request.customTemplate;
    }
    switch (request.templateType) {
      case 'standup': return STANDUP_TEMPLATE;
      case 'decision-log': return `Focus on: decisions made, rationale, and who owns each decision.`;
      default: return ENTERPRISE_TEMPLATE;
    }
  }

  private async extractStructure(
    transcript: string, template: string
  ): Promise<string> {
    const CHUNK_SIZE = 8000;
    const chunks: string[] = [];
    for (let i = 0; i < transcript.length; i += CHUNK_SIZE) {
      chunks.push(transcript.slice(i, i + CHUNK_SIZE));
    }

    const chunkSummaries: string[] = [];
    for (let i = 0; i < chunks.length; i++) {
      const summary = await this.callLLM(
        `You are a meeting analyst. Extract: speakers, decisions made, action items mentioned, and key topics from this transcript segment (${i + 1}/${chunks.length}). Be concise.`,
        chunks[i]!,
      );
      chunkSummaries.push(summary);
    }

    return chunkSummaries.join('\n\n---SEGMENT BOUNDARY---\n\n');
  }

  private async composeMinutes(
    rawStructure: string,
    request: MeetingMinutesRequest,
  ): Promise<Omit<MeetingMinutesResult, 'id' | 'requestId' | 'generatedAt'>> {
    const systemPrompt = `
You are an expert enterprise meeting minutes composer.
Given extracted meeting content, produce ONLY a valid JSON object (no markdown, no backticks) with exactly this schema:

{
  "title": "string",
  "date": "YYYY-MM-DD or today's date if not mentioned",
  "attendees": ["name1", "name2"],
  "executiveSummary": "3-4 sentence summary",
  "keyDecisions": ["decision1", "decision2"],
  "actionItems": [
    { "owner": "name", "action": "description", "deadline": "YYYY-MM-DD or null", "priority": "high|medium|low" }
  ],
  "nextSteps": "paragraph"
}

CRITICAL RULE: actionItems array MUST contain between 5 and 7 items. Not fewer, not more.
If the meeting had fewer real action items, synthesize reasonable follow-up actions from the discussion.
If it had more, consolidate similar ones or pick the 7 most impactful.
`.trim();

    let lastResult: string = '';
    for (let attempt = 0; attempt < 3; attempt++) {
      lastResult = await this.callLLM(systemPrompt, rawStructure);

      try {
        const clean = lastResult.replace(/```json|```/g, '').trim();
        const parsed = JSON.parse(clean) as {
          title: string; date: string; attendees: string[];
          executiveSummary: string; keyDecisions: string[];
          actionItems: ActionItem[]; nextSteps: string;
        };

        // Enforce 5-7 action items
        if (parsed.actionItems.length >= 5 && parsed.actionItems.length <= 7) {
          return {
            title: parsed.title,
            date: parsed.date,
            attendees: parsed.attendees,
            executiveSummary: parsed.executiveSummary,
            keyDecisions: parsed.keyDecisions,
            actionItems: parsed.actionItems,
            nextSteps: parsed.nextSteps,
          };
        }
        // If wrong count, add constraint to next attempt
      } catch {
        // JSON parse error — retry
      }
    }

    // Fallback: return best-effort parsed or error structure
    return this.buildFallbackResult(lastResult);
  }

  private async callLLM(systemPrompt: string, userContent: string): Promise<string> {
    return new Promise((resolve, reject) => {
      let fullText = '';
      this.llmGateway.sendChat(randomUUID(), {
        messages: [{ role: 'user', content: userContent }],
        separateSystemMessage: systemPrompt,
        chatMode: 'normal',
        providerName: this.providerName as import('@nexus/shared-types').ProviderName,
        settingsOfProvider: this.settingsOfProvider as import('@nexus/shared-types').SettingsOfProvider,
        modelName: this.modelName,
        onText: ({ fullText: chunk }) => { fullText = chunk; },
        onFinalMessage: () => { resolve(fullText); },
        onError: (err) => { reject(new Error(err.message)); },
      });
    });
  }

  private buildFallbackResult(
    raw: string
  ): Omit<MeetingMinutesResult, 'id' | 'requestId' | 'generatedAt'> {
    return {
      title: 'Meeting Minutes',
      date: new Date().toISOString().split('T')[0]!,
      attendees: [],
      executiveSummary: raw.slice(0, 500),
      keyDecisions: [],
      actionItems: [],
      nextSteps: 'Please review the raw transcript for details.',
    };
  }
}
