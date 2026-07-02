import { isEditToolName } from './agent-edit-completion-hints.js';
/** Filter DevTools console with: Trove edit */
export const EDIT_DIAGNOSTICS_PREFIX = '[Trove edit]';
const summarizeRawParams = (rawParams) => {
    if (!rawParams) {
        return { paramKeys: 'none' };
    }
    const keys = Object.keys(rawParams);
    const detail = {
        paramKeys: keys.join(',') || 'none',
    };
    for (const key of keys) {
        const val = rawParams[key];
        if (typeof val === 'string') {
            detail[`${key}Len`] = val.length;
        }
    }
    return detail;
};
export const summarizeEditToolCall = (toolCall) => {
    if (!toolCall) {
        return { hasToolCall: false };
    }
    return {
        hasToolCall: true,
        toolName: toolCall.name,
        toolId: toolCall.id,
        isDone: toolCall.isDone,
        doneParams: toolCall.doneParams.join(',') || 'none',
        ...summarizeRawParams(toolCall.rawParams),
    };
};
export const logEditDiagnostic = (stage, detail = {}) => {
    console.info(`${EDIT_DIAGNOSTICS_PREFIX} ${stage}`, detail);
};
export const warnEditDiagnostic = (stage, detail = {}) => {
    console.warn(`${EDIT_DIAGNOSTICS_PREFIX} ${stage}`, detail);
};
export const errorEditDiagnostic = (stage, detail = {}) => {
    console.error(`${EDIT_DIAGNOSTICS_PREFIX} ${stage}`, detail);
};
export const pathForLog = (filePath) => {
    if (!filePath) {
        return undefined;
    }
    return String(filePath);
};
export const shouldTraceEditToolCall = (toolCall) => Boolean(toolCall && isEditToolName(toolCall.name));
//# sourceMappingURL=agent-edit-diagnostics.js.map