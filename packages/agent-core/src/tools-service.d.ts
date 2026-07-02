import { RiafService } from '@nexus/waif';
import type { BuiltinToolCallParams, BuiltinToolName, BuiltinToolResultType, RawToolParamsObj, NexusSettingsState } from '@nexus/shared-types';
import { DirectoryStrService } from './directory-str.js';
export type PtyManager = {
    runCommand: (command: string, cwd: string, terminalId: string, onOutput: (data: string) => void) => Promise<{
        exitCode: number;
        output: string;
    }>;
    openPersistentTerminal: (cwd: string) => string;
    runPersistentCommand: (id: string, command: string, onOutput: (data: string) => void) => Promise<void>;
    killTerminal: (id: string) => void;
};
type ValidateBuiltinParams = {
    [T in BuiltinToolName]: (p: RawToolParamsObj) => BuiltinToolCallParams[T];
};
type CallBuiltinTool = {
    [T in BuiltinToolName]: (p: BuiltinToolCallParams[T]) => Promise<{
        result: BuiltinToolResultType[T] | Promise<BuiltinToolResultType[T]>;
        interruptTool?: () => void;
    }>;
};
type BuiltinToolResultToString = {
    [T in BuiltinToolName]: (p: BuiltinToolCallParams[T], result: Awaited<BuiltinToolResultType[T]>) => string;
};
export declare class ToolsService {
    validateParams: ValidateBuiltinParams;
    callTool: CallBuiltinTool;
    stringOfResult: BuiltinToolResultToString;
    private _workspaceRoots;
    get workspaceRoots(): readonly string[];
    private readonly ptyManager;
    private readonly riafService;
    private readonly directoryStrService;
    private settings;
    private readonly onApprovalRequired?;
    private readonly onFileChanged?;
    private persistentTerminalIds;
    private cachedWorkspaceProfile;
    private fileContentCache;
    private liveTerminalOutputHandler;
    setLiveTerminalOutputHandler(handler: ((command: string, output: string) => void) | null): void;
    constructor(opts: {
        ptyManager: PtyManager;
        riafService: RiafService;
        workspaceRoots: string[];
        directoryStrService?: DirectoryStrService;
        settings?: NexusSettingsState;
        onApprovalRequired?: (toolName: BuiltinToolName, params: unknown) => Promise<boolean>;
        onFileChanged?: (filePath: string, changeType: 'edit' | 'create' | 'delete', beforeContent?: string) => void;
    });
    updateSettings(settings: NexusSettingsState): void;
    mergeWorkspaceRoots(paths: string[]): void;
    setWorkspaceRoot(rootPath: string): void;
    /** Return read_file tool output from cache (for duplicate-read skips). */
    readFileFromCache(params: BuiltinToolCallParams['read_file']): string | null;
    getCachedFileContent(filePath: string): string | undefined;
    /** Snapshot current workspace file state for user-edit checkpoints. */
    buildUserCheckpointSnapshots(): Promise<Record<string, string | undefined>>;
    /** Read current file contents for checkpoint snapshots (before edits). */
    readFileSnapshot(filePath: string): Promise<string | undefined>;
    private _refreshCachedProfile;
    private listPersistentTerminalIds;
    private createPersistentTerminal;
    private killPersistentTerminal;
    private runTerminalCommand;
    private notifyFileChanged;
}
export {};
//# sourceMappingURL=tools-service.d.ts.map