import type { ChatMode } from '@nexus/shared-types';
export declare const MAX_EDIT_COMPLETION_NUDGES = 2;
export type EditCompletionTracker = {
    /** edit_file / rewrite_file started streaming but never completed */
    interruptedEditTool: boolean;
    /** tool JSON arrived but content param was missing (usually output token truncation) */
    truncatedEditTool: boolean;
    nudgeCount: number;
    /** consecutive edit/rewrite tool failures this run */
    failedEditAttempts: number;
};
export declare const createEditCompletionTracker: () => EditCompletionTracker;
export declare const markInterruptedEditTool: (tracker: EditCompletionTracker) => void;
export declare const markTruncatedEditTool: (tracker: EditCompletionTracker) => void;
export declare const markFailedEditAttempt: (tracker: EditCompletionTracker) => void;
export declare const MAX_FAILED_EDIT_ATTEMPTS = 2;
export declare const isMissingEditContentError: (toolName: string, errorMessage: string) => boolean;
export declare const detectEditIntentFromText: (text: string) => boolean;
export declare const isEditToolName: (name: string) => boolean;
export declare const needsEditCompletion: (opts: {
    tracker: EditCompletionTracker;
    fileEditCounts: Map<string, number>;
    readOnlyCallCount: number;
    userMessage: string;
    chatMode: ChatMode;
}) => boolean;
export declare const buildEditCompletionHint: (opts: {
    interruptedEditTool: boolean;
    truncatedEditTool?: boolean;
}) => string;
//# sourceMappingURL=agent-edit-completion-hints.d.ts.map