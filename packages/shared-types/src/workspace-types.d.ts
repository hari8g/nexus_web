export type WorkspaceMemory = {
    workspacePath: string;
    summary: string;
    queryStyles: string[];
    frequentFiles: string[];
    lastUpdated: number;
};
export type WorkspaceRule = {
    id: string;
    workspacePath: string;
    title: string;
    content: string;
    scope: 'global' | 'workspace' | 'agent';
    enabled: boolean;
    createdAt: number;
};
//# sourceMappingURL=workspace-types.d.ts.map