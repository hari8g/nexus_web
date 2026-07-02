import type { CodebaseSearchResult, CodeChunk, ExtractedSymbol, FileMetadataEntry, WorkspaceProfile } from '@nexus/shared-types';
export declare const hashWorkspaceRoot: (workspaceRoot: string) => string;
export declare class RiafDatabase {
    private readonly db;
    constructor(dbPath: string);
    close(): void;
    private _run;
    private _get;
    private _all;
    private _migrate;
    private _migrateLegacyKnowledgeGraph;
    private _ensureCurrentSymbolsSchema;
    private _tableExists;
    private _tableHasColumn;
    private _ftsSupportsWorkspaceFilter;
    private _ensureFtsTable;
    private _rowToProfile;
    getWorkspaceProfile(workspaceHash: string): WorkspaceProfile | null;
    getFileMetadata(workspaceHash: string): FileMetadataEntry[];
    getFileHashes(workspaceHash: string): Map<string, string>;
    upsertFileHash(workspaceHash: string, filePath: string, contentHash: string): void;
    replaceSymbolsForFile(workspaceHash: string, filePath: string, symbols: ExtractedSymbol[]): void;
    getFileOutline(workspaceHash: string, filePath: string): ExtractedSymbol[];
    getSymbol(workspaceHash: string, filePath: string, symbolName: string): ExtractedSymbol | null;
    searchSymbols(workspaceHash: string, query: string, maxResults?: number): ExtractedSymbol[];
    upsertWorkspaceProfile(workspaceHash: string, profile: WorkspaceProfile, fileMeta: FileMetadataEntry[]): void;
    updateSummaries(workspaceHash: string, projectPurpose: string | null, architectureSummary: string | null): void;
    markStale(workspaceHash: string): void;
    getChunkCount(workspaceHash: string): number;
    replaceChunks(workspaceHash: string, chunks: CodeChunk[]): void;
    searchCodebase(workspaceHash: string, query: string, limit: number): CodebaseSearchResult[];
    deleteFileChunks(workspaceHash: string, filePath: string): void;
    deleteFileSymbols(workspaceHash: string, filePath: string): void;
}
export declare const getRiafDbPath: (userDataPath: string) => string;
//# sourceMappingURL=riaf-db.d.ts.map