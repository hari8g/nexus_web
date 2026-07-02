export declare const CHARS_PER_TOKEN = 4;
export declare const OUTPUT_RESERVE_SAFETY_MARGIN = 2000;
export declare const AGGRESSIVE_WIRE_TRIM_RATIO = 0.75;
export declare const TOOL_OUTPUT_OMISSION = "[earlier tool output omitted to fit context]";
type WireMessage = {
    role: string;
    content: string;
};
export declare const computeEffectiveOutputReserve: (reservedOutputTokenSpace: number | null | undefined) => number;
/** Drop oldest tool bodies first when over the char budget; preserve system, last 2 user turns, last 3 tools. */
export declare const elideOldestToolResultsFirst: (messages: WireMessage[], charBudget: number) => void;
export {};
//# sourceMappingURL=wire-message-trim.d.ts.map