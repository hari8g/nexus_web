import type { AgentInstanceState, ChatMessage, PendingApproval, ToolName } from '@nexus/shared-types';
import {
	approvalTypeForToolName,
	findPendingToolRequest,
	formatToolApprovalDescription,
} from '@nexus/shared-types';

function pendingApprovalFromToolRequest(
	agent: AgentInstanceState,
	msg: Extract<ChatMessage, { role: 'tool' }>,
): PendingApproval {
	const params = ('params' in msg && msg.params ? msg.params : msg.rawParams) as Record<string, unknown>;
	const type =
		agent.streamState.type === 'awaiting_user'
			? agent.streamState.approvalType
			: approvalTypeForToolName(msg.name);
	return {
		type,
		toolId: msg.id,
		toolName: msg.name as ToolName,
		description: formatToolApprovalDescription(msg.name, params),
	};
}

/** Recover approval metadata from karton state or the latest tool_request message. */
export function resolvePendingApproval(agent: AgentInstanceState): PendingApproval | null {
	if (agent.pendingApproval) {
		return {
			type:
				agent.streamState.type === 'awaiting_user'
					? agent.streamState.approvalType
					: approvalTypeForToolName(agent.pendingApproval.toolName),
			toolId: agent.pendingApproval.toolId,
			toolName: agent.pendingApproval.toolName,
			description: agent.pendingApproval.description,
		};
	}

	const toolRequest = findPendingToolRequest(agent.thread.messages);
	if (!toolRequest) {
		return null;
	}

	return pendingApprovalFromToolRequest(agent, toolRequest);
}

export function isPendingApprovalForMessage(
	approval: PendingApproval | null,
	message: Extract<ChatMessage, { role: 'tool' }>,
): boolean {
	return approval != null && message.type === 'tool_request' && message.id === approval.toolId;
}

/** True when the pending approval is shown inline on a tool_request card in the thread. */
export function hasInlineApprovalCard(
	agent: AgentInstanceState,
	approval: PendingApproval | null,
): boolean {
	if (!approval) return false;
	return agent.thread.messages.some(
		(m) =>
			m.role === 'tool' &&
			m.type === 'tool_request' &&
			m.id === approval.toolId,
	);
}

export { findPendingToolRequest };
