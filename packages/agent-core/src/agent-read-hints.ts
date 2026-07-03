import { RawToolParamsObj } from '@nexus/shared-types';
import { ToolName } from '@nexus/shared-types';
import { isReadOnlyBatchTool, toolCallDedupKey } from './parallel-read-batch.js';
import { DEFAULT_MAX_READONLY_CALLS } from './agent-loop-limits.js';
import { getEffectiveMaxReadOnlyCalls } from './light-agent.js';
import {
	extractReadFileUriFromRawParams,
	FileReadRecord,
	trackFileRead,
} from './file-read-dedup.js';
import type { ChatMessage, GlobalSettings } from '@nexus/shared-types';

export const REPEAT_READ_THRESHOLD = 2;

export type ReadOnlyCallCounts = {
	signatures: Map<string, number>;
	total: number;
	fileReads: Map<string, FileReadRecord>;
};

export const createReadOnlyCallCounts = (): ReadOnlyCallCounts => ({
	signatures: new Map(),
	total: 0,
	fileReads: new Map(),
});

export const trackReadOnlyCall = (
	counts: ReadOnlyCallCounts,
	toolName: ToolName,
	rawParams: RawToolParamsObj,
): void => {
	if (!isReadOnlyBatchTool(toolName)) {
		return;
	}
	const key = toolCallDedupKey(toolName, rawParams);
	counts.signatures.set(key, (counts.signatures.get(key) ?? 0) + 1);
	counts.total += 1;

	if (toolName === 'read_file') {
		const uriKey = extractReadFileUriFromRawParams(rawParams);
		if (uriKey) {
			const startLine = rawParams.startLine != null ? Number(rawParams.startLine) : null;
			const endLine = rawParams.endLine != null ? Number(rawParams.endLine) : null;
			trackFileRead(counts.fileReads, uriKey, Number.isFinite(startLine) ? startLine : null, Number.isFinite(endLine) ? endLine : null);
		}
	}
};

export const buildRepeatReadHint = (counts: ReadOnlyCallCounts): string => {
	const repeated = [...counts.signatures.entries()]
		.filter(([, count]) => count >= REPEAT_READ_THRESHOLD)
		.map(([key]) => key.split(':')[0]);
	if (repeated.length === 0) {
		return '';
	}
	const uniqueTools = [...new Set(repeated)].join(', ');
	return `\n\n<agent_hints>
You already ran the same read/search tool(s) this run (${uniqueTools}). Use the results you already have, or try a different approach — do not repeat identical calls.
</agent_hints>`;
};

export const buildExplorationBudgetHint = (
	counts: ReadOnlyCallCounts,
	maxReadOnlyCalls = DEFAULT_MAX_READONLY_CALLS,
	settings?: GlobalSettings,
): string => {
	const budget = settings ? getEffectiveMaxReadOnlyCalls(settings) : maxReadOnlyCalls;
	if (counts.total < budget) {
		return '';
	}
	return `\n\n<agent_hints>
You have made ${counts.total} read/search calls this run. Stop exploring — use what you have learned to act (edit, run commands) or conclude with your findings.
</agent_hints>`;
};

/** Inject the latest user message so the model prioritizes the current ask over prior context. */
export const buildUserIntentHint = (messages: ChatMessage[]): string => {
	for (let i = messages.length - 1; i >= 0; i--) {
		const m = messages[i];
		if (m.role !== 'user') continue;
		const text = (m.displayContent?.trim() || m.content?.trim()) ?? '';
		if (!text) continue;
		return `\n\n<user_intent priority="highest">
The user's latest request — follow this exactly:
${text.slice(0, 2000)}

Rules:
- Deliver the exact file type, extension, and location they asked for (e.g. .doc, .md, same folder).
- Do not edit, rewrite, or "update" unrelated files from earlier turns unless they explicitly ask.
- If they asked to copy content into a new file, use create_file_or_folder then write to that path.
- When they say "this/that/it", use the assistant's prior reply in the thread as the content source.
- NEVER create a Python/Node script just to generate a document — write the file directly with tools.
</user_intent>`;
	}
	return '';
};

export const buildAgentTailHints = (opts: {
	repeatEditHint: string;
	repeatReadHint: string;
	repeatFileReadHint: string;
	largeFileEditHint?: string;
	explorationBudgetHint: string;
	sandboxVerificationHint?: string;
	editCompletionHint?: string;
	planExecutionHint?: string;
	userIntentHint?: string;
}): string => {
	return (
		opts.repeatEditHint +
		opts.repeatReadHint +
		opts.repeatFileReadHint +
		(opts.largeFileEditHint ?? '') +
		opts.explorationBudgetHint +
		(opts.sandboxVerificationHint ?? '') +
		(opts.editCompletionHint ?? '') +
		(opts.planExecutionHint ?? '') +
		(opts.userIntentHint ?? '')
	).trim();
};
