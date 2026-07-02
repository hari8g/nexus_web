import { v4 as generateUuid } from 'uuid';
import { isABuiltinToolName } from './prompts.js';
export const READ_ONLY_BATCH_TOOL_NAMES = new Set([
    'read_file',
    'ls_dir',
    'get_dir_tree',
    'search_pathnames_only',
    'search_for_files',
    'search_in_file',
    'search_codebase',
    'get_file_outline',
    'get_symbol',
    'search_symbols',
    'search_web',
]);
export const MAX_ADDITIONAL_READ_TOOLS = 4;
const DISCOVERY_OUTPUT_TOKEN_CAP = 200;
export const isReadOnlyBatchTool = (toolName) => {
    return isABuiltinToolName(toolName) && READ_ONLY_BATCH_TOOL_NAMES.has(toolName);
};
export const toolCallDedupKey = (name, rawParams) => {
    const sorted = Object.keys(rawParams).sort().reduce((acc, key) => {
        acc[key] = rawParams[key];
        return acc;
    }, {});
    return `${name}:${JSON.stringify(sorted)}`;
};
/** Parse discovery LLM output — one JSON tool call per line, or DONE. */
export const parseDiscoveryToolLines = (text) => {
    const results = [];
    const seen = new Set();
    for (const rawLine of text.split('\n')) {
        const line = rawLine.trim();
        if (!line || line.startsWith('//') || line.startsWith('#')) {
            continue;
        }
        if (/^done\.?$/i.test(line)) {
            break;
        }
        const jsonStart = line.indexOf('{');
        const jsonSlice = jsonStart >= 0 ? line.slice(jsonStart) : line;
        try {
            const parsed = JSON.parse(jsonSlice);
            const name = parsed.name;
            const rawParams = parsed.rawParams ?? parsed.params;
            if (!name || !rawParams || typeof rawParams !== 'object') {
                continue;
            }
            if (!isReadOnlyBatchTool(name)) {
                continue;
            }
            const key = toolCallDedupKey(name, rawParams);
            if (seen.has(key)) {
                continue;
            }
            seen.add(key);
            results.push({ name: name, rawParams });
            if (results.length >= MAX_ADDITIONAL_READ_TOOLS) {
                break;
            }
        }
        catch {
            // ignore malformed lines
        }
    }
    return results;
};
const buildDiscoverySystemMessage = (primary) => {
    return [
        'You help a coding agent batch read-only workspace tools.',
        `The agent is already calling: ${primary.name} with params ${JSON.stringify(primary.rawParams)}.`,
        '',
        'List up to ' + MAX_ADDITIONAL_READ_TOOLS + ' ADDITIONAL read-only tool calls to make in parallel at this step.',
        'Allowed tools: read_file, ls_dir, get_dir_tree, search_pathnames_only, search_for_files, search_in_file, search_codebase, search_web.',
        '',
        'Output ONE JSON object per line (no markdown, no prose):',
        '{"name":"read_file","rawParams":{"uri":"path/to/file.ts"}}',
        '',
        'If no additional reads are needed, output exactly: DONE',
    ].join('\n');
};
const summarizeUserTask = (messages) => {
    for (let i = messages.length - 1; i >= 0; i--) {
        const m = messages[i];
        if (m.role === 'user') {
            const text = ('displayContent' in m && m.displayContent) ? m.displayContent : m.content;
            if (text?.trim()) {
                return text.trim().slice(0, 1200);
            }
        }
    }
    return '(No user message found)';
};
const withDiscoveryTokenCap = (overridesOfModel, modelSelection) => {
    const { providerName, modelName } = modelSelection;
    return {
        ...(overridesOfModel ?? {}),
        [providerName]: {
            ...(overridesOfModel?.[providerName] ?? {}),
            [modelName]: {
                ...(overridesOfModel?.[providerName]?.[modelName] ?? {}),
                reservedOutputTokenSpace: DISCOVERY_OUTPUT_TOKEN_CAP,
            },
        },
    };
};
export const discoverAdditionalReadTools = async (opts) => {
    const userTask = summarizeUserTask(opts.recentMessages);
    const systemMessage = buildDiscoverySystemMessage(opts.primaryToolCall);
    const { messages, separateSystemMessage } = opts.convertToLLMMessageService.prepareLLMSimpleMessages({
        simpleMessages: [{
                role: 'user',
                content: 'User task:\n' + userTask + '\n\nList additional read-only tools needed now (or DONE).',
            }],
        systemMessage,
        modelSelection: opts.modelSelection,
        featureName: 'Chat',
    });
    const discoveryOverrides = withDiscoveryTokenCap(opts.overridesOfModel, opts.modelSelection);
    const fullText = await new Promise((resolve, reject) => {
        const requestId = opts.llmMessageService.sendLLMMessage({
            messagesType: 'chatMessages',
            chatMode: opts.chatMode,
            messages,
            separateSystemMessage,
            modelSelection: opts.modelSelection,
            modelSelectionOptions: opts.modelSelectionOptions,
            overridesOfModel: discoveryOverrides,
            logging: { loggingName: 'Read Tool Batch Discovery' },
            onText: () => { },
            onFinalMessage: ({ fullText }) => resolve(fullText),
            onError: ({ message }) => reject(new Error(message)),
            onAbort: () => reject(new Error('Discovery aborted')),
        });
        if (!requestId) {
            reject(new Error('Could not start read-tool discovery'));
        }
    });
    const parsed = parseDiscoveryToolLines(fullText);
    const additional = [];
    for (const item of parsed) {
        const key = toolCallDedupKey(item.name, item.rawParams);
        if (opts.excludeKeys.has(key)) {
            continue;
        }
        additional.push({
            name: item.name,
            rawParams: item.rawParams,
            doneParams: Object.keys(item.rawParams),
            id: `batch-${generateUuid()}`,
            isDone: true,
        });
        if (additional.length >= MAX_ADDITIONAL_READ_TOOLS) {
            break;
        }
    }
    return additional;
};
export const buildReadToolBatch = (primary, additional) => {
    const batch = [primary];
    const seen = new Set([toolCallDedupKey(primary.name, primary.rawParams)]);
    for (const tool of additional) {
        const key = toolCallDedupKey(tool.name, tool.rawParams);
        if (seen.has(key)) {
            continue;
        }
        seen.add(key);
        batch.push(tool);
    }
    return batch.slice(0, 1 + MAX_ADDITIONAL_READ_TOOLS);
};
//# sourceMappingURL=parallel-read-batch.js.map