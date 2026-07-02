import type { BuiltinToolCallParams, BuiltinToolName, ChatMode, InternalToolInfo } from '@nexus/shared-types';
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
//# sourceMappingURL=prompts-tools.d.ts.map