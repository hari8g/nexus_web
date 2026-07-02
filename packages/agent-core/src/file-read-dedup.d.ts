import { RawToolParamsObj } from '@nexus/shared-types';
export type FileReadRecord = {
    count: number;
    ranges: string[];
    totalFileLen?: number;
};
export declare const readFileUriKey: (filePath: string) => string;
export declare const formatReadFileRange: (startLine: number | null | undefined, endLine: number | null | undefined) => string;
export declare const extractReadFileUriFromRawParams: (rawParams: RawToolParamsObj) => string | undefined;
export declare const trackFileRead: (fileReads: Map<string, FileReadRecord>, filePath: string, startLine: number | null | undefined, endLine: number | null | undefined, totalFileLen?: number) => void;
export declare const recordFileReadSize: (fileReads: Map<string, FileReadRecord>, filePath: string, totalFileLen: number) => void;
export declare const shouldSkipDuplicateFileRead: (fileReads: Map<string, FileReadRecord>, filePath: string, startLine: number | null, endLine: number | null) => {
    skip: boolean;
    message?: string;
};
export declare const buildRepeatFileReadHint: (fileReads: Map<string, FileReadRecord>) => string;
//# sourceMappingURL=file-read-dedup.d.ts.map