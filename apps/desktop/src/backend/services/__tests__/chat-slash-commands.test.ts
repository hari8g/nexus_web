import { describe, expect, it } from 'vitest';
import { parseSlashCommand } from '../../../ui/lib/chat-slash-commands.js';

describe('chat-slash-commands', () => {
  it('parses /doc with optional path', () => {
    const parsed = parseSlashCommand('/doc notes/summary.doc', '/tmp/workspace');
    expect(parsed.command).toBe('doc');
    expect(parsed.exportFromConversation?.format).toBe('doc');
    expect(parsed.exportFromConversation?.path).toBe('/tmp/workspace/notes/summary.doc');
  });

  it('parses /md and /txt with default filenames', () => {
    const md = parseSlashCommand('/md', '/tmp/workspace');
    expect(md.exportFromConversation?.format).toBe('md');
    expect(md.exportFromConversation?.path).toMatch(/\/tmp\/workspace\/export-.*\.md$/);

    const txt = parseSlashCommand('/txt out/notes', '/tmp/workspace');
    expect(txt.exportFromConversation?.format).toBe('txt');
    expect(txt.exportFromConversation?.path).toBe('/tmp/workspace/out/notes.txt');
  });
});
