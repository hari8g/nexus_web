import type { ChatMessage } from '@nexus/shared-types';

export type ExportFormat = 'doc' | 'md' | 'txt';

export function messageText(message: ChatMessage): string {
	if (message.role === 'plan') {
		return message.items.map((item) => `- ${item.text}`).join('\n');
	}
	if (message.role === 'user') {
		return message.displayContent?.trim() || message.content?.trim() || '';
	}
	if (message.role === 'assistant') {
		return message.displayContent?.trim() || '';
	}
	return '';
}

export function referencesPriorContext(text: string): boolean {
	return /\b(this|that|it|above|previous|earlier|same content|what you (just )?(said|wrote|explained|provided))\b/i.test(
		text,
	);
}

export function isFileExportRequest(text: string): boolean {
	return (
		/\b(new|create|add|save|export|write|put|copy).{0,48}\b(doc|docx|word|markdown|md|txt|text|file)\b/i.test(
			text,
		) || /\binto a (new )?(doc|docx|markdown|md|txt|file)\b/i.test(text)
	);
}

export function extractRecentConversationContext(
	messages: ChatMessage[],
	beforeIndex = messages.length,
	maxChars = 12_000,
): string {
	const parts: string[] = [];
	let chars = 0;
	let hasAssistant = false;

	for (let i = beforeIndex - 1; i >= 0; i--) {
		const message = messages[i];
		if (message.role !== 'user' && message.role !== 'assistant') continue;
		const text = messageText(message);
		if (!text) continue;
		const label = message.role === 'assistant' ? 'Assistant' : 'User';
		const block = `${label}:\n${text}`;
		if (chars + block.length > maxChars) break;
		parts.unshift(block);
		chars += block.length;
		if (message.role === 'assistant') hasAssistant = true;
		if (parts.length >= 4 && hasAssistant) break;
	}

	return parts.join('\n\n');
}

/** Content to export into a new file — prefers the latest substantial assistant reply. */
export function extractExportContent(messages: ChatMessage[]): string | null {
	for (let i = messages.length - 1; i >= 0; i--) {
		const message = messages[i];
		if (message.role !== 'assistant') continue;
		const text = messageText(message);
		if (text.length >= 20) return text;
	}

	const context = extractRecentConversationContext(messages);
	return context.trim() || null;
}

export function defaultExportFilename(format: ExportFormat): string {
	const stamp = new Date().toISOString().slice(0, 10);
	const ext = format === 'doc' ? 'doc' : format;
	return `export-${stamp}.${ext}`;
}

export function ensureExportExtension(filePath: string, format: ExportFormat): string {
	const ext = format === 'doc' ? '.doc' : `.${format}`;
	if (!/\.[^/\\]+$/.test(filePath)) {
		return `${filePath}${ext}`;
	}
	return filePath;
}

export function resolveExportPath(
	arg: string | undefined,
	format: ExportFormat,
	workspaceRoot?: string | null,
): string {
	const name = arg?.trim() || defaultExportFilename(format);
	const normalized = name.replace(/\\/g, '/');
	if (workspaceRoot && !normalized.startsWith('/')) {
		return `${workspaceRoot.replace(/\\/g, '/').replace(/\/+$/, '')}/${normalized}`;
	}
	return normalized;
}

export function formatExportContent(content: string, format: ExportFormat): string {
	if (format === 'txt' || format === 'md') return content;
	return toRtf(content);
}

function toRtf(text: string): string {
	const escaped = text
		.replace(/\\/g, '\\\\')
		.replace(/{/g, '\\{')
		.replace(/}/g, '\\}')
		.replace(/\n/g, '\\par\n');
	return `{\\rtf1\\ansi\\deff0\\fs24\n${escaped}\n}`;
}

export function buildExportAgentMessage(path: string, format: ExportFormat, content: string): string {
	const formatLabel = format === 'doc' ? 'Word document (.doc)' : `.${format} file`;
	return [
		`Create ${formatLabel} at: ${path}`,
		'Write the content below directly into that file using create_file_or_folder then rewrite_file.',
		'Do NOT create a Python or Node script to generate the file.',
		'Do NOT edit unrelated files from earlier turns.',
		'',
		'Content to write:',
		content,
	].join('\n');
}
