import { ToolName } from '@nexus/shared-types';
export declare const REPEAT_EDIT_THRESHOLD = 2;
/** Files larger than this should use chunked edit_file, not rewrite_file or one big edit. */
export declare const LARGE_FILE_EDIT_THRESHOLD_CHARS = 3000;
export declare const trackFileEdit: (counts: Map<string, number>, toolName: ToolName, toolParams: Record<string, unknown>) => void;
export declare const buildRepeatEditHint: (fileEditCounts: Map<string, number>) => string;
export declare const buildLargeFileEditHint: (fileReads: Map<string, {
    totalFileLen?: number;
}>) => string;
//# sourceMappingURL=agent-edit-hints.d.ts.map