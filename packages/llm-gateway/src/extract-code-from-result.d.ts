export declare class SurroundingsRemover {
    readonly originalS: string;
    i: number;
    j: number;
    constructor(s: string);
    value(): string;
    removePrefix: (prefix: string) => boolean;
    removeSuffix: (suffix: string) => boolean;
    removeFromStartUntilFullMatch: (until: string, alsoRemoveUntilStr: boolean) => boolean;
    removeCodeBlock: () => boolean;
    deltaInfo: (recentlyAddedTextLen: number) => readonly [string, string];
}
export declare const extractCodeFromRegular: ({ text, recentlyAddedTextLen }: {
    text: string;
    recentlyAddedTextLen: number;
}) => [string, string, string];
export declare const extractCodeFromFIM: ({ text, recentlyAddedTextLen, midTag, }: {
    text: string;
    recentlyAddedTextLen: number;
    midTag: string;
}) => [string, string, string];
export type ExtractedSearchReplaceBlock = {
    state: 'writingOriginal' | 'writingFinal' | 'done';
    orig: string;
    final: string;
};
export declare const endsWithAnyPrefixOf: (str: string, anyPrefix: string) => string | null;
export declare const extractSearchReplaceBlocks: (str: string) => ExtractedSearchReplaceBlock[];
//# sourceMappingURL=extract-code-from-result.d.ts.map