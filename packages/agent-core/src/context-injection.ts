import type {
  CodebaseSearchResult,
  ContextSource,
  ExtractedSymbol,
  WorkspaceMemory,
} from '@nexus/shared-types';

const DEFAULT_MAX_CHARS = 6_000;
const MAX_FREQUENT_FILES = 3;
const MAX_SEARCH_RESULTS = 3;

export type BuildAutoContextDeps = {
  workspacePath: string;
  userMessage: string;
  getMemory: (workspacePath: string) => WorkspaceMemory | null;
  searchCodebase: (
    workspacePath: string,
    query: string,
    maxResults: number,
  ) => Promise<CodebaseSearchResult[]>;
  getFileOutline: (workspaceRoot: string, filePath: string) => Promise<ExtractedSymbol[]>;
  getRulesBlock: (workspacePath: string) => string | Promise<string>;
  maxChars?: number;
};

export type AutoContextResult = {
  summary: string;
  sources: ContextSource[];
  injectedBlock: string;
};

function formatOutline(symbols: ExtractedSymbol[]): string {
  if (symbols.length === 0) return '(no symbols indexed)';
  return symbols
    .slice(0, 12)
    .map((s) => `- ${s.kind} ${s.name}${s.signature ? `: ${s.signature}` : ''}`)
    .join('\n');
}

function trimToBudget(parts: string[], maxChars: number): string {
  let body = parts.filter(Boolean).join('\n\n');
  if (body.length <= maxChars) return body;
  return `${body.slice(0, maxChars - 20)}\n\n…(truncated)`;
}

export async function buildAutoContext(deps: BuildAutoContextDeps): Promise<AutoContextResult> {
  const maxChars = deps.maxChars ?? DEFAULT_MAX_CHARS;
  const sources: ContextSource[] = [];
  const sections: string[] = [];

  const memory = deps.getMemory(deps.workspacePath);
  const frequentFiles = (memory?.frequentFiles ?? []).slice(0, MAX_FREQUENT_FILES);
  for (const filePath of frequentFiles) {
    try {
      const outline = await deps.getFileOutline(deps.workspacePath, filePath);
      sections.push(`### ${filePath}\n${formatOutline(outline)}`);
      sources.push({ type: 'memory', path: filePath });
    } catch {
      sections.push(`### ${filePath}\n(unable to load outline)`);
      sources.push({ type: 'memory', path: filePath });
    }
  }

  const query = deps.userMessage.trim();
  if (query.length > 0) {
    try {
      const hits = await deps.searchCodebase(deps.workspacePath, query, MAX_SEARCH_RESULTS);
      for (const hit of hits) {
        sections.push(
          `### ${hit.filePath}:${hit.startLine}-${hit.endLine}\n${hit.snippet.trim()}`,
        );
        sources.push({
          type: 'search',
          path: hit.filePath,
          startLine: hit.startLine,
          endLine: hit.endLine,
          reason: 'codebase search',
        });
      }
    } catch {
      // search unavailable until workspace is indexed
    }
  }

  const rulesBlock = (await deps.getRulesBlock(deps.workspacePath)).trim();
  if (rulesBlock) {
    sections.push(rulesBlock);
    const ruleMatches = [...rulesBlock.matchAll(/###\s+(.+)/g)];
    for (const match of ruleMatches) {
      const title = match[1]?.trim();
      if (title) sources.push({ type: 'rule', title });
    }
    if (!ruleMatches.length) {
      sources.push({ type: 'rule', title: 'workspace rules' });
    }
  }

  const body = trimToBudget(sections, maxChars);
  const injectedBlock = body.trim()
    ? `<auto_context>\n${body}\n</auto_context>`
    : '';

  const fileCount = sources.filter((s) => s.type === 'file' || s.type === 'memory' || s.type === 'search').length;
  const ruleCount = sources.filter((s) => s.type === 'rule').length;
  const summaryParts: string[] = [];
  if (fileCount > 0) summaryParts.push(`${fileCount} file${fileCount === 1 ? '' : 's'}`);
  if (ruleCount > 0) summaryParts.push(`${ruleCount} rule${ruleCount === 1 ? '' : 's'}`);

  return {
    summary: summaryParts.join(', ') || 'no extra context',
    sources,
    injectedBlock,
  };
}
