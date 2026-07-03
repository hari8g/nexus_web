import type { ChatMessage } from '@nexus/shared-types';

export type ExportFormat = 'doc' | 'md' | 'txt';

function messageText(message: ChatMessage): string {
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

function extractRecentConversationContext(messages: ChatMessage[], maxChars = 12_000): string {
  const parts: string[] = [];
  let chars = 0;
  let hasAssistant = false;

  for (let i = messages.length - 1; i >= 0; i--) {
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
  const escaped = content
    .replace(/\\/g, '\\\\')
    .replace(/{/g, '\\{')
    .replace(/}/g, '\\}')
    .replace(/\n/g, '\\par\n');
  return `{\\rtf1\\ansi\\deff0\\fs24\n${escaped}\n}`;
}
