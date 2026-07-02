export const createNoopUsageMetering = () => ({
    getBudgetLimitUSD: () => null,
    getSession: () => ({ totalCostUSD: 0 }),
    recordTurn: () => { },
});
//# sourceMappingURL=usage-metering.js.map