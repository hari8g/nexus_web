import type { FileTreeNode, StagingSelection } from '@nexus/shared-types';

export type WorkspaceEntry = {
  path: string;
  name: string;
  kind: 'file' | 'folder';
};

export function collectWorkspaceEntries(
  nodes: FileTreeNode[],
  acc: WorkspaceEntry[] = [],
): WorkspaceEntry[] {
  for (const node of nodes) {
    acc.push({
      path: node.path,
      name: node.name,
      kind: node.isDirectory ? 'folder' : 'file',
    });
    if (node.isDirectory && node.children) {
      collectWorkspaceEntries(node.children, acc);
    }
  }
  return acc;
}

/** @deprecated Use collectWorkspaceEntries */
export function collectFilePaths(nodes: FileTreeNode[], acc: string[] = []): string[] {
  for (const entry of collectWorkspaceEntries(nodes)) {
    if (entry.kind === 'file') acc.push(entry.path);
  }
  return acc;
}

const languageFromPath = (filePath: string): string => {
  const ext = filePath.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    ts: 'typescript',
    tsx: 'typescript',
    js: 'javascript',
    jsx: 'javascript',
    py: 'python',
    css: 'css',
    html: 'html',
    json: 'json',
    md: 'markdown',
  };
  return map[ext] ?? 'plaintext';
};

export function stagingSelectionKey(selection: StagingSelection): string {
  if (selection.type === 'Attachment') return `attachment:${selection.attachmentId}`;
  if (selection.type === 'Folder') return `folder:${selection.path}`;
  if (selection.type === 'File') return `file:${selection.path}`;
  return `code:${selection.path}:${selection.range[0]}`;
}

function normalizeToken(token: string): string {
  return token.replace(/\/+$/, '');
}

function resolveMentionToken(
  token: string,
  entries: WorkspaceEntry[],
): StagingSelection | null {
  const raw = normalizeToken(token);
  if (!raw) return null;

  const folderToken = token.endsWith('/');
  const exact = entries.find((entry) => {
    if (folderToken) return entry.kind === 'folder' && entry.name === raw;
    return entry.name === raw;
  });
  if (exact) {
    return exact.kind === 'folder'
      ? { type: 'Folder', path: exact.path }
      : { type: 'File', path: exact.path, language: languageFromPath(exact.path) };
  }

  const pathMatch = entries.find((entry) => {
    const normalized = entry.path.replace(/\\/g, '/');
    return (
      normalized === raw ||
      normalized.endsWith(`/${raw}`) ||
      normalized.endsWith(`/${raw}/`)
    );
  });
  if (pathMatch) {
    return pathMatch.kind === 'folder'
      ? { type: 'Folder', path: pathMatch.path }
      : { type: 'File', path: pathMatch.path, language: languageFromPath(pathMatch.path) };
  }

  const partial = entries.filter((entry) => {
    const name = entry.name.toLowerCase();
    const q = raw.toLowerCase();
    return name === q || entry.path.toLowerCase().includes(q);
  });
  if (partial.length === 1) {
    const only = partial[0];
    return only.kind === 'folder'
      ? { type: 'Folder', path: only.path }
      : { type: 'File', path: only.path, language: languageFromPath(only.path) };
  }

  return null;
}

/** Resolve @mentions in message text to staging selections. */
export function buildStagingSelectionsFromText(
  text: string,
  entries: WorkspaceEntry[],
): StagingSelection[] {
  const mentionPattern = /@([\w./-]+)\/?/g;
  const selections: StagingSelection[] = [];
  const seen = new Set<string>();

  for (const match of text.matchAll(mentionPattern)) {
    const token = match[1];
    if (!token) continue;
    const resolved = resolveMentionToken(token, entries);
    if (!resolved) continue;
    const key = stagingSelectionKey(resolved);
    if (seen.has(key)) continue;
    seen.add(key);
    selections.push(resolved);
  }

  return selections;
}

export function filterWorkspaceSuggestions(
  query: string,
  entries: WorkspaceEntry[],
  limit = 12,
): WorkspaceEntry[] {
  const q = query.toLowerCase().replace(/\/+$/, '');
  return entries
    .filter((entry) => {
      const name = entry.name.toLowerCase();
      const path = entry.path.toLowerCase();
      return name.includes(q) || path.includes(q);
    })
    .sort((a, b) => {
      const aExact = a.name.toLowerCase() === q ? 0 : 1;
      const bExact = b.name.toLowerCase() === q ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
      if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1;
      return a.name.localeCompare(b.name);
    })
    .slice(0, limit);
}

export function mentionDisplayLabel(entry: WorkspaceEntry): string {
  return entry.kind === 'folder' ? `${entry.name}/` : entry.name;
}

export function stagingSelectionLabel(selection: StagingSelection): string {
  if (selection.type === 'Attachment') {
    return selection.fileName;
  }
  if (selection.type === 'Folder') {
    const name = selection.path.split(/[/\\]/).pop() ?? selection.path;
    return `${name}/`;
  }
  if (selection.type === 'File') {
    return selection.path.split(/[/\\]/).pop() ?? selection.path;
  }
  const name = selection.path.split(/[/\\]/).pop() ?? selection.path;
  return `${name} L${selection.range[0]}`;
}
