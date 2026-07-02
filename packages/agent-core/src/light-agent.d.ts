import type { ChatMode, GlobalSettings } from '@nexus/shared-types';
/** Smaller directory tree budget when light agent is on. */
export declare const LIGHT_AGENT_MAX_DIRSTR_CHARS = 6000;
export declare const isLightAgentEnabled: (settings: GlobalSettings) => boolean;
export declare const shouldGenerateAgentPlan: (settings: GlobalSettings) => boolean;
export declare const shouldUseParallelReadBatching: (settings: GlobalSettings) => boolean;
/** Use the smaller repo-profile cap (normal mode) while still in agent chat mode. */
export declare const getEffectiveRepoProfileMode: (chatMode: ChatMode, settings: GlobalSettings) => ChatMode;
export declare const getEffectiveMaxReadOnlyCalls: (settings: GlobalSettings) => number;
//# sourceMappingURL=light-agent.d.ts.map