import { RawToolParamsObj } from '@nexus/shared-types';
import { ToolName } from '@nexus/shared-types';
import { FileReadRecord } from './file-read-dedup.js';
import type { GlobalSettings } from '@nexus/shared-types';
export declare const REPEAT_READ_THRESHOLD = 2;
export type ReadOnlyCallCounts = {
    signatures: Map<string, number>;
    total: number;
    fileReads: Map<string, FileReadRecord>;
};
export declare const createReadOnlyCallCounts: () => ReadOnlyCallCounts;
export declare const trackReadOnlyCall: (counts: ReadOnlyCallCounts, toolName: ToolName, rawParams: RawToolParamsObj) => void;
export declare const buildRepeatReadHint: (counts: ReadOnlyCallCounts) => string;
export declare const buildExplorationBudgetHint: (counts: ReadOnlyCallCounts, maxReadOnlyCalls?: number, settings?: GlobalSettings) => string;
export declare const buildAgentTailHints: (opts: {
    repeatEditHint: string;
    repeatReadHint: string;
    repeatFileReadHint: string;
    largeFileEditHint?: string;
    explorationBudgetHint: string;
    sandboxVerificationHint?: string;
    editCompletionHint?: string;
}) => string;
//# sourceMappingURL=agent-read-hints.d.ts.map