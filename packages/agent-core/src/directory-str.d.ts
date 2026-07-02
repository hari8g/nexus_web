import type { BuiltinToolCallParams, BuiltinToolResultType } from '@nexus/shared-types';
export declare const computeDirectoryTree1Deep: (rootPath: string, pageNumber?: number) => Promise<BuiltinToolResultType["ls_dir"]>;
export declare const stringifyDirectoryTree1Deep: (params: BuiltinToolCallParams["ls_dir"], result: BuiltinToolResultType["ls_dir"]) => string;
export declare class DirectoryStrService {
    private cachedDirectoryStr;
    private cachedWasCutOff;
    private cachedKey;
    private workspaceRoots;
    constructor(workspaceRoots: string[]);
    setWorkspaceRoots(roots: string[]): void;
    invalidateCache(): void;
    getDirectoryStrTool(dirPath: string): Promise<string>;
    getAllDirectoriesStr(opts: {
        cutOffMessage: string;
        openedPaths?: string[];
        lightweight?: boolean;
    }): Promise<string>;
    getAllPathsInDirectory(dirPath: string, maxResults: number): Promise<string[]>;
}
export type { DirectoryStrService as IDirectoryStrService };
//# sourceMappingURL=directory-str.d.ts.map