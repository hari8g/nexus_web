import type { AgentDeliverySummary, BuiltinToolCallParams, TerminalResolveReason, WorkspaceProfile } from '@nexus/shared-types';
import { buildDeliveryNextStepsMessage } from './agent-delivery-next-steps.js';
export type TerminalToolParams = BuiltinToolCallParams['run_command'] | BuiltinToolCallParams['run_persistent_command'];
export type TerminalToolResult = {
    result: string;
    resolveReason: TerminalResolveReason;
    autoPersistentTerminalId?: string;
};
export type WorkspacePreviewAdapter = {
    probePreviewUrl: (url: string, timeoutMs?: number) => Promise<boolean>;
    openPreview: (url: string) => Promise<boolean>;
    tryOpenFromTerminalOutput: (output: string, command?: string) => Promise<boolean>;
    getActivePreviewUrl: () => string | undefined;
};
export type PtyRestartAdapter = {
    persistentTerminalExists: (id: string) => boolean;
    listPersistentTerminalIds: () => string[];
    createPersistentTerminal: (cwd?: string | null) => Promise<string>;
    runPersistentCommand: (terminalId: string, command: string) => Promise<void>;
    /** One-shot command (e.g. npm install) in the workspace directory. */
    runSyncCommand?: (command: string, cwd?: string | null) => Promise<{
        exitCode: number;
        output: string;
    }>;
    shouldRunInstall?: (cwd: string | null) => Promise<boolean>;
};
export type AgentDeliveryDeps = {
    getWorkspaceProfile?: () => WorkspaceProfile | null | Promise<WorkspaceProfile | null>;
    preview?: WorkspacePreviewAdapter;
    terminal?: PtyRestartAdapter;
    onNotify?: (message: string, level: 'info' | 'warning') => void;
    onChange?: (delivery: AgentDeliverySummary | null) => void;
};
export declare class AgentDeliveryService {
    private deliveryByThread;
    private bootstrapInProgress;
    private deps;
    constructor(deps?: AgentDeliveryDeps);
    setOnChange(handler: AgentDeliveryDeps['onChange']): void;
    getDelivery(threadId: string): AgentDeliverySummary | null;
    clearDelivery(threadId: string): void;
    private mergeDelivery;
    private suggestedServerCommand;
    /** Run install → dev server → probe → open preview after code changes. */
    bootstrapPreview(threadId: string): Promise<void>;
    private waitForPreviewUrl;
    private resolvePersistentTerminalId;
    private restartDevServer;
    private openPreviewInEditor;
    ensurePreviewLive(threadId: string): Promise<{
        opened: boolean;
        restartedServer: boolean;
    }>;
    handleLiveTerminalOutput(threadId: string, command: string, output: string): void;
    handleTerminalToolResult(threadId: string, toolName: 'run_command' | 'run_persistent_command', params: TerminalToolParams, result: TerminalToolResult): Promise<void>;
    finalizeDelivery(threadId: string): void;
    setPendingDiffs(threadId: string, pendingDiffCount: number, filesChanged: string[]): void;
    getNextStepsMessage(threadId: string): string | null;
}
export { buildDeliveryNextStepsMessage };
//# sourceMappingURL=agent-delivery.d.ts.map