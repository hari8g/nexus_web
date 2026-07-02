import type { ContextAgentRole } from './agent-types.js';
import type { ModelSelection } from './settings-types.js';
import type { NexusAppSettingsState } from './karton-contract.js';
export type NexusDeskSettings = NexusAppSettingsState & {
    enablePersistentMemory: boolean;
    memoryRetentionDays: number;
    enableContextAgents: boolean;
    defaultContextAgentRole: ContextAgentRole;
    autoInjectRules: boolean;
    meetingMinutesModel: ModelSelection | null;
    attachmentMaxMB: number;
};
export declare const defaultNexusDeskSettingsExtensions: {
    enablePersistentMemory: boolean;
    memoryRetentionDays: number;
    enableContextAgents: boolean;
    defaultContextAgentRole: ContextAgentRole;
    autoInjectRules: boolean;
    meetingMinutesModel: ModelSelection | null;
    attachmentMaxMB: number;
};
//# sourceMappingURL=nexus-types.d.ts.map