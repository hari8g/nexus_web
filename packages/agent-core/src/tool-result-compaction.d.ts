import { ChatMessage } from '@nexus/shared-types';
import { ToolName } from '@nexus/shared-types';
/** How many recent compactable tool results stay at full size within the current agent run. */
export declare const RECENT_FULL_TOOL_RESULTS = 2;
export declare const COMPACTABLE_TOOL_NAMES: ReadonlySet<ToolName>;
export declare const isCompactableToolName: (toolName: ToolName) => boolean;
/** Replace stale compactable tool bodies with short references before wire conversion. */
export declare const compactStaleToolResults: (chatMessages: ChatMessage[]) => ChatMessage[];
//# sourceMappingURL=tool-result-compaction.d.ts.map