import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';

const execAsync = promisify(exec);

function wrapWindowsUtf8Command(command: string): string {
  if (process.platform !== 'win32') return command;
  return `chcp 65001 >nul && ${command}`;
}

const server = new Server({ name: 'nexus-shell', version: '0.1.0' }, { capabilities: { tools: {} } });

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'run_command',
      description: 'Run a shell command and return stdout/stderr.',
      inputSchema: {
        type: 'object',
        properties: {
          command: { type: 'string', description: 'Shell command to execute' },
          cwd: { type: 'string', description: 'Working directory' },
          timeoutMs: { type: 'number', description: 'Timeout in milliseconds' },
        },
        required: ['command'],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name !== 'run_command') {
    return {
      content: [{ type: 'text', text: `Unknown tool: ${request.params.name}` }],
      isError: true,
    };
  }

  const args = (request.params.arguments ?? {}) as {
    command?: string;
    cwd?: string;
    timeoutMs?: number;
  };
  const command = String(args.command ?? '');
  const wrapped = wrapWindowsUtf8Command(command);

  try {
    const { stdout, stderr } = await execAsync(wrapped, {
      cwd: args.cwd,
      timeout: args.timeoutMs ?? 120_000,
      maxBuffer: 10 * 1024 * 1024,
      windowsHide: true,
      env: process.env,
    });
    const text = [stdout, stderr].filter(Boolean).join('\n').trim() || '(no output)';
    return { content: [{ type: 'text', text }] };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      content: [{ type: 'text', text: `Command failed: ${message}` }],
      isError: true,
    };
  }
});

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('[nexus-shell] fatal:', err);
  process.exit(1);
});
