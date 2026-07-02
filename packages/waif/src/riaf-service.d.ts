import type { CodebaseSearchResult, ExtractedSymbol, WorkspaceProfile } from '@nexus/shared-types';
export type RiafProgress = {
    phase: string;
    filesIndexed: number;
    totalFiles: number;
};
export type OnRiafProgress = (workspacePath: string, progress: RiafProgress) => void;
export type SummaryGenerator = (systemPrompt: string, userContent: string) => Promise<string | null>;
export type RiafServiceOptions = {
    summaryGenerator?: SummaryGenerator;
    memoryFilePath?: string;
};
export declare class RiafService {
    private readonly db;
    private readonly onProgress;
    private readonly summaryGenerator?;
    private readonly memoryFilePath?;
    private readonly scanInProgress;
    private cachedUserMemory;
    constructor(dbPath: string, onProgress: OnRiafProgress, options?: RiafServiceOptions);
    teardown(): void;
    indexWorkspace(rootPath: string): Promise<void>;
    getProfile(workspaceRoot: string): Promise<WorkspaceProfile | null>;
    refreshProfile(workspaceRoot: string): Promise<WorkspaceProfile>;
    getWorkspaceProfile(rootPath: string): Promise<WorkspaceProfile | null>;
    searchCodebase(rootPath: string, query: string, maxResults?: number): Promise<CodebaseSearchResult[]>;
    getChunkCount(workspaceRoot: string): Promise<number>;
    getFileOutline(workspaceRoot: string, filePath: string): Promise<ExtractedSymbol[]>;
    getSymbol(workspaceRoot: string, filePath: string, symbolName: string): Promise<ExtractedSymbol | null>;
    searchSymbols(rootPath: string, query: string, maxResults?: number): Promise<ExtractedSymbol[]>;
    getUserMemory(): string | null;
    appendToUserMemory(text: string): Promise<void>;
    private _ensureScan;
    private _scanWorkspace;
    private _ensureChunksIndexed;
    private _indexSymbolsIncremental;
    private _loadUserMemory;
}
//# sourceMappingURL=riaf-service.d.ts.map