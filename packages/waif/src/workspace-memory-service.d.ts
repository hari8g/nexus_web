import type { WorkspaceMemory } from '@nexus/shared-types';
export declare class WorkspaceMemoryService {
    private db;
    constructor(dbPath: string);
    private initSchema;
    /** Record a user query event for memory learning */
    recordQueryEvent(params: {
        workspacePath: string;
        queryText: string;
        filesAccessed: string[];
        agentId?: string;
    }): void;
    /** Compute and update the memory snapshot for a workspace */
    updateMemory(workspacePath: string, summaryGenerator: (prompt: string) => Promise<string>): Promise<WorkspaceMemory>;
    getMemory(workspacePath: string): WorkspaceMemory | null;
    private extractQueryStyles;
    close(): void;
}
//# sourceMappingURL=workspace-memory-service.d.ts.map