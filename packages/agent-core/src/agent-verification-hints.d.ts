import type { WorkspaceProfile } from '@nexus/shared-types';
import type { TerminalResolveReason } from '@nexus/shared-types';
export declare const MAX_SANDBOX_VERIFICATION_NUDGES = 3;
export type SandboxVerificationTracker = {
    codeChangesMade: boolean;
    sandboxVerified: boolean;
    nudgeCount: number;
};
export declare const createSandboxVerificationTracker: () => SandboxVerificationTracker;
export declare const isLocalhostCurlCommand: (command: string) => boolean;
export declare const isSandboxVerificationCommand: (command: string) => boolean;
export declare const markSandboxCodeChange: (tracker: SandboxVerificationTracker) => void;
export declare const markSandboxVerified: (tracker: SandboxVerificationTracker, command: string, output: string, resolveReason: TerminalResolveReason) => void;
export declare const needsSandboxVerification: (tracker: SandboxVerificationTracker, fileEditCounts: Map<string, number>, profile: WorkspaceProfile | null) => boolean;
export declare const buildSandboxVerificationHint: (profile: WorkspaceProfile | null) => string;
//# sourceMappingURL=agent-verification-hints.d.ts.map