export type McpPresetUiDefinition = {
  id: string;
  name: string;
  description: string;
  envVarsNeeded?: string[];
  needsFilesystemRoots?: boolean;
};

export const MCP_PRESETS_UI: McpPresetUiDefinition[] = [
  {
    id: 'server-filesystem',
    name: 'Filesystem+',
    description: 'Read and write files via @modelcontextprotocol/server-filesystem.',
    envVarsNeeded: ['workspace roots'],
    needsFilesystemRoots: true,
  },
  {
    id: 'mcp-server-git',
    name: 'Git',
    description: 'Git operations via @modelcontextprotocol/server-git.',
    envVarsNeeded: ['repository path'],
    needsFilesystemRoots: true,
  },
  {
    id: 'nexus-os',
    name: 'OS Control',
    description: 'Clipboard, notifications, open paths/URLs, and system info.',
  },
  {
    id: 'nexus-shell',
    name: 'Shell',
    description: 'Run shell commands via a built-in wrapper.',
  },
  {
    id: 'playwright-mcp',
    name: 'Browser',
    description: 'Browser automation via @playwright/mcp.',
  },
];
