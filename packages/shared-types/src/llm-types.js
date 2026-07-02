// Port from: trove_v1/src/vs/workbench/contrib/trove/common/sendLLMMessageTypes.ts
// Changes: removed VS Code service imports; InternalToolInfo and LLMMessageUsage inlined
export const errorDetails = (fullError) => {
    if (fullError === null) {
        return null;
    }
    if (typeof fullError === 'object') {
        if (Object.keys(fullError).length === 0)
            return null;
        return JSON.stringify(fullError, null, 2);
    }
    if (typeof fullError === 'string') {
        return null;
    }
    return null;
};
export const getErrorMessage = (error) => {
    if (error instanceof Error)
        return `${error.name}: ${error.message}`;
    return `${error}`;
};
//# sourceMappingURL=llm-types.js.map