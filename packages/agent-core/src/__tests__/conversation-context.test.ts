import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '@nexus/shared-types';
import {
	extractExportContent,
	extractRecentConversationContext,
	formatExportContent,
	isFileExportRequest,
	referencesPriorContext,
	resolveExportPath,
} from '../conversation-context.js';

describe('conversation-context', () => {
	it('detects deictic references and file export requests', () => {
		expect(referencesPriorContext('Now add this into a new doc file')).toBe(true);
		expect(isFileExportRequest('Now add this into a new doc file')).toBe(true);
		expect(referencesPriorContext('Create spinner.tsx')).toBe(false);
	});

	it('extracts recent conversation context before the latest user message', () => {
		const messages: ChatMessage[] = [
			{ role: 'user', content: 'Explain trove', displayContent: 'Explain trove' },
			{
				role: 'assistant',
				content: 'Trove is a curated collection system.',
				displayContent: 'Trove is a curated collection system.',
			},
			{
				role: 'user',
				content: 'Add this into a new doc file',
				displayContent: 'Add this into a new doc file',
			},
		];
		const context = extractRecentConversationContext(messages, 2);
		expect(context).toContain('Trove is a curated collection system');
		expect(context).toContain('Explain trove');
	});

	it('prefers the latest assistant message for export', () => {
		const messages: ChatMessage[] = [
			{ role: 'user', content: 'Explain trove', displayContent: 'Explain trove' },
			{
				role: 'assistant',
				content: 'Trove is a curated collection system with rich metadata.',
				displayContent: 'Trove is a curated collection system with rich metadata.',
			},
		];
		expect(extractExportContent(messages)).toContain('Trove is a curated collection system');
	});

	it('resolves export paths relative to workspace root', () => {
		expect(resolveExportPath('notes/out', 'md', '/tmp/workspace')).toBe('/tmp/workspace/notes/out');
	});

	it('writes RTF for doc exports', () => {
		expect(formatExportContent('Hello\nWorld', 'doc')).toContain('{\\rtf1');
		expect(formatExportContent('Hello', 'md')).toBe('Hello');
	});
});
