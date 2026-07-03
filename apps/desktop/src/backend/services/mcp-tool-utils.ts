import type { InternalToolInfo, McpToolDef, RawMCPToolCall } from '@nexus/shared-types';

/** Lowercase; non-alphanumerics become hyphens. */
export function slugifyMcpName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function buildNamespacedMcpToolName(serverName: string, toolName: string): string {
  return `${slugifyMcpName(serverName)}__${toolName}`;
}

export function parseNamespacedMcpToolName(namespacedName: string): {
  serverSlug: string;
  toolName: string;
} | null {
  const sep = namespacedName.indexOf('__');
  if (sep <= 0) return null;
  return {
    serverSlug: namespacedName.slice(0, sep),
    toolName: namespacedName.slice(sep + 2),
  };
}

export function mcpToolDefToInternalToolInfo(tool: McpToolDef): InternalToolInfo {
  const schema = tool.inputSchema as {
    properties?: Record<string, { description?: string; type?: string }>;
  };
  const params: InternalToolInfo['params'] = {};
  if (schema.properties) {
    for (const [key, val] of Object.entries(schema.properties)) {
      params[key] = { description: val.description ?? val.type ?? 'parameter' };
    }
  }
  return {
    name: tool.namespacedName,
    description: tool.description,
    params,
    mcpServerName: tool.serverName,
  };
}

type McpContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mimeType: string }
  | { type: 'resource'; resource?: unknown }
  | { type: 'audio'; data?: string; mimeType?: string }
  | Record<string, unknown>;

type McpCallToolResult = {
  content?: McpContentBlock[];
  isError?: boolean;
  [key: string]: unknown;
};

export function mapMcpResultToRawToolCall(
  sdkResult: McpCallToolResult,
  toolName: string,
  serverName: string,
): RawMCPToolCall {
  const blocks = sdkResult.content ?? [];
  const textParts: string[] = [];

  for (const block of blocks) {
    if (block.type === 'text' && typeof block.text === 'string') {
      textParts.push(block.text);
    }
  }

  if (sdkResult.isError) {
    return {
      event: 'error',
      toolName,
      serverName,
      text: textParts.join('\n') || 'MCP tool returned an error.',
    };
  }

  const imageBlock = blocks.find(
    (b): b is { type: 'image'; data: string; mimeType: string } =>
      b.type === 'image' && typeof (b as { data?: string }).data === 'string',
  );
  if (imageBlock && textParts.length === 0) {
    const mimeType = imageBlock.mimeType;
    const allowed = new Set([
      'image/png',
      'image/jpeg',
      'image/gif',
      'image/webp',
      'image/svg+xml',
      'image/bmp',
      'image/tiff',
      'image/vnd.microsoft.icon',
    ]);
    return {
      event: 'image',
      toolName,
      serverName,
      image: {
        data: imageBlock.data,
        mimeType: (allowed.has(mimeType) ? mimeType : 'image/png') as Extract<
          RawMCPToolCall,
          { event: 'image' }
        >['image']['mimeType'],
      },
    };
  }

  if (blocks.some((b) => b.type === 'audio')) {
    return { event: 'audio', toolName, serverName };
  }

  if (blocks.some((b) => b.type === 'resource')) {
    return { event: 'resource', toolName, serverName };
  }

  return {
    event: 'text',
    toolName,
    serverName,
    text: textParts.join('\n') || '(empty MCP tool result)',
  };
}

export function mcpResultToContent(result: RawMCPToolCall): string {
  if (result.event === 'text' || result.event === 'error') {
    return result.text ?? '';
  }
  if (result.event === 'image') {
    return `[Image: ${result.image?.mimeType ?? 'unknown'}]`;
  }
  if (result.event === 'audio') {
    return '[Audio response]';
  }
  if (result.event === 'resource') {
    return '[Resource response]';
  }
  return '';
}

export function rawToolParamsToMcpArgs(raw: Record<string, string | undefined>): Record<string, unknown> {
  const args: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value === undefined) continue;
    try {
      args[key] = JSON.parse(value);
    } catch {
      args[key] = value;
    }
  }
  return args;
}
