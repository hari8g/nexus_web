import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import clipboard from 'clipboardy';
import notifier from 'node-notifier';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';

const execFileAsync = promisify(execFile);

const TOOLS = [
  {
    name: 'clipboard_read',
    description: 'Read text from the system clipboard.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'clipboard_write',
    description: 'Write text to the system clipboard.',
    inputSchema: {
      type: 'object',
      properties: { text: { type: 'string', description: 'Text to copy' } },
      required: ['text'],
    },
  },
  {
    name: 'show_notification',
    description: 'Show a native desktop notification.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        body: { type: 'string' },
      },
      required: ['title'],
    },
  },
  {
    name: 'open_path',
    description: 'Open a file or folder with the default application.',
    inputSchema: {
      type: 'object',
      properties: { path: { type: 'string' } },
      required: ['path'],
    },
  },
  {
    name: 'open_url',
    description: 'Open a URL in the default browser.',
    inputSchema: {
      type: 'object',
      properties: { url: { type: 'string' } },
      required: ['url'],
    },
  },
  {
    name: 'system_info',
    description: 'Return platform, architecture, hostname, and memory stats.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
  },
] as const;

async function openExternal(target: string, kind: 'path' | 'url'): Promise<string> {
  if (process.platform === 'darwin') {
    await execFileAsync('open', [target]);
    return `Opened ${target}`;
  }
  if (process.platform === 'win32') {
    const cmd = `start "" "${target}"`;
    await execFileAsync('cmd.exe', ['/c', `chcp 65001 >nul && ${cmd}`], { windowsHide: true });
    return `Opened ${target}`;
  }
  await execFileAsync('xdg-open', [target]);
  return `Opened ${target}`;
}

const server = new Server({ name: 'nexus-os', version: '0.1.0' }, { capabilities: { tools: {} } });

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
    annotations: 'annotations' in tool ? tool.annotations : undefined,
  })),
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const args = (request.params.arguments ?? {}) as Record<string, string>;
  switch (request.params.name) {
    case 'clipboard_read':
      return { content: [{ type: 'text', text: await clipboard.read() }] };
    case 'clipboard_write':
      await clipboard.write(String(args.text ?? ''));
      return { content: [{ type: 'text', text: 'Clipboard updated.' }] };
    case 'show_notification':
      await new Promise<void>((resolve, reject) => {
        notifier.notify(
          { title: String(args.title ?? ''), message: String(args.body ?? ''), wait: false },
          (err) => (err ? reject(err) : resolve()),
        );
      });
      return { content: [{ type: 'text', text: 'Notification shown.' }] };
    case 'open_path':
      return {
        content: [{ type: 'text', text: await openExternal(String(args.path ?? ''), 'path') }],
      };
    case 'open_url':
      return {
        content: [{ type: 'text', text: await openExternal(String(args.url ?? ''), 'url') }],
      };
    case 'system_info': {
      const info = {
        platform: process.platform,
        arch: process.arch,
        hostname: os.hostname(),
        release: os.release(),
        totalMemoryBytes: os.totalmem(),
        freeMemoryBytes: os.freemem(),
        cpus: os.cpus().length,
      };
      return { content: [{ type: 'text', text: JSON.stringify(info, null, 2) }] };
    }
    default:
      return {
        content: [{ type: 'text', text: `Unknown tool: ${request.params.name}` }],
        isError: true,
      };
  }
});

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('[nexus-os] fatal:', err);
  process.exit(1);
});
