import type { WorkspaceProfile } from '@nexus/shared-types';
/** Best-guess preview URL when terminal output has not reported a port yet. */
export declare function inferDefaultPreviewUrl(profile: WorkspaceProfile | null): string;
export declare function suggestedInstallCommand(profile: WorkspaceProfile | null): string | undefined;
export declare function suggestedStartCommand(profile: WorkspaceProfile | null): string | undefined;
export declare function canBootstrapPreview(profile: WorkspaceProfile | null): boolean;
export declare function detectPackageManager(workspaceRoot: string): Promise<string>;
export declare function workspaceNeedsInstall(workspaceRoot: string): Promise<boolean>;
/** Minimal workspace profile from package.json when RIAF has not indexed yet. */
export declare function readPackageJsonProfile(workspaceRoot: string): Promise<WorkspaceProfile | null>;
//# sourceMappingURL=preview-bootstrap.d.ts.map