import type { LLMMessageUsage } from '@nexus/shared-types';
export type UsageMeteringService = {
    getBudgetLimitUSD(): number | null;
    getSession(): {
        totalCostUSD: number;
    };
    recordTurn(opts: {
        usage: LLMMessageUsage;
        providerName: string;
        modelName: string;
        threadId: string;
    }): void;
};
export declare const createNoopUsageMetering: () => UsageMeteringService;
//# sourceMappingURL=usage-metering.d.ts.map