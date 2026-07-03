import type { ChatMessage } from './chat-types.js';
import type { BuiltinToolName, ToolName } from './tools-types.js';
import { approvalTypeOfBuiltinToolName } from './tools-types.js';

/** Human-readable approval summary — never embed large file bodies. */
export function formatToolApprovalDescription(
	toolName: ToolName | string,
	params: Record<string, unknown>,
): string {
	const path = typeof params.path === 'string' ? params.path : undefined;
	if (path) {
		return `${toolName}: ${path}`;
	}

	const command = typeof params.command === 'string' ? params.command : undefined;
	if (command) {
		const preview = command.length > 160 ? `${command.slice(0, 160)}…` : command;
		return `${toolName}: ${preview}`;
	}

	const query = typeof params.query === 'string' ? params.query : undefined;
	if (query) {
		return `${toolName}: ${query}`;
	}

	return String(toolName).replace(/_/g, ' ');
}

export function approvalTypeForToolName(
	toolName: ToolName | string,
): 'edits' | 'terminal' | 'MCP tools' {
	if (String(toolName).includes('__')) {
		return 'MCP tools';
	}
	if (toolName in approvalTypeOfBuiltinToolName) {
		return approvalTypeOfBuiltinToolName[toolName as BuiltinToolName] ?? 'edits';
	}
	return 'edits';
}

/** Find the latest unresolved tool approval request since the last user message. */
export function findPendingToolRequest(
	messages: ChatMessage[],
): Extract<ChatMessage, { role: 'tool' }> | null {
	for (let i = messages.length - 1; i >= 0; i -= 1) {
		const msg = messages[i];
		if (msg?.role === 'tool' && msg.type === 'tool_request') {
			return msg;
		}
		if (msg?.role === 'user') {
			break;
		}
	}
	return null;
}
