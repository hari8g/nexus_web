import { isReadOnlyBatchTool, toolCallDedupKey } from './parallel-read-batch.js';
import { DEFAULT_MAX_READONLY_CALLS } from './agent-loop-limits.js';
import { getEffectiveMaxReadOnlyCalls } from './light-agent.js';
import { extractReadFileUriFromRawParams, trackFileRead, } from './file-read-dedup.js';
export const REPEAT_READ_THRESHOLD = 2;
export const createReadOnlyCallCounts = () => ({
    signatures: new Map(),
    total: 0,
    fileReads: new Map(),
});
export const trackReadOnlyCall = (counts, toolName, rawParams) => {
    if (!isReadOnlyBatchTool(toolName)) {
        return;
    }
    const key = toolCallDedupKey(toolName, rawParams);
    counts.signatures.set(key, (counts.signatures.get(key) ?? 0) + 1);
    counts.total += 1;
    if (toolName === 'read_file') {
        const uriKey = extractReadFileUriFromRawParams(rawParams);
        if (uriKey) {
            const startLine = rawParams.startLine != null ? Number(rawParams.startLine) : null;
            const endLine = rawParams.endLine != null ? Number(rawParams.endLine) : null;
            trackFileRead(counts.fileReads, uriKey, Number.isFinite(startLine) ? startLine : null, Number.isFinite(endLine) ? endLine : null);
        }
    }
};
export const buildRepeatReadHint = (counts) => {
    const repeated = [...counts.signatures.entries()]
        .filter(([, count]) => count >= REPEAT_READ_THRESHOLD)
        .map(([key]) => key.split(':')[0]);
    if (repeated.length === 0) {
        return '';
    }
    const uniqueTools = [...new Set(repeated)].join(', ');
    return `\n\n<agent_hints>
You already ran the same read/search tool(s) this run (${uniqueTools}). Use the results you already have, or try a different approach — do not repeat identical calls.
</agent_hints>`;
};
export const buildExplorationBudgetHint = (counts, maxReadOnlyCalls = DEFAULT_MAX_READONLY_CALLS, settings) => {
    const budget = settings ? getEffectiveMaxReadOnlyCalls(settings) : maxReadOnlyCalls;
    if (counts.total < budget) {
        return '';
    }
    return `\n\n<agent_hints>
You have made ${counts.total} read/search calls this run. Stop exploring — use what you have learned to act (edit, run commands) or conclude with your findings.
</agent_hints>`;
};
export const buildAgentTailHints = (opts) => {
    return (opts.repeatEditHint + opts.repeatReadHint + opts.repeatFileReadHint + (opts.largeFileEditHint ?? '') + opts.explorationBudgetHint + (opts.sandboxVerificationHint ?? '') + (opts.editCompletionHint ?? '')).trim();
};
//# sourceMappingURL=agent-read-hints.js.map