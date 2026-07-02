import type { DirectoryStrService } from './directory-str.js';
import type { StagingSelection } from '@nexus/shared-types';
import { RawToolParamsObj } from '@nexus/shared-types';
import { BuiltinToolCallParams, BuiltinToolName, ToolName } from '@nexus/shared-types';
import { ChatMode } from '@nexus/shared-types';
import { type WorkspaceProfile } from '@nexus/shared-types';
export declare const tripleTick: string[];
export declare const MAX_DIRSTR_CHARS_TOTAL_BEGINNING = 20000;
export declare const MAX_DIRSTR_CHARS_TOTAL_TOOL = 20000;
export declare const MAX_DIRSTR_RESULTS_TOTAL_BEGINNING = 100;
export declare const MAX_DIRSTR_RESULTS_TOTAL_TOOL = 100;
export declare const MAX_FILE_CHARS_PAGE = 500000;
export declare const MAX_CHILDREN_URIs_PAGE = 500;
export declare const MAX_TERMINAL_CHARS = 100000;
/** Default inactivity timeout for quick shell commands (grep, git status, etc.) */
export declare const MAX_TERMINAL_INACTIVE_TIME = 30;
/** Inactivity timeout for compile/build/test/install commands that may run silently for minutes */
export declare const MAX_TERMINAL_INACTIVE_TIME_LONG = 600;
/** Hard cap — command is killed even if output keeps streaming */
export declare const MAX_TERMINAL_COMMAND_TIME = 1800;
/** Seconds to wait before returning a snapshot for persistent / dev-server commands (process keeps running). */
export declare const MAX_TERMINAL_BG_COMMAND_TIME = 45;
export declare const DEV_SERVER_COMMAND_PATTERN: RegExp;
export declare const SERVER_READY_OUTPUT_PATTERN: RegExp;
export declare const isLongRunningTerminalCommand: (command: string) => boolean;
export declare const isBackgroundShellCommand: (command: string) => boolean;
export declare const isDevServerCommand: (command: string) => boolean;
export declare const stripBackgroundShellSuffix: (command: string) => string;
export declare const getTerminalInactiveTimeoutSeconds: (command: string) => number;
/** Package manager install/ci/add commands — must verify output, not just exit code. */
export declare const isPackageInstallCommand: (command: string) => boolean;
/** Heuristic: npm/pnpm/yarn install output indicates packages were actually installed. */
export declare const packageInstallLooksSuccessful: (output: string) => boolean;
/** Whether terminal output + exit code indicate the command truly succeeded (guards false OSC/cmdCap positives). */
export declare const terminalCommandLooksSuccessful: (command: string, output: string, exitCode: number) => boolean;
export declare const MAX_PREFIX_SUFFIX_CHARS = 20000;
export declare const ORIGINAL = "<<<<<<< ORIGINAL";
export declare const DIVIDER = "=======";
export declare const FINAL = ">>>>>>> UPDATED";
export type InternalToolInfo = {
    name: string;
    description: string;
    params: {
        [paramName: string]: {
            description: string;
        };
    };
    mcpServerName?: string;
};
export type SnakeCase<S extends string> = S extends 'URI' ? 'uri' : S extends `${infer Prefix}URI` ? `${SnakeCase<Prefix>}_uri` : S extends `${infer C}${infer Rest}` ? `${C extends Lowercase<C> ? C : `_${Lowercase<C>}`}${SnakeCase<Rest>}` : S;
export type SnakeCaseKeys<T extends Record<string, any>> = {
    [K in keyof T as SnakeCase<Extract<K, string>>]: T[K];
};
export declare const builtinTools: {
    [T in keyof BuiltinToolCallParams]: {
        name: string;
        description: string;
        params: Partial<{
            [paramName in keyof SnakeCaseKeys<BuiltinToolCallParams[T]>]: {
                description: string;
            };
        }>;
    };
};
export declare const builtinToolNames: BuiltinToolName[];
export declare const isABuiltinToolName: (toolName: string) => toolName is BuiltinToolName;
export declare const availableTools: (chatMode: ChatMode | null, mcpTools: InternalToolInfo[] | undefined) => InternalToolInfo[] | undefined;
export declare const reParsedToolXMLString: (toolName: ToolName, toolParams: RawToolParamsObj) => string;
export declare function serializeWorkspaceProfileForPrompt(profile: WorkspaceProfile | null, mode: ChatMode): string;
export declare function buildRepoContextBlock(profile: WorkspaceProfile | null, mode?: ChatMode): string;
export declare function buildWorkspaceRulesBlock(workspaceRules: string | null): string;
export declare function buildUserMemoryBlock(userMemory: string | null): string;
/** Reminder appended to edit tool results so the agent verifies before finishing. */
export declare function buildVerificationReminder(profile: WorkspaceProfile | null): string;
type ChatSystemMessageOpts = {
    workspaceFolders: string[];
    directoryStr: string;
    openedURIs: string[];
    activeURI: string | undefined;
    persistentTerminalIDs: string[];
    chatMode: ChatMode;
    mcpTools: InternalToolInfo[] | undefined;
    includeXMLToolDefinitions: boolean;
    repoProfile?: WorkspaceProfile | null;
    workspaceRules?: string | null;
    userMemory?: string | null;
    repoProfileMode?: ChatMode;
};
export declare const chat_systemMessage_stable: ({ workspaceFolders, chatMode: mode, mcpTools, includeXMLToolDefinitions, repoProfile, workspaceRules, userMemory, repoProfileMode }: Omit<ChatSystemMessageOpts, "openedURIs" | "directoryStr" | "activeURI" | "persistentTerminalIDs">) => string;
export declare const chat_systemMessage_volatile: ({ openedURIs, directoryStr, activeURI, persistentTerminalIDs, chatMode: mode }: Pick<ChatSystemMessageOpts, "openedURIs" | "directoryStr" | "activeURI" | "persistentTerminalIDs" | "chatMode">) => string;
export declare const chat_systemMessage: (opts: ChatSystemMessageOpts) => string;
export declare const DEFAULT_FILE_SIZE_LIMIT = 2000000;
export declare const readFileContents: (filePath: string, fileSizeLimit: number) => Promise<{
    content: string;
    wasCutOff: boolean;
}>;
/** Detects @filename.ts patterns in message text that do not resolve in the workspace. */
export declare const findUnresolvedAtMentionsInText: (instructions: string, opts: {
    workspaceFolderPaths: string[];
}) => Promise<string | null>;
export declare const messageOfSelection: (s: StagingSelection, opts: {
    directoryStrService: DirectoryStrService;
    folderOpts: {
        maxChildren: number;
        maxCharsPerFile: number;
    };
}) => Promise<string>;
export declare const chat_userMessageContent: (instructions: string, currSelns: StagingSelection[] | null, opts: {
    directoryStrService: DirectoryStrService;
}) => Promise<string>;
export declare const rewriteCode_systemMessage = "You are a coding assistant that re-writes an entire file to make a change. You are given the original file `ORIGINAL_FILE` and a change `CHANGE`.\n\nDirections:\n1. Please rewrite the original file `ORIGINAL_FILE`, making the change `CHANGE`. You must completely re-write the whole file.\n2. Keep all of the original comments, spaces, newlines, and other details whenever possible.\n3. ONLY output the full new file. Do not add any other explanations or text.\n";
export declare const rewriteCode_userMessage: ({ originalCode, applyStr, language }: {
    originalCode: string;
    applyStr: string;
    language: string;
}) => string;
export declare const searchReplaceGivenDescription_systemMessage: string;
export declare const searchReplaceGivenDescription_userMessage: ({ originalCode, applyStr }: {
    originalCode: string;
    applyStr: string;
}) => string;
export declare const voidPrefixAndSuffix: ({ fullFileStr, startLine, endLine }: {
    fullFileStr: string;
    startLine: number;
    endLine: number;
}) => {
    prefix: string;
    suffix: string;
};
export type QuickEditFimTagsType = {
    preTag: string;
    sufTag: string;
    midTag: string;
};
export declare const defaultQuickEditFimTags: QuickEditFimTagsType;
export declare const ctrlKStream_systemMessage: ({ quickEditFIMTags: { preTag, midTag, sufTag } }: {
    quickEditFIMTags: QuickEditFimTagsType;
}) => string;
export declare const ctrlKStream_userMessage: ({ selection, prefix, suffix, instructions, fimTags, language }: {
    selection: string;
    prefix: string;
    suffix: string;
    instructions: string;
    fimTags: QuickEditFimTagsType;
    language: string;
}) => string;
export declare const gitCommitMessage_systemMessage: string;
/**
 * Create a user message for the LLM to generate a commit message. The message contains instructions git diffs, and git metadata to provide context.
 *
 * @param stat - Summary of Changes (git diff --stat)
 * @param sampledDiffs - Sampled File Diffs (Top changed files)
 * @param branch - Current Git Branch
 * @param log - Last 5 commits (excluding merges)
 * @returns A prompt for the LLM to generate a commit message.
 *
 * @example
 * // Sample output (truncated for brevity)
 * const prompt = gitCommitMessage_userMessage("fileA.ts | 10 ++--", "diff --git a/fileA.ts...", "main", "abc123|Fix bug|2025-01-01\n...")
 *
 * // Result:
 * Based on the following Git changes, write a clear, concise commit message that accurately summarizes the intent of the code changes.
 *
 * Section 1 - Summary of Changes (git diff --stat):
 * fileA.ts | 10 ++--
 *
 * Section 2 - Sampled File Diffs (Top changed files):
 * diff --git a/fileA.ts b/fileA.ts
 * ...
 *
 * Section 3 - Current Git Branch:
 * main
 *
 * Section 4 - Last 5 Commits (excluding merges):
 * abc123|Fix bug|2025-01-01
 * def456|Improve logging|2025-01-01
 * ...
 */
export declare const gitCommitMessage_userMessage: (stat: string, sampledDiffs: string, branch: string, log: string) => string;
export {};
//# sourceMappingURL=prompts.d.ts.map