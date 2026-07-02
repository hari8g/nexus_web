import { ChatMessage, PlanMessage } from '@nexus/shared-types';
import { ChatMode, ModelSelection, ModelSelectionOptions, OverridesOfModel } from '@nexus/shared-types';
import type { MessageConverter } from './message-converter.js';
import type { LlmMessageAdapter } from './llm-adapter.js';
import type { UsageMeteringService } from './usage-metering.js';
import { ToolCallParams, ToolName } from '@nexus/shared-types';
export declare const PLAN_OUTPUT_TOKEN_CAP = 300;
export declare const parsePlanBulletItems: (text: string) => {
    text: string;
    status: "pending";
}[];
export declare const generateAgentPlan: (opts: {
    llmMessageService: LlmMessageAdapter;
    convertToLLMMessageService: MessageConverter;
    modelSelection: ModelSelection;
    modelSelectionOptions: ModelSelectionOptions | undefined;
    overridesOfModel: OverridesOfModel | undefined;
    chatMode: ChatMode;
    chatMessages: ChatMessage[];
    threadId: string;
    usageMeteringService?: UsageMeteringService;
}) => Promise<PlanMessage | null>;
export declare const getToolSummaryForPlanMatch: (toolName: ToolName, toolParams: ToolCallParams<ToolName>) => string;
export declare const markPlanItemDoneForTool: (plan: PlanMessage, toolName: ToolName, toolParams: ToolCallParams<ToolName>) => PlanMessage;
export declare const completeRemainingPlanItems: (plan: PlanMessage) => PlanMessage;
export declare const skipRemainingPlanItems: (plan: PlanMessage) => PlanMessage;
export declare const findLatestPlanMessageIdx: (messages: ChatMessage[]) => number;
//# sourceMappingURL=agent-plan.d.ts.map