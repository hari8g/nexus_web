import { FileMetadataEntry, FrameworkEntry } from '@nexus/shared-types';
export type RawScanResult = {
    languages: string[];
    frameworks: FrameworkEntry[];
    packageManagers: string[];
    fileMeta: FileMetadataEntry[];
    totalLoc: number;
    fileCount: number;
};
export declare const scanWorkspace: (workspaceRoot: string) => RawScanResult;
//# sourceMappingURL=workspace-scanner.d.ts.map