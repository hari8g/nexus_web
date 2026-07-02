import type { WorkspaceMemory } from './workspace-types.js';
export type ContextAgentRole = 'read' | 'compose' | 'meeting' | 'custom';
export type ContextAgent = {
    id: string;
    workspacePath: string;
    name: string;
    role: ContextAgentRole;
    systemPrompt: string;
    memory: WorkspaceMemory;
    isActive: boolean;
};
//# sourceMappingURL=agent-types.d.ts.map