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

export const defaultNexusDeskSettingsExtensions = {
  enablePersistentMemory: true,
  memoryRetentionDays: 30,
  enableContextAgents: true,
  defaultContextAgentRole: 'read' as ContextAgentRole,
  autoInjectRules: true,
  meetingMinutesModel: null as ModelSelection | null,
  attachmentMaxMB: 50,
};
