/** Default hard cap on agent loop iterations (LLM turns) per user message. */
export declare const DEFAULT_MAX_AGENT_ITERATIONS = 25;
/** Default read-only tool calls before injecting an exploration budget hint. */
export declare const DEFAULT_MAX_READONLY_CALLS = 12;
/** Default consecutive tool failures before stopping the agent loop. */
export declare const DEFAULT_MAX_CONSECUTIVE_TOOL_FAILS = 3;
/** Default silence window before aborting a stalled LLM stream. */
export declare const DEFAULT_LLM_STREAM_STALL_TIMEOUT_MS = 60000;
/** Large rewrite_file / edit_file tool JSON can take several minutes to stream. */
export declare const EDIT_LLM_STREAM_STALL_TIMEOUT_MS = 300000;
export declare const getLlmStreamStallTimeoutMs: (baseTimeoutMs: number, editToolStreaming: boolean) => number;
//# sourceMappingURL=agent-loop-limits.d.ts.map