import type { InternalToolInfo, OnFinalMessage, OnText, ChatMode } from '@nexus/shared-types';
export declare const extractReasoningWrapper: (onText: OnText, onFinalMessage: OnFinalMessage, thinkTags: [string, string]) => {
    newOnText: OnText;
    newOnFinalMessage: OnFinalMessage;
};
export declare const extractXMLToolsWrapper: (onText: OnText, onFinalMessage: OnFinalMessage, chatMode: ChatMode | null, mcpTools: InternalToolInfo[] | undefined) => {
    newOnText: OnText;
    newOnFinalMessage: OnFinalMessage;
};
//# sourceMappingURL=extract-grammar.d.ts.map