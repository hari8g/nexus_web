import { createHash } from 'node:crypto';

const SENSITIVE_KEY = /token|key|secret|password/i;

export function hashMcpArgs(args: Record<string, unknown>): string {
  return createHash('sha256').update(JSON.stringify(args)).digest('hex');
}

export function redactMcpArgsPreview(args: Record<string, unknown>, maxLen = 500): string {
  const redacted: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(args)) {
    redacted[key] = SENSITIVE_KEY.test(key) ? '[REDACTED]' : value;
  }
  const text = JSON.stringify(redacted);
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 3)}...`;
}
