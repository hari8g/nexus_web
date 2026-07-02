import { CodeChunk, ExtractedSymbol, FileMetadataEntry } from '@nexus/shared-types';
declare const SKIP_LANGUAGES: Set<string>;
export { SKIP_LANGUAGES };
export declare const supportsSymbolExtraction: (language: string | null | undefined) => boolean;
export declare const chunkFile: (workspaceHash: string, filePath: string, content: string, language: string | null) => CodeChunk[];
export declare const extractSymbolsFromFile: (workspaceHash: string, filePath: string, content: string, language: string | null) => ExtractedSymbol[];
export declare const buildChunksForWorkspace: (workspaceRoot: string, workspaceHash: string, fileMeta: FileMetadataEntry[]) => CodeChunk[];
//# sourceMappingURL=code-chunker.d.ts.map