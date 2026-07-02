import { readdir, stat } from 'fs/promises';
import path from 'path';
import { MAX_CHILDREN_URIs_PAGE, MAX_DIRSTR_CHARS_TOTAL_BEGINNING, MAX_DIRSTR_CHARS_TOTAL_TOOL, } from './prompts.js';
import { LIGHT_AGENT_MAX_DIRSTR_CHARS } from './light-agent.js';
const MAX_FILES_TOTAL = 1000;
const START_MAX_DEPTH = Infinity;
const START_MAX_ITEMS_PER_DIR = Infinity;
const LIGHT_MAX_DEPTH = 2;
const LIGHT_MAX_ITEMS_PER_DIR = 2;
const DEFAULT_MAX_DEPTH = 3;
const DEFAULT_MAX_ITEMS_PER_DIR = 3;
const shouldExcludeDirectory = (name) => {
    if (name === '.git' ||
        name === 'node_modules' ||
        name.startsWith('.') ||
        ['dist', 'build', 'out', 'bin', 'coverage', '__pycache__', 'env', 'venv', 'tmp', 'temp', 'artifacts', 'target', 'obj', 'vendor', 'logs', 'cache', 'resource', 'resources'].includes(name)) {
        return true;
    }
    if (name.match(/\bout\b/))
        return true;
    if (name.match(/\bbuild\b/))
        return true;
    return false;
};
const listDir = async (dirPath) => {
    let names;
    try {
        names = await readdir(dirPath);
    }
    catch {
        return [];
    }
    const entries = [];
    for (const name of names.sort()) {
        const full = path.join(dirPath, name);
        try {
            const st = await stat(full);
            entries.push({
                name,
                path: full,
                isDirectory: st.isDirectory(),
                isSymbolicLink: st.isSymbolicLink(),
            });
        }
        catch {
            // skip
        }
    }
    return entries;
};
export const computeDirectoryTree1Deep = async (rootPath, pageNumber = 1) => {
    let st;
    try {
        st = await stat(rootPath);
    }
    catch {
        return { children: null, hasNextPage: false, hasPrevPage: false, itemsRemaining: 0 };
    }
    if (!st.isDirectory()) {
        return { children: null, hasNextPage: false, hasPrevPage: false, itemsRemaining: 0 };
    }
    const allChildren = await listDir(rootPath);
    const nChildren = allChildren.length;
    const fromChildIdx = MAX_CHILDREN_URIs_PAGE * (pageNumber - 1);
    const toChildIdx = MAX_CHILDREN_URIs_PAGE * pageNumber - 1;
    const pageChildren = allChildren.slice(fromChildIdx, toChildIdx + 1);
    const children = pageChildren.map((child) => ({
        name: child.name,
        path: child.path,
        isDirectory: child.isDirectory,
        isSymbolicLink: child.isSymbolicLink,
    }));
    return {
        children,
        hasNextPage: nChildren - 1 > toChildIdx,
        hasPrevPage: pageNumber > 1,
        itemsRemaining: Math.max(0, nChildren - (toChildIdx + 1)),
    };
};
export const stringifyDirectoryTree1Deep = (params, result) => {
    if (!result.children) {
        return `Error: ${params.path} is not a directory`;
    }
    let output = '';
    if (!result.hasPrevPage) {
        output += `${params.path}\n`;
    }
    for (let i = 0; i < result.children.length; i++) {
        const entry = result.children[i];
        const isLast = i === result.children.length - 1 && !result.hasNextPage;
        const prefix = isLast ? '└── ' : '├── ';
        output += `${prefix}${entry.name}${entry.isDirectory ? '/' : ''}${entry.isSymbolicLink ? ' (symbolic link)' : ''}\n`;
    }
    if (result.hasNextPage) {
        output += `└── (${result.itemsRemaining} results remaining...)\n`;
    }
    return output;
};
const computeAndStringifyDirectoryTree = async (rootPath, maxChars, fileCount, options = {}) => {
    const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
    const currentDepth = options.currentDepth ?? 0;
    const maxItemsPerDir = currentDepth === 0 ? Infinity : (options.maxItemsPerDir ?? DEFAULT_MAX_ITEMS_PER_DIR);
    if (currentDepth > maxDepth || fileCount.count >= MAX_FILES_TOTAL || maxChars <= 0) {
        return { content: '', wasCutOff: true };
    }
    const baseName = path.basename(rootPath);
    let st;
    try {
        st = await stat(rootPath);
    }
    catch {
        return { content: '', wasCutOff: false };
    }
    const nodeLine = `${baseName}${st.isDirectory() ? '/' : ''}${st.isSymbolicLink() ? ' (symbolic link)' : ''}\n`;
    if (nodeLine.length > maxChars) {
        return { content: '', wasCutOff: true };
    }
    let content = nodeLine;
    let wasCutOff = false;
    let remaining = maxChars - nodeLine.length;
    fileCount.count += 1;
    if (st.isDirectory() && !shouldExcludeDirectory(baseName)) {
        const children = await listDir(rootPath);
        const items = maxItemsPerDir === Infinity ? children : children.slice(0, maxItemsPerDir);
        const hasMore = children.length > items.length;
        for (let i = 0; i < items.length; i++) {
            if (fileCount.count >= MAX_FILES_TOTAL || remaining <= 0) {
                wasCutOff = true;
                break;
            }
            const child = items[i];
            const isLast = i === items.length - 1 && !hasMore;
            const branch = isLast ? '└── ' : '├── ';
            const childLine = `${branch}${child.name}${child.isDirectory ? '/' : ''}${child.isSymbolicLink ? ' (symbolic link)' : ''}\n`;
            if (childLine.length > remaining) {
                wasCutOff = true;
                break;
            }
            content += childLine;
            remaining -= childLine.length;
            fileCount.count += 1;
            if (child.isDirectory && !shouldExcludeDirectory(child.name) && currentDepth + 1 <= maxDepth) {
                const prefix = isLast ? '    ' : '│   ';
                const nested = await computeAndStringifyDirectoryTree(child.path, remaining, fileCount, { maxDepth, currentDepth: currentDepth + 1, maxItemsPerDir });
                if (nested.content) {
                    const indented = nested.content
                        .split('\n')
                        .filter(Boolean)
                        .map((l) => prefix + l)
                        .join('\n') + '\n';
                    if (indented.length <= remaining) {
                        content += indented;
                        remaining -= indented.length;
                    }
                    else {
                        wasCutOff = true;
                    }
                }
                wasCutOff = wasCutOff || nested.wasCutOff;
            }
        }
        if (hasMore) {
            const truncated = `└── (${children.length - items.length} more items not shown...)\n`;
            if (truncated.length <= remaining) {
                content += truncated;
            }
            wasCutOff = true;
        }
    }
    return { content, wasCutOff };
};
export class DirectoryStrService {
    cachedDirectoryStr = null;
    cachedWasCutOff = false;
    cachedKey = null;
    workspaceRoots;
    constructor(workspaceRoots) {
        this.workspaceRoots = workspaceRoots;
    }
    setWorkspaceRoots(roots) {
        this.workspaceRoots = roots;
        this.invalidateCache();
    }
    invalidateCache() {
        this.cachedDirectoryStr = null;
        this.cachedWasCutOff = false;
        this.cachedKey = null;
    }
    async getDirectoryStrTool(dirPath) {
        const { content, wasCutOff } = await computeAndStringifyDirectoryTree(dirPath, MAX_DIRSTR_CHARS_TOTAL_TOOL, { count: 0 }, { maxDepth: START_MAX_DEPTH, currentDepth: 0, maxItemsPerDir: START_MAX_ITEMS_PER_DIR });
        let c = `Directory of ${dirPath}:\n${content}`;
        if (wasCutOff)
            c = `${c}\n...Result was truncated...`;
        return c.substring(0, MAX_DIRSTR_CHARS_TOTAL_TOOL);
    }
    async getAllDirectoriesStr(opts) {
        const cacheKey = `${this.workspaceRoots.join('|')}:${opts.lightweight ? 'light' : 'full'}:${(opts.openedPaths ?? []).join('|')}`;
        if (this.cachedDirectoryStr !== null && this.cachedKey === cacheKey) {
            return this.cachedWasCutOff
                ? `${this.cachedDirectoryStr.trimEnd()}\n${opts.cutOffMessage}`
                : this.cachedDirectoryStr;
        }
        if (this.workspaceRoots.length === 0) {
            return '(NO WORKSPACE OPEN)';
        }
        const maxCharsTotal = opts.lightweight ? LIGHT_AGENT_MAX_DIRSTR_CHARS : MAX_DIRSTR_CHARS_TOTAL_BEGINNING;
        const startMaxDepth = opts.lightweight ? LIGHT_MAX_DEPTH : START_MAX_DEPTH;
        const startMaxItems = opts.lightweight ? LIGHT_MAX_ITEMS_PER_DIR : START_MAX_ITEMS_PER_DIR;
        let str = '';
        let cutOff = false;
        for (let i = 0; i < this.workspaceRoots.length; i++) {
            if (i > 0)
                str += '\n';
            const root = this.workspaceRoots[i];
            str += `Directory of ${root}:\n`;
            const { content, wasCutOff } = await computeAndStringifyDirectoryTree(root, maxCharsTotal - str.length, { count: 0 }, { maxDepth: startMaxDepth, currentDepth: 0, maxItemsPerDir: startMaxItems });
            str += content;
            cutOff = cutOff || wasCutOff;
        }
        this.cachedDirectoryStr = str;
        this.cachedWasCutOff = cutOff;
        this.cachedKey = cacheKey;
        return cutOff ? `${str.trimEnd()}\n${opts.cutOffMessage}` : str;
    }
    async getAllPathsInDirectory(dirPath, maxResults) {
        const result = [];
        const visit = async (p) => {
            if (result.length >= maxResults)
                return false;
            const entries = await listDir(p);
            for (const e of entries) {
                if (!e.isDirectory) {
                    result.push(e.path);
                    if (result.length >= maxResults)
                        return false;
                }
            }
            for (const e of entries) {
                if (e.isDirectory && !shouldExcludeDirectory(e.name)) {
                    const cont = await visit(e.path);
                    if (!cont)
                        return false;
                }
            }
            return true;
        };
        await visit(dirPath);
        return result;
    }
}
//# sourceMappingURL=directory-str.js.map