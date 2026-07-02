import { getProtectedTailStartIndex } from './context-window-trim.js';
import { readFileUriKey } from './file-read-dedup.js';
/** How many recent compactable tool results stay at full size within the current agent run. */
export const RECENT_FULL_TOOL_RESULTS = 2;
export const COMPACTABLE_TOOL_NAMES = new Set([
    'read_file',
    'search_codebase',
    'get_file_outline',
    'get_symbol',
    'search_symbols',
    'search_web',
    'search_for_files',
    'search_in_file',
    'search_pathnames_only',
    'get_dir_tree',
    'ls_dir',
]);
export const isCompactableToolName = (toolName) => {
    return COMPACTABLE_TOOL_NAMES.has(toolName);
};
const formatReadFileCompact = (params, content) => {
    const path = String(params.path);
    const lineCount = content.split('\n').length;
    const start = params.startLine ?? 1;
    const end = params.endLine ?? start + lineCount - 1;
    return `read_file(${path}) → <${lineCount} lines, lines ${start}-${end}>; re-read if needed`;
};
const formatGenericCompact = (toolName, content) => {
    const lineCount = content.split('\n').length;
    return `${toolName}(...) → <${lineCount} lines>; re-run if needed`;
};
const getReadFileUriKey = (message) => {
    if (message.role !== 'tool' || message.name !== 'read_file' || message.type !== 'success') {
        return undefined;
    }
    const uri = message.params.path;
    return readFileUriKey(uri);
};
/** Replace stale compactable tool bodies with short references before wire conversion. */
export const compactStaleToolResults = (chatMessages) => {
    const tailStart = getProtectedTailStartIndex(chatMessages);
    const compactableIndices = chatMessages
        .map((message, index) => ({ message, index }))
        .filter(({ message }) => {
        return message.role === 'tool'
            && message.compactable
            && message.type === 'success';
    })
        .map(({ index }) => index);
    // Within the protected tail (typical single-turn agent runs), still compact all but the last N read/search results.
    const tailCompactable = compactableIndices.filter(index => index >= tailStart);
    const latestReadByFile = new Map();
    for (const index of tailCompactable) {
        const fileKey = getReadFileUriKey(chatMessages[index]);
        if (fileKey) {
            latestReadByFile.set(fileKey, index);
        }
    }
    const keepFullIndices = new Set(tailCompactable.slice(-RECENT_FULL_TOOL_RESULTS));
    for (const [, latestIndex] of latestReadByFile) {
        keepFullIndices.add(latestIndex);
    }
    const staleTailIndices = new Set(tailCompactable.filter(index => !keepFullIndices.has(index)));
    const stalePrefixIndices = new Set(compactableIndices.filter(index => index < tailStart));
    return chatMessages.map((message, index) => {
        if (message.role !== 'tool') {
            return message;
        }
        if (!message.compactable || message.type !== 'success') {
            return message;
        }
        if (!stalePrefixIndices.has(index) && !staleTailIndices.has(index)) {
            return message;
        }
        let compactContent;
        if (message.name === 'read_file') {
            compactContent = formatReadFileCompact(message.params, message.content);
        }
        else {
            compactContent = formatGenericCompact(message.name, message.content);
        }
        if (compactContent === message.content) {
            return message;
        }
        return { ...message, content: compactContent };
    });
};
//# sourceMappingURL=tool-result-compaction.js.map