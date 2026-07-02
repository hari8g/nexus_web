import type { RawToolCallObj } from '@nexus/shared-types';
/** Filter DevTools console with: Nexus edit */
export declare const EDIT_DIAGNOSTICS_PREFIX = "[Nexus edit]";
export type EditDiagnosticStage = 'stream_start' | 'stream_progress' | 'llm_final' | 'stream_interrupted' | 'completion_nudge' | 'tool_dispatch' | 'tool_validate_ok' | 'tool_validate_fail' | 'tool_approval_blocked' | 'tool_execute_start' | 'tool_execute_done' | 'tool_execute_error' | 'apply_diffzone_skip' | 'apply_start' | 'apply_blocks' | 'apply_done' | 'apply_error' | 'auto_accept';
type EditDiagnosticDetail = Record<string, string | number | boolean | null | undefined>;
export declare const summarizeEditToolCall: (toolCall: RawToolCallObj | null | undefined) => EditDiagnosticDetail;
export declare const logEditDiagnostic: (stage: EditDiagnosticStage, detail?: EditDiagnosticDetail) => void;
export declare const warnEditDiagnostic: (stage: EditDiagnosticStage, detail?: EditDiagnosticDetail) => void;
export declare const errorEditDiagnostic: (stage: EditDiagnosticStage, detail?: EditDiagnosticDetail & {
    error?: string;
}) => void;
export declare const pathForLog: (filePath: string | undefined) => string | undefined;
export declare const shouldTraceEditToolCall: (toolCall: RawToolCallObj | null | undefined) => boolean;
export {};
//# sourceMappingURL=agent-edit-diagnostics.d.ts.map