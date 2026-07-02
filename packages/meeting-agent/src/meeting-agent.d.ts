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
import type { MeetingMinutesRequest, MeetingMinutesResult } from '@nexus/shared-types';
import type { LLMGateway } from '@nexus/llm-gateway';
export declare class MeetingMinutesAgent {
    private llmGateway;
    private providerName;
    private modelName;
    private settingsOfProvider;
    constructor(llmGateway: LLMGateway, providerName: string, modelName: string, settingsOfProvider: Record<string, unknown>);
    generate(request: MeetingMinutesRequest): Promise<MeetingMinutesResult>;
    private selectTemplate;
    private extractStructure;
    private composeMinutes;
    private callLLM;
    private buildFallbackResult;
}
//# sourceMappingURL=meeting-agent.d.ts.map