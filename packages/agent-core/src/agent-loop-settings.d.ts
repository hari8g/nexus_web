import { GlobalSettings } from '@nexus/shared-types';
export type AgentLoopLimits = {
    maxAgentIterations: number;
    maxReadOnlyCalls: number;
    maxConsecutiveToolFails: number;
    llmStreamStallTimeoutMs: number;
};
export declare const getAgentLoopLimits: (settings: GlobalSettings) => AgentLoopLimits;
export declare const agentLoopLimitDefaults: {
    readonly maxAgentIterations: 25;
    readonly maxReadOnlyCalls: 12;
    readonly maxConsecutiveToolFails: 3;
    readonly llmStreamStallTimeoutMs: 60000;
};
//# sourceMappingURL=agent-loop-settings.d.ts.map