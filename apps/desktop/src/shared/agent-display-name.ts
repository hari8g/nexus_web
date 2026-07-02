import type { AgentInstanceState, AgentStreamState, ChatMessage } from '@nexus/shared-types';

const FILLER_WORDS = new Set([
  'a',
  'an',
  'the',
  'and',
  'or',
  'but',
  'in',
  'on',
  'at',
  'to',
  'for',
  'of',
  'with',
  'by',
  'from',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'have',
  'has',
  'had',
  'do',
  'does',
  'did',
  'will',
  'would',
  'could',
  'should',
  'may',
  'might',
  'must',
  'shall',
  'can',
  'need',
  'please',
  'help',
  'me',
  'my',
  'i',
  'you',
  'your',
  'we',
  'our',
  'this',
  'that',
  'these',
  'those',
  'it',
  'its',
  'what',
  'which',
  'who',
  'how',
  'when',
  'where',
  'why',
  'there',
  'here',
  'just',
  'also',
  'about',
  'into',
  'through',
  'during',
  'before',
  'after',
  'then',
  'once',
  'some',
  'any',
  'all',
  'each',
  'every',
  'both',
  'few',
  'more',
  'most',
  'other',
  'such',
  'only',
  'own',
  'same',
  'so',
  'than',
  'too',
  'very',
  'file',
  'files',
  'folder',
  'folders',
  'workspace',
  'project',
  'repo',
  'repository',
  'code',
  'codebase',
  'app',
  'application',
]);

const ACTION_VERBS = new Set([
  'find',
  'locate',
  'identify',
  'search',
  'explain',
  'describe',
  'list',
  'show',
  'tell',
  'fix',
  'debug',
  'resolve',
  'solve',
  'address',
  'add',
  'create',
  'implement',
  'build',
  'make',
  'write',
  'generate',
  'scaffold',
  'update',
  'modify',
  'change',
  'edit',
  'refactor',
  'improve',
  'optimize',
  'polish',
  'redesign',
  'remove',
  'delete',
  'drop',
  'run',
  'execute',
  'test',
  'install',
  'deploy',
  'analyze',
  'compare',
  'migrate',
  'rename',
  'convert',
  'extract',
  'summarize',
  'review',
  'audit',
  'configure',
  'setup',
  'wire',
  'connect',
  'disconnect',
  'enable',
  'disable',
  'check',
  'verify',
  'validate',
  'read',
  'open',
  'inspect',
  'investigate',
  'trace',
  'understand',
  'figure',
]);

const GENERIC_IDLE_TITLES = new Set([
  'starting agent',
  'building workspace context',
  'continuing agent',
  'retrying model request',
  'generating plan',
  'planning parallel reads',
]);

const TOOL_ACTIVITY_LABELS: Record<string, string> = {
  read_file: 'Reading Files',
  edit_file: 'Editing Code',
  rewrite_file: 'Rewriting Code',
  create_file_or_folder: 'Creating Files',
  delete_file_or_folder: 'Deleting Files',
  run_command: 'Running Commands',
  codebase_search: 'Searching Codebase',
  list_dir: 'Listing Directory',
  grep: 'Searching Text',
  web_search: 'Searching Web',
};

type NamingInput = {
  displayName?: string | null;
  threadDisplayName?: string | null;
  messages: ChatMessage[];
  idleStatus?: { title: string; detail?: string } | null;
  streamState?: AgentStreamState;
};

function getFirstUserMessageText(messages: ChatMessage[]): string | null {
  for (const message of messages) {
    if (message.role !== 'user') continue;
    const text = message.displayContent?.trim() || message.content?.trim();
    if (text) return text;
  }
  return null;
}

function getFirstPlanItemText(messages: ChatMessage[]): string | null {
  for (const message of messages) {
    if (message.role !== 'plan' || message.items.length === 0) continue;
    const item = message.items.find((entry) => entry.text.trim()) ?? message.items[0];
    return item?.text.trim() ?? null;
  }
  return null;
}

function normalizeTaskText(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[/@](?:[\w.-]+\/)+[\w.-]+/g, (match) => {
      const parts = match.split(/[/\\]/);
      return parts[parts.length - 1] ?? match;
    })
    .replace(/[^\w\s.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titleCaseWords(words: string[]): string {
  return words
    .slice(0, 3)
    .map((word) => {
      const lower = word.toLowerCase();
      if (lower.length <= 3 && !ACTION_VERBS.has(lower)) {
        return lower.toUpperCase();
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

function extractObjectWords(objectPart: string, max = 2): string[] {
  const definesMatch = objectPart.match(/\bthat\s+defines?\s+(?:the\s+)?(.+)/i);
  if (definesMatch?.[1]) {
    const words = meaningfulWords(definesMatch[1], max);
    if (words.length > 0) return words;
  }

  const forMatch = objectPart.match(/\bfor\s+(?:the\s+)?(.+)/i);
  if (forMatch?.[1]) {
    const words = meaningfulWords(forMatch[1], max);
    if (words.length > 0) return words;
  }

  return meaningfulWords(objectPart, max);
}

function meaningfulWords(text: string, max = 3): string[] {
  const words = normalizeTaskText(text)
    .split(' ')
    .map((word) => word.trim())
    .filter(Boolean);

  const picked: string[] = [];
  for (const word of words) {
    const lower = word.toLowerCase();
    if (FILLER_WORDS.has(lower)) continue;
    if (/^\d+$/.test(lower)) continue;
    picked.push(lower);
    if (picked.length >= max) break;
  }
  return picked;
}

function titleFromUserText(text: string): string | null {
  const normalized = normalizeTaskText(text);
  if (!normalized) return null;

  const politePrefix =
    /^(?:can you|could you|would you|please|help me|i need you to|i want you to|i'd like you to|let's|lets)\s+/i;
  const stripped = normalized.replace(politePrefix, '').trim();

  const questionMatch = stripped.match(
    /^(?:what|which|where|how)\s+(?:is|are|was|were|does|do|can|should)\s+(?:the\s+)?(.+?)\??$/i,
  );
  if (questionMatch?.[1]) {
    const words = meaningfulWords(questionMatch[1], 3);
    if (words.length > 0) return titleCaseWords(words);
  }

  const actionMatch = stripped.match(
    new RegExp(
      `\\b(${[...ACTION_VERBS].join('|')})\\b(?:\\s+(?:the|a|an|this|that|my|our|all|any))*\\s+(.+)`,
      'i',
    ),
  );
  if (actionMatch?.[1] && actionMatch[2]) {
    const verb = actionMatch[1].toLowerCase();
    const objectWords = extractObjectWords(actionMatch[2], 2);
    if (objectWords.length > 0) {
      return titleCaseWords([verb, ...objectWords].slice(0, 3));
    }
    return titleCaseWords([verb]);
  }

  const words = meaningfulWords(stripped, 3);
  if (words.length > 0) return titleCaseWords(words);
  return null;
}

function titleFromPlanItem(text: string): string | null {
  const normalized = normalizeTaskText(text);
  if (!normalized) return null;

  const actionMatch = normalized.match(
    new RegExp(`^(${[...ACTION_VERBS].join('|')})\\b\\s+(.+)`, 'i'),
  );
  if (actionMatch?.[1] && actionMatch[2]) {
    const verb = actionMatch[1].toLowerCase();
    const objectWords = extractObjectWords(actionMatch[2], 2);
    if (objectWords.length > 0) {
      return titleCaseWords([verb, ...objectWords].slice(0, 3));
    }
  }

  const words = meaningfulWords(normalized, 3);
  return words.length > 0 ? titleCaseWords(words) : null;
}

function titleFromStreamState(streamState: AgentStreamState | undefined): string | null {
  if (!streamState || streamState.type !== 'tool') return null;
  return TOOL_ACTIVITY_LABELS[streamState.toolName] ?? 'Running Tools';
}

function titleFromIdleStatus(
  idleStatus: { title: string; detail?: string } | null | undefined,
): string | null {
  if (!idleStatus?.title) return null;
  const lower = idleStatus.title.toLowerCase();
  if (GENERIC_IDLE_TITLES.has(lower)) return null;

  const words = meaningfulWords(idleStatus.title, 3);
  if (words.length === 0 && idleStatus.detail) {
    const detailWords = meaningfulWords(idleStatus.detail, 3);
    if (detailWords.length > 0) return titleCaseWords(detailWords);
  }
  return words.length > 0 ? titleCaseWords(words) : null;
}

/** Names derived from the user's task — safe to persist. */
export function deriveStableAgentDisplayName(input: NamingInput): string | null {
  if (input.displayName?.trim()) return input.displayName.trim();
  if (input.threadDisplayName?.trim()) return input.threadDisplayName.trim();

  const userText = getFirstUserMessageText(input.messages);
  if (userText) {
    const fromUser = titleFromUserText(userText);
    if (fromUser) return fromUser;
  }

  const planText = getFirstPlanItemText(input.messages);
  if (planText) {
    const fromPlan = titleFromPlanItem(planText);
    if (fromPlan) return fromPlan;
  }

  return null;
}

export function deriveAgentDisplayName(input: NamingInput): string | null {
  const stable = deriveStableAgentDisplayName(input);
  if (stable) return stable;

  const fromTool = titleFromStreamState(input.streamState);
  if (fromTool) return fromTool;

  const fromIdle = titleFromIdleStatus(input.idleStatus);
  if (fromIdle) return fromIdle;

  return null;
}

export function getAgentDisplayName(entry: AgentInstanceState): string {
  return (
    deriveAgentDisplayName({
      displayName: entry.displayName,
      threadDisplayName: entry.thread.displayName,
      messages: entry.thread.messages,
      idleStatus: entry.idleStatus,
      streamState: entry.streamState,
    }) ?? (entry.thread.messages.length === 0 ? 'New agent' : 'Agent task')
  );
}
