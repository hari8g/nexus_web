# NexusDesk — Step-by-Step Implementation Plan (All Phases)

*Companion to `nexusdesk-proposal.md`. Every task below names the exact file(s) in `hari8g/nexus_web` to create or modify. Ordered for a single engineer (or 1–2 pairing) working sequentially; each phase ends with an acceptance checklist you can literally tick off.*

---

## How to use this document

Each phase is broken into **Steps**. Each step lists:
- **Files** — create (🆕) or modify (✏️)
- **What to do** — concrete enough to hand to Cursor/Claude Code as a task
- **Done when** — a testable condition

Phases are ordered by dependency, not by the numbering in the original proposal — MCP Phase 1 and Thread Persistence come first because nothing else meaningfully depends on them, but everything else depends on them.

---

## PHASE A — MCP Client Runtime (was "MCP Phase 1")

**Goal:** Replace the `"MCP tools are not supported"` stub with a real, working MCP client that can spawn stdio servers, discover tools, and let the agent call them.

### A1. Add the SDK and base types

**Files:** ✏️ `apps/desktop/package.json`, 🆕 `packages/shared-types/src/mcp-types.ts`, ✏️ `packages/shared-types/src/index.ts`

1. Add `"@modelcontextprotocol/sdk": "^1.x"` to `apps/desktop/package.json` dependencies. Run `pnpm install` from repo root (this triggers `postinstall` → `rebuild-electron-native.mjs`, so expect a native rebuild pass).
2. Create `mcp-types.ts` with the runtime-facing types that don't yet exist:
   ```ts
   export type McpServerStatus = 'stopped' | 'starting' | 'running' | 'error';

   export type McpToolDef = {
     serverId: string;
     serverName: string;
     name: string;              // raw tool name from the server
     namespacedName: string;    // `${slug(serverName)}__${name}`
     description: string;
     inputSchema: Record<string, unknown>; // JSON Schema, passed through
     readOnlyHint?: boolean;    // from MCP tool annotations, if present
   };

   export type McpServerRuntimeState = {
     id: string;
     status: McpServerStatus;
     tools: McpToolDef[];
     lastError?: string;
     restartCount: number;
     startedAt?: number;
   };

   export type McpTrustLevel = 'always_ask' | 'auto_readonly' | 'auto_all';
   ```
3. Extend the existing `MCPServerConfig` (in `karton-contract.ts`) with a `trustLevel: McpTrustLevel` field (default `'always_ask'`) and an optional `presetId?: string` (for Phase B preset tracking). Keep this additive — don't remove existing fields, since `mcp-section.tsx` already reads `command/args/env/enabled`.
4. Export `mcp-types.ts` from `packages/shared-types/src/index.ts`.

**Done when:** `pnpm typecheck` passes with the new types present but unused.

### A2. Build `McpClientService`

**Files:** 🆕 `apps/desktop/src/backend/services/mcp-client-service.ts`

1. Implement the service skeleton:
   ```ts
   import { Client } from '@modelcontextprotocol/sdk/client/index.js';
   import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
   import type { MCPServerConfig } from '@nexus/shared-types';
   import type { McpToolDef, McpServerRuntimeState } from '@nexus/shared-types';
   import type { KartonService } from './karton-service.js';

   type Runtime = {
     config: MCPServerConfig;
     client: Client | null;
     transport: StdioClientTransport | null;
     status: McpServerRuntimeState['status'];
     tools: McpToolDef[];
     lastError?: string;
     restartCount: number;
   };

   export class McpClientService {
     private runtimes = new Map<string, Runtime>();
     constructor(private opts: { kartonService: KartonService }) {}

     async startServer(cfg: MCPServerConfig): Promise<void> { /* step 2 */ }
     async stopServer(id: string): Promise<void> { /* step 3 */ }
     async restartServer(id: string): Promise<void> { /* stop then start */ }
     async callTool(namespacedName: string, args: unknown, signal?: AbortSignal) { /* step 4 */ }
     getEnabledTools(): McpToolDef[] { /* flatten runtimes where status==='running' */ }
     private publishState() { /* write into kartonService.state.mcp */ }
   }
   ```
2. `startServer`: build `StdioClientTransport` with `command`, `args`, and merged `env` (base `process.env` + proxy vars from settings, Phase D + `cfg.env`). Call `client.connect(transport)`, then `client.listTools()`. Map each tool to `McpToolDef` with `namespacedName = slugify(cfg.name) + '__' + tool.name`. Store in `runtimes`, set `status: 'running'`, call `publishState()`.
   - On connect failure or `listTools()` rejection: set `status: 'error'`, `lastError: String(err)`, still `publishState()` — never throw out of `startServer` (callers loop over many servers at boot).
3. `stopServer`: `await client?.close()`, remove from map (or mark `stopped`), `publishState()`.
4. `callTool`: look up runtime by namespaced-name prefix, `client.callTool({ name: rawName, arguments: args }, { signal })`, map SDK content blocks (`text` / `image` / `resource`) to the existing `RawMCPToolCall` union from `tools-types.ts` — this mapping is the connective tissue back into the rest of the app, so keep it a pure function `mapMcpResultToRawToolCall(sdkResult, toolName, serverName): RawMCPToolCall` you can unit-test in isolation.
5. Add a `slugify` helper (lowercase, non-alphanumerics → `-`) — reuse across namespacing and any preset IDs.

**Done when:** a standalone script (`scripts/mcp-smoke-test.mjs`, throwaway) can `startServer` against `npx -y @modelcontextprotocol/server-filesystem .` and print discovered tool names.

### A3. Lifecycle wiring in main process

**Files:** ✏️ `apps/desktop/src/backend/main.ts`

1. Instantiate `mcpClientService = new McpClientService({ kartonService })` alongside the other services (near line ~59 where `agentManagerService` is constructed).
2. After `kartonService` is ready and settings are loaded, iterate `settings.mcpServers.filter(s => s.enabled)` and call `startServer` for each — don't block app-ready on this; fire-and-forget with a max concurrency of ~4 (`p-limit` or a simple queue) since spawning many stdio processes at once is slow on Windows.
3. On `settings.update` where `mcpServers` changed: diff old vs new config (added / removed / edited / toggled) and start/stop/restart only the deltas — don't restart everything on every settings save.
4. On `app.on('before-quit')`: `await Promise.allSettled(runtimes.map(r => mcpClientService.stopServer(r.id)))` with a 3s timeout per server before force-kill, so quitting the app never hangs on a wedged MCP server.

**Done when:** launching the app with one filesystem MCP server enabled in settings results in `state.mcp['<id>'].status === 'running'` within ~2s, visible via a temporary `console.log` of Karton state.

### A4. Wire into `prompts.ts` tool availability

**Files:** ✏️ `apps/desktop/src/backend/services/agent-manager-service.ts`

1. Where the agent run is constructed (before calling into `agent-loop.ts`), fetch `mcpClientService.getEnabledTools()` and convert each `McpToolDef` to the `InternalToolInfo` shape expected by `prompts.ts:availableTools` (name → `namespacedName`, description passthrough, params derived from `inputSchema.properties`).
2. Pass this array as the `mcpTools` argument that already flows into `chat_systemMessage_stable` — no changes needed inside `prompts.ts` itself since `availableTools` already restricts MCP tools to `chatMode === 'agent'` (Build mode) at line 469.

**Done when:** in Build mode, the system prompt (log it once to a debug file) includes XML tool definitions for the namespaced MCP tools; in Chat mode it does not.

### A5. Replace the stub in `agent-loop.ts`

**Files:** ✏️ `packages/agent-core/src/agent-loop.ts`

1. Locate the block around line 675 (`'MCP tools are not supported in this environment.'`). Replace with:
   - Resolve `serverName`/`serverId` from the namespaced tool name (split on `__`).
   - Route through the existing approval flow: if `mcpServerName` maps to a server whose `trustLevel !== 'auto_all'` (and, for `auto_readonly`, the tool's `readOnlyHint !== true`), call `_setStreamStateAwaitingUser('MCP tools')` exactly as the existing `edits`/`terminal` paths do — **do not build a new approval mechanism**, reuse `pendingApprovalType` and the existing `PendingApproval` message shape.
   - On approval, call an injected `mcpToolCaller: (namespacedName, args, signal) => Promise<RawMCPToolCall>` (constructor-injected into `AgentLoop`, backed by `McpClientService.callTool` at the call site in `agent-manager-service.ts` — keep `agent-core` free of an Electron/SDK dependency; it should only see a callback).
   - Map the result into a `StoredToolMessage` with `type: 'success'`, `result: RawMCPToolCall`, exactly matching the existing MCP branch of the `StoredToolMessage` union in `chat-types.ts` (already typed — no changes needed there).
2. Respect cancellation: pass the `AbortSignal` already used for `cancelRun` (search `agent-loop.ts` for how terminal/tool calls are cancelled today and mirror it).

**Done when:** in Build mode, asking the agent to "list files in my Documents folder" (with a filesystem MCP server enabled and rooted outside the workspace) produces a real tool call, an approval prompt, and a correct result rendered in `tool-message-card.tsx` with no code changes needed in that component (it already renders `RawMCPToolCall` generically).

### A6. Minimal settings-UI feedback (defer full UI to Phase F)

**Files:** ✏️ `apps/desktop/src/ui/screens/settings/mcp-section.tsx`

1. Add a small colored status dot per server row (`green` running / `gray` stopped / `red` error) by reading `useKartonState(s => s.mcp)`. This is the only UI change in this phase — full trust-level UI, logs, and presets are Phase F.

**Phase A acceptance checklist**
- [ ] `@modelcontextprotocol/sdk` installed, builds clean on Windows and macOS
- [ ] Enabling a server in settings starts it; disabling stops it; editing restarts it
- [ ] `state.mcp` reflects live status
- [ ] Build-mode agent can discover and call an MCP tool end-to-end with approval gating
- [ ] Chat-mode agent never sees MCP tools
- [ ] App quits cleanly with servers running (no zombie `node`/`npx` processes — verify via Task Manager / Activity Monitor)

---

## PHASE B — Thread Persistence

**Goal:** Conversations survive app restart. Prerequisite for auto-context, compaction, and search.

### B1. Schema

**Files:** ✏️ `packages/waif/src/workspace-memory-service.ts` (or, cleaner, 🆕 `packages/waif/src/thread-store.ts` sharing the same DB file/connection)

1. Add tables to the existing `nexusdesk-waif.db` (reuse the connection pattern already in `workspace-memory-service.ts`):
   ```sql
   CREATE TABLE IF NOT EXISTS chat_threads (
     id TEXT PRIMARY KEY,
     agent_id TEXT NOT NULL,
     display_name TEXT,
     workspace_paths TEXT NOT NULL DEFAULT '[]', -- JSON array
     chat_mode TEXT NOT NULL DEFAULT 'agent',
     created_at INTEGER NOT NULL,
     updated_at INTEGER NOT NULL
   );
   CREATE TABLE IF NOT EXISTS chat_messages (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     thread_id TEXT NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
     seq INTEGER NOT NULL,          -- position in thread
     message_json TEXT NOT NULL,    -- serialized ChatMessage (union type, see B2)
     created_at INTEGER NOT NULL
   );
   CREATE INDEX IF NOT EXISTS idx_chat_messages_thread ON chat_messages(thread_id, seq);
   CREATE VIRTUAL TABLE IF NOT EXISTS chat_messages_fts USING fts5(
     content, thread_id UNINDEXED, content='chat_messages', content_rowid='id'
   );
   ```
   The FTS5 table gives you thread search "for free" later (Phase H) — build it now while you're touching schema.
2. `ChatThreadStore` class with `saveThread(thread: ChatThread)`, `loadThread(id): ChatThread | null`, `listThreads(opts): ThreadSummary[]`, `deleteThread(id)`, `searchMessages(query): { threadId, snippet }[]`.
   - `saveThread` should be an upsert: delete+reinsert messages for that thread in a transaction (simplest correct approach given `ChatMessage[]` is small per-save; optimize to incremental append later if profiling shows it matters).

### B2. Serialization

**Files:** ✏️ `packages/shared-types/src/chat-types.ts` (only if needed), 🆕 `packages/agent-core/src/thread-serialization.ts`

1. `ChatMessage` is already a discriminated union (`user | assistant | tool | interrupted_streaming_tool | checkpoint | plan`) — it's JSON-serializable as-is (`JSON.stringify`/`JSON.parse` round-trips it since there are no functions/Dates in the shape — verify by checking `AnthropicReasoning` and `RawMCPToolCall` contain no non-JSON values).
2. Write `serializeMessage`/`deserializeMessage` as thin wrappers now so future schema migrations (e.g. adding a `version` field) have a single choke point rather than scattering `JSON.parse` calls.

### B3. Hook into the agent lifecycle

**Files:** ✏️ `apps/desktop/src/backend/services/agent-manager-service.ts`, ✏️ `apps/desktop/src/backend/main.ts`

1. On every `onFinalMessage` / `onError` (end of a turn) and on `sendMessage`/`editUserMessage`/`rewindToCheckpoint`, call `threadStore.saveThread(agent.thread)` — debounce to ~500ms trailing per agent so rapid streaming text updates don't hammer SQLite (only persist on turn boundaries, not per-token).
2. On app boot, after `kartonService` initializes empty state: `threadStore.listThreads({ limit: 50 })` → hydrate `state.agents` and `state.agentRail` ordering. Keep this bounded (don't load full message arrays for all threads at boot — lazy-load full `ChatThread.messages` on `agent.select`, only summary metadata upfront).
3. On `agent.delete`, call `threadStore.deleteThread(agentId)`.

### B4. Resume UX

**Files:** ✏️ `apps/desktop/src/ui/screens/layout/empty-chat-state.tsx` or 🆕 a small `resume-banner.tsx`

1. On first render after boot, if there were active/recent threads, show a lightweight "Welcome back — you have N ongoing conversations" with quick links into the agent rail (which now already lists them since B3.2 hydrated state). This is UI sugar, not core — keep it small.

**Phase B acceptance checklist**
- [ ] Kill the app mid-conversation, relaunch: full message history is back, including tool cards and checkpoints
- [ ] Deleting an agent removes its DB rows (verify with a SQLite browser)
- [ ] Boot time with 50+ historical threads stays under ~1s (lazy-load messages)
- [ ] FTS5 table populates on save (spot-check with a manual `SELECT * FROM chat_messages_fts WHERE chat_messages_fts MATCH 'foo'`)

---

## PHASE C — Dual-Mode UI, File-Tree CRUD, Chat-Native File Creation

*(was proposal §1.1 / §1.2)*

### C1. Mode toggle

**Files:** ✏️ `apps/desktop/src/ui/screens/sidebar/chat-input.tsx`, 🆕 `apps/desktop/src/ui/components/mode-toggle.tsx`

1. Build a two-segment control (`Chat` / `Build`) reading `useKartonState(s => s.agents[activeAgentId]?.chatMode)` and calling the existing `agent.setMode(agentId, mode)` procedure — no backend changes needed, `karton-contract.ts` already defines this procedure and `prompts.ts` already gates tools on it.
2. Map UI labels to internal values: `Chat → 'gather'`, `Build → 'agent'`. (Leave `'normal'` as an internal-only fallback state, not user-selectable, used automatically when no workspace is mounted — add that fallback logic in `agent-manager-service.ts` where mode is read.)
3. Style: blue accent border on the chat input container for Chat mode, amber for Build — a single conditional class in the input wrapper.
4. Bind `Cmd/Ctrl+.` in the existing keyboard handler (`chat-input.tsx` already has key handling for slash/mention pickers — add a global-ish listener scoped to the input) to flip mode.
5. Persist last-used mode per agent — already free, since `chatMode` lives on `AgentInstanceState` and now persists via Phase B.

### C2. Mode escalation chip

**Files:** ✏️ `packages/agent-core/src/agent-loop.ts`, ✏️ `packages/shared-types/src/chat-types.ts`, ✏️ `apps/desktop/src/ui/screens/sidebar/chat-message-renderer.tsx`

1. Add a new `ChatMessage` variant: `{ role: 'mode_escalation_request'; toolName: ToolName; suggestedMode: 'agent' }`.
2. In `agent-loop.ts`, when the LLM (in `gather` mode) attempts a tool call not present in `availableTools('gather', …)` — i.e., a mutating builtin or any MCP tool — don't treat it as an error. Emit the `mode_escalation_request` message and end the turn cleanly (no retry loop).
3. Render it in `chat-message-renderer.tsx` as a small inline card: *"This needs Build mode to [create/edit/run …]. [Switch & Continue]"*. Clicking calls `agent.setMode(agentId, 'agent')` then immediately resends the same user message (grab it from the previous `user` message in the thread) with `forceAgentPlan` off.

### C3. File-tree context menu

**Files:** ✏️ `apps/desktop/src/ui/screens/file-tree/file-tree-node.tsx`, ✏️ `apps/desktop/src/ui/screens/file-tree/file-tree-panel.tsx`, 🆕 `apps/desktop/src/ui/components/context-menu.tsx` (or add `@radix-ui/react-context-menu` dependency)

1. Add `@radix-ui/react-context-menu` to `apps/desktop/package.json` (small, unstyled, matches the existing Radix-adjacent component patterns already in `ui/components/ui/`).
2. Wrap each `file-tree-node.tsx` row in a `ContextMenu.Trigger`. Menu items: New File, New Folder, Rename, Duplicate, Delete, Copy Path, Copy Relative Path, Reveal in Finder/Explorer (calls the existing `fileSystem.openInFinder` procedure — already implemented, just unused in UI).
3. **New File / New Folder:** insert a transient "editing" node into local component state (not yet persisted) rendered as an `<input autoFocus>` in place of the label. On Enter: call `fileSystem.createEntry(path, isDirectory)` → on success, `workspace.refreshTree(mountKey)`. On Escape: discard.
4. **Rename:** same inline-input pattern pre-filled with current name, calling `fileSystem.renameEntry(oldPath, newPath)` on Enter.
5. **Delete:** confirm dialog (reuse whatever confirm pattern `mcp-section.tsx`'s `window.confirm` already establishes, or upgrade to a proper modal if one exists in `ui/components/`) → `fileSystem.deleteEntry(path, recursive: isDirectory)`.
6. **Drag-drop move:** add HTML5 drag handlers (`draggable`, `onDragStart` storing the source path, `onDrop` on directory nodes calling `renameEntry(sourcePath, path.join(targetDir, basename))`).

### C4. Recursive directory creation

**Files:** ✏️ `apps/desktop/src/backend/services/file-system-service.ts`

1. Find `createEntry` — change the folder-creation branch to `fs.mkdir(fullPath, { recursive: true })` (currently likely a plain `mkdir`, given the 206-line file's simplicity). For file creation with a nested path (e.g. `components/Button.tsx` typed into the `/new` command or the mention-create flow), `mkdir(path.dirname(fullPath), { recursive: true })` before `writeFile`.

**Done when:** typing `New Folder → "a/b/c"` in one shot creates all three nested directories.

### C5. Chat-native creation — slash command

**Files:** ✏️ `apps/desktop/src/ui/lib/chat-slash-commands.ts`, ✏️ `apps/desktop/src/ui/screens/sidebar/chat-input.tsx`

1. Add `'new'` to `SlashCommandId`, register `{ id: 'new', label: '/new', description: 'Create a file or folder' }` in `SLASH_COMMANDS`.
2. Extend `parseSlashCommand` to recognize `/new <path>` (trailing `/` or no extension → folder) and return a new `ParsedSlashCommand.createEntry?: { path: string; isDirectory: boolean }` field.
3. In `chat-input.tsx`'s submit handler, if `createEntry` is present, call `fileSystem.createEntry` directly (bypass the LLM entirely — this should feel instant), then open the file in Monaco (`editor-file-pane.tsx`'s open mechanism) and push a `File` `StagingSelection` into the pending message so the next chat turn already has it as context.

### C6. `@`-mention create-on-miss

**Files:** ✏️ `apps/desktop/src/ui/screens/sidebar/chat-input.tsx`

1. In the mention picker logic (~line 108), when `mentionSuggestions` is empty for a non-empty query that looks like a path (contains `.` or `/`), append a synthetic suggestion row `{ type: 'create', path: query }` rendered distinctly ("+ Create `src/hooks/use-thing.ts`"). Selecting it: `fileSystem.createEntry` (using C4's recursive mkdir) then inserts the mention exactly as an existing-file selection would.

### C7. Tool-result file cards + tree pulse

**Files:** ✏️ `apps/desktop/src/ui/screens/sidebar/tool-message-card.tsx`, ✏️ `apps/desktop/src/ui/screens/file-tree/file-tree-panel.tsx`

1. In `tool-message-card.tsx`, add a specific rendering branch for `name === 'create_file_or_folder'` with success: show the path, an "Open" button (opens in Monaco), and a "Reveal" button (`openInFinder`, or scroll-and-highlight in the tree panel via a shared event bus — reuse `nexus-events.ts` which already exists for cross-component signaling).
2. In `file-tree-panel.tsx`, subscribe to `fileSystem.onFileChanged` (already a defined client procedure in `karton-contract.ts`, likely already wired for external changes) — on `changeType === 'create'`, briefly apply a CSS pulse/highlight class to the matching node after the tree refreshes.

**Phase C acceptance checklist**
- [ ] Mode toggle switches tool availability live, no restart needed
- [ ] Asking for a mutating action in Chat mode produces the escalation chip, not a silent failure
- [ ] Right-click → New File/Folder/Rename/Delete all work at any tree depth, including nested-path creation
- [ ] Drag-drop move works within the tree
- [ ] `/new src/x/y.ts` creates instantly without an LLM round-trip
- [ ] `@src/nonexistent.ts` in chat offers a create option
- [ ] Agent-created files pulse in the tree and are one-click-openable from the tool card

---

## PHASE D — MCP Phase 2: OS Bridge Presets & Windows/Proxy Hardening

### D1. Config file layering

**Files:** 🆕 `apps/desktop/src/backend/services/mcp-config-loader.ts`

1. Implement loading order: read `~/.nexusdesk/mcp.json` (global) → merge `<activeWorkspaceRoot>/.nexusdesk/mcp.json` (per-workspace) on top, keyed by server `id`/`name` so a workspace file can override or add servers without duplicating the global list.
2. Use `chokidar` (already a dependency pattern — mirror how `rules-engine-service.ts` watches `.nexusrules`) to watch both files; on change, re-diff against `McpClientService`'s running servers and start/stop the delta.
3. Only start per-workspace servers while that workspace is the `activeWorkspaceKey` or mounted on an active agent; stop them on `workspace.disconnect`.

### D2. Import from other tools' configs

**Files:** ✏️ `apps/desktop/src/ui/screens/settings/mcp-section.tsx`, ✏️ karton `settings` procedures

1. Add an "Import…" button opening a file picker (reuse `workspace.openPicker`-style dialog invocation) filtered to `.json`. Parse `{ mcpServers: { [name]: { command, args, env } } }` (the Claude Desktop / Cursor format) and map to `MCPServerConfig[]`, defaulting `trustLevel: 'always_ask'`, `enabled: false` (require explicit opt-in per imported server rather than auto-enabling).

### D3. In-house `nexus-os` MCP server (OS control)

**Files:** 🆕 `packages/mcp-os/` (new workspace package: `package.json`, `src/index.ts`, `tsconfig.json`; add to `pnpm-workspace.yaml` — already glob-matches `packages/*` so no change needed there)

1. Scaffold a minimal stdio MCP server using the SDK's `Server` class (mirror the client usage from Phase A but server-side: `import { Server } from '@modelcontextprotocol/sdk/server/index.js'` + `StdioServerTransport`).
2. Implement tools, each a thin wrapper over Electron APIs (this package runs in a child process, so it needs `electron`'s remote-free APIs — simplest is to expose these as a small IPC-free set that talks to the OS directly via Node, not Electron, where possible; for clipboard/notifications that need Electron proper, have the "tool" shell out to a tiny helper invoked with `electron.app` context, or — simpler — implement clipboard via the `clipboardy` npm package and notifications via `node-notifier`, both Electron-independent, so this server has zero dependency on running inside Electron):
   - `clipboard_read` / `clipboard_write`
   - `show_notification({ title, body })`
   - `open_path({ path })` / `open_url({ url })`
   - `system_info()` → platform, arch, hostname, memory
   - `screenshot()` (optional — via `screenshot-desktop` npm package) returning an `image` MCP content block
3. Build it (`tsc`) as part of `turbo.json`'s `build` pipeline (add the package, it inherits the existing `build` task config automatically since `turbo.json` applies tasks workspace-wide).
4. Register as a **built-in preset** (not user-typed command/args) in the preset gallery (D5): command = `node`, args = `[path.join(app.getAppPath(), 'packages/mcp-os/dist/index.js')]` (adjust for packaged vs dev paths — check how `apps/desktop/forge.config.ts` handles extra resources, likely need to add `packages/mcp-os/dist` to `extraResource` so it ships in the packaged app).

### D4. In-house `nexus-shell` MCP server (wraps existing terminal infra)

**Files:** 🆕 `packages/mcp-shell/`

1. Similar scaffold to D3, but instead of reimplementing process spawning, have this server's single `run_command` tool make an internal call back into the already-running `TerminalService` via a small local IPC (simplest: this server is spawned *by* `main.ts` with a reference passed via an internal Unix socket / named pipe it connects to on startup, exposing a `run_command` MCP tool that proxies to `terminal-service.ts`'s `runCommand`). This keeps one source of truth for terminal output streaming into `terminal-panel.tsx` rather than a parallel invisible shell.
   - *Simpler v1 alternative if the IPC bridge feels like too much for phase D:* implement `nexus-shell` as a fully standalone `child_process.exec` wrapper (no bridge to `TerminalService`), accepting the duplication, and revisit consolidation later. Note this explicitly as a known simplification if you take this path.

### D5. Preset gallery in settings

**Files:** ✏️ `apps/desktop/src/ui/screens/settings/mcp-section.tsx`, 🆕 `apps/desktop/src/ui/screens/settings/mcp-presets.ts`

1. Define a static `MCP_PRESETS: { id, name, description, command, args, envVarsNeeded?: string[] }[]` covering: Filesystem+ (`server-filesystem`), Git (`mcp-server-git`), OS Control (D3, in-house), Shell (D4, in-house), Browser (`@playwright/mcp`).
2. Render as cards above the custom-server list with a single "Enable" button that pre-fills an `MCPServerConfig` (prompting for any required args, e.g. filesystem roots) and calls `settings.update`.

### D6. Windows / Bosch proxy hardening

**Files:** ✏️ `apps/desktop/src/backend/services/mcp-client-service.ts`, 🆕 `apps/desktop/src/backend/services/network-settings-service.ts`, ✏️ `apps/desktop/src/ui/screens/settings/` (new "Network" section)

1. `network-settings-service.ts`: persist `{ httpProxy, httpsProxy, noProxy, extraCaCertPath }` in the existing settings JSON store (mirror `settings-service.ts`'s pattern exactly — same file, just new fields).
2. In `McpClientService.startServer`, build env as: `{ ...process.env, HTTP_PROXY, HTTPS_PROXY, NO_PROXY, NODE_EXTRA_CA_CERTS: extraCaCertPath, ...cfg.env }` (`cfg.env` wins on conflicts so per-server overrides still work).
3. Command resolution helper `resolveCommand(cmd: string): { command: string; args: string[] }`:
   - On `win32`: if `cmd` is `npx`/`node`/`python`/`npm` without an extension, try resolving via `where <cmd>` synchronously at server-start time; if that fails or returns nothing usable, fall back to `{ command: 'cmd.exe', args: ['/c', cmd, ...originalArgs] }` — never pass `shell: true` to avoid argument-injection.
4. Add a settings toggle "Offline server resolution (no npx)" — when on, `startServer` rejects (with a clear error surfaced to `lastError`) any config where `command === 'npx'`, and the preset gallery (D5) switches its "Enable" action to first run a one-time install step (`npm install -g` into a local `userData/mcp-servers/<pkg>` prefix via `npm install --prefix …`) then rewrite the config to point at the installed binary directly.
5. Force `windowsHide: true` and, in the shell-wrapping server (D4) or any spawned server that shells out, ensure UTF-8 (`chcp 65001` prefix on Windows command strings) given the CP1252 issues already hit with LiteLLM YAML.

**Phase D acceptance checklist**
- [ ] A per-workspace `.nexusdesk/mcp.json` server starts only while that workspace is mounted, and stops on disconnect
- [ ] Import from a Claude Desktop config file works
- [ ] `nexus-os` preset: agent can read clipboard and show a native notification in Build mode with approval
- [ ] On the Bosch Windows machine specifically: an `npx`-based server either resolves through the proxy correctly or is blocked by "Offline mode" with a clear message — no silent hangs
- [ ] Quitting the app with these servers running leaves no orphaned processes

---

## PHASE E — Review-Changes Drawer, Auto-Context Injection, Command Palette

### E1. Review-changes drawer

**Files:** 🆕 `apps/desktop/src/ui/screens/main-content/review-changes-drawer.tsx`, ✏️ `apps/desktop/src/ui/screens/main-content/main-content.tsx`

1. Data source: `AgentDeliverySummary.filesChanged` + `pendingDiffCount` (already on `AgentInstanceState.delivery`) plus the checkpoint stack (`CheckpointEntry.fileSnapshotsOfPath`) for computing before/after content via the existing `edit-diff-from-checkpoint.ts` / `compute-unified-diff.ts` utilities.
2. Build the drawer: a left list of changed file paths (with add/mod/delete icons from git-status-style coloring) and a right pane rendering `monaco-diff-editor.tsx` for the selected file.
3. Per-file actions: **Accept** (no-op — checkpoint already applied, just clears it from the pending list via `agent.clearDeliveryPendingDiffs` scoped to that one file — check whether that procedure needs a `filePath` param added, since currently it looks like it clears all; extend the Karton contract signature to `clearDeliveryPendingDiffs(agentId, filePath?: string)` if so) and **Revert** (restore the pre-checkpoint snapshot via `fileSystem.writeFile(path, snapshot)` then remove from pending list).
4. Trigger: a button/badge in `content-pane-chrome.tsx` showing `pendingDiffCount` that opens the drawer.

### E2. Auto-context injection

**Files:** ✏️ `apps/desktop/src/backend/services/agent-manager-service.ts`, 🆕 `packages/agent-core/src/context-injection.ts`

1. `buildAutoContext(workspacePath, userMessage): Promise<{ summary: string; sources: ContextSource[] }>`:
   - Pull `workspaceMemoryService.getMemory(workspacePath)` → top-N `frequent_files` → `riafService.getFileOutline(path)` for each (cap total tokens, e.g. ~1500).
   - Run `riafService.searchCodebase(workspacePath, userMessage, 3)` for query-relevant chunks.
   - Pull `rules.injectIntoPrompt(workspacePath)` (already implemented).
   - Return both the composed text block (prepended to the system/user message, following whatever pattern `chat_systemMessage_stable` already uses for `repoProfile`/`workspaceRules`) and a structured `sources` list for UI display.
2. Call this in `agent-manager-service.ts` right before invoking the agent loop for each new user turn (not on every internal tool-loop iteration — just once per user message), gated behind a settings flag `enableAutoContext` (default true) so it can be disabled for pure Chat-mode Q&A where it might not help.

**Files:** ✏️ `apps/desktop/src/ui/screens/sidebar/chat-message-renderer.tsx`

3. Render a small collapsed chip above the assistant's response: *"Context: 3 files, 2 rules"* — expandable to list the actual sources. Store `sources` on the message metadata (extend the `assistant` `ChatMessage` variant with an optional `contextSources?: ContextSource[]` field, additive so persistence/Phase B round-trips it fine).

### E3. Command palette

**Files:** 🆕 `apps/desktop/src/ui/components/command-palette.tsx`, ✏️ `apps/desktop/src/ui/app.tsx`

1. Add `cmdk` dependency. Global `Cmd/Ctrl+K` listener mounted once in `app.tsx`.
2. Command sources, computed from existing state/procedures — no new backend needed:
   - Files: flatten `state.fileTree` for the active workspace, fuzzy-match, open on select.
   - Agents: `state.agents` list, switch via `agent.select`.
   - Actions: "New File in <workspace>", "New Agent", "Toggle Mode", "Open Settings", "Toggle Theme" — each just calls the relevant existing Karton procedure.
   - Settings sections: jump directly to a settings tab.
3. Keep it a pure client-side component; the palette itself never calls the backend for search — it filters already-subscribed Karton state client-side, so implementation is UI-only.

**Phase E acceptance checklist**
- [ ] After a Build-mode run touches 3 files, the drawer lists all 3 with correct diffs, and Revert restores exact prior content
- [ ] Auto-context chip appears and its "sources" match what was actually injected (log-verify once)
- [ ] `Cmd/Ctrl+K` opens the palette from anywhere in the app, files/agents/actions all work

---

## PHASE F — MCP Phase 3: Trust Levels, Audit Log, Full Settings UI; Compaction; Keychain Secrets

### F1. Per-server trust levels

**Files:** ✏️ `apps/desktop/src/ui/screens/settings/mcp-section.tsx`, ✏️ `packages/agent-core/src/agent-loop.ts`

1. UI: replace the global `autoApproveMCP` checkbox usage for MCP specifically with a per-server 3-way selector (`Always ask` / `Auto-approve read-only` / `Auto-approve all`) writing to `MCPServerConfig.trustLevel` (added in A1).
2. `agent-loop.ts`: in the approval-gating logic from A5, check `trustLevel`: `auto_all` skips approval entirely; `auto_readonly` skips only if `McpToolDef.readOnlyHint === true`; `always_ask` (or missing hint under `auto_readonly`) always prompts. Keep the global `autoApproveMCP` flag as a legacy "approve everything" override for backward compatibility, OR'd with the per-server check.

### F2. Audit log

**Files:** 🆕 add `mcp_audit` table (same DB as Phase B, in `thread-store.ts` or a new `mcp-audit-store.ts`), ✏️ `apps/desktop/src/backend/services/mcp-client-service.ts`

1. Schema:
   ```sql
   CREATE TABLE IF NOT EXISTS mcp_audit (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     server_id TEXT NOT NULL,
     server_name TEXT NOT NULL,
     tool_name TEXT NOT NULL,
     args_hash TEXT NOT NULL,     -- sha256 of JSON.stringify(args) — avoid storing raw secrets in args
     args_preview TEXT,           -- truncated, redacted JSON for display
     agent_id TEXT,
     duration_ms INTEGER,
     outcome TEXT NOT NULL,       -- 'success' | 'error' | 'rejected'
     created_at INTEGER NOT NULL
   );
   ```
2. In `McpClientService.callTool`, wrap the call with timing and insert an audit row on completion (success or error) — and a separate row with `outcome: 'rejected'` from the `agent-loop.ts` approval-rejection path (add an `onMcpCallRejected` callback alongside the caller injection from A5).
3. Basic redaction: before storing `args_preview`, strip values for keys matching `/token|key|secret|password/i`.

### F3. Full settings UI polish

**Files:** ✏️ `apps/desktop/src/ui/screens/settings/mcp-section.tsx`

1. Expandable per-server card showing: discovered tool list (name + description, from `state.mcp[id].tools`), a **Test** button calling a new `mcp.testServer(cfg)` procedure (spin up transiently, `listTools()`, tear down, return `{ ok, toolCount, error }` without persisting), a **Logs** drawer (see F4), and an editable `env` key/value table (the type already supports `env: Record<string,string>`; the UI currently doesn't expose it — add rows with add/remove).
2. Add the Karton procedures this needs to `karton-contract.ts`: `mcp.testServer`, `mcp.getServerLogs`, `mcp.listTools` (per proposal §2 Phase 1.5) if not already added in Phase A6.

### F4. Server logs ring buffer

**Files:** ✏️ `apps/desktop/src/backend/services/mcp-client-service.ts`

1. On `startServer`, pipe the child process's stderr (accessible via the transport's underlying `ChildProcess`, or by constructing the transport with `stderr: 'pipe'` per SDK options) into a bounded ring buffer (last ~500 lines) per server. Expose via `getServerLogs(id)`.

### F5. Timeouts & cancellation

**Files:** ✏️ `apps/desktop/src/backend/services/mcp-client-service.ts`

1. Wrap `callTool` with a configurable timeout (default 60s, per-server override in `MCPServerConfig.timeoutMs?`), using `AbortSignal.timeout()` composed with the caller's cancellation signal (`AbortSignal.any([callerSignal, timeoutSignal])`).
2. Verify `cancelRun` (existing procedure) actually reaches this signal — trace the path from `agent.cancelRun` → `agent-loop.ts`'s cancellation token → the callback passed to `mcpToolCaller`.

### F6. Conversation compaction

**Files:** 🆕 `packages/agent-core/src/thread-compaction.ts`, ✏️ `apps/desktop/src/backend/services/agent-manager-service.ts`

1. Before each turn, estimate token usage of `thread.messages` (reuse whatever token-estimation exists near `context-window-trim.ts` / `usage-metering.ts`). If over ~60% of the active model's context window (`model-capabilities.ts` should have window sizes per model), run a summarization pass: take the oldest N messages (excluding the most recent ~10 and any checkpoints needed for rewind integrity), send to `light-agent.ts` with a summarization prompt, replace them with a single synthetic message `{ role: 'assistant', displayContent: '[Compacted N earlier messages]\n' + summary, reasoning: '', anthropicReasoning: null }` tagged with a `compacted: true` marker (extend the type additively) so the UI can render a divider.
2. Never compact across a `CheckpointEntry` that a currently-referenceable rewind target depends on — compute the safe boundary as "oldest message still needed to reconstruct any checkpoint the user could plausibly rewind to" (simplification: just don't compact past the earliest checkpoint still present in the thread).

### F7. Keychain secrets

**Files:** ✏️ `apps/desktop/src/backend/services/settings-service.ts`

1. Use Electron's `safeStorage` API: on save, if `safeStorage.isEncryptionAvailable()`, encrypt each provider API key (`settingsOfProvider.*.apiKey`) before writing to the JSON file (store as base64 of the encrypted buffer, tagged so plaintext legacy values are still readable once and migrated on next save).
2. On load, decrypt transparently. This is a narrowly-scoped change to the read/write functions already in `settings-service.ts` (lines near 146 and 174 per the earlier read) — wrap the specific `apiKey` fields, not the whole file, so non-sensitive settings stay human-editable/debuggable.

**Phase F acceptance checklist**
- [ ] Setting a server to "Auto-approve read-only" skips approval only for tools with `readOnlyHint: true`
- [ ] Every MCP call appears in `mcp_audit` with correct outcome and redacted args
- [ ] Settings UI shows live tool lists, Test button works, Logs drawer shows real stderr
- [ ] A stuck MCP call is cancellable and times out cleanly
- [ ] A long conversation (~40+ turns) triggers compaction with a visible divider, and rewind to a pre-compaction checkpoint still works
- [ ] API keys are not stored in plaintext in the settings JSON on disk (verify by inspecting the file)

---

## Cross-phase notes

- **Testing strategy per phase:** each phase should get at least one new file under the existing `__tests__/` conventions (`agent-core`, `waif`, and `desktop` backend services all already have Vitest configs — `vitest.config.ts` per package). Prioritize unit tests for the pure-function boundaries called out above (`mapMcpResultToRawToolCall`, `resolveCommand`, `buildAutoContext`, `thread-compaction`'s boundary calculation) since the Electron-integration parts are harder to automate and worth covering with the manual acceptance checklists instead.
- **Feature flags:** every new backend behavior (auto-context, compaction, offline MCP resolution) should land behind a settings boolean defaulting to a safe value, consistent with the existing pattern (`enableAgentPlan`, `enablePromptCache`, etc. in `NexusAppSettingsState`) — this lets you ship phases incrementally without a big-bang cutover, and gives you an instant rollback switch if something misbehaves on the Bosch environment specifically.
- **Migration safety:** Phase B's SQLite schema and Phase F's `mcp_audit` table should both use `CREATE TABLE IF NOT EXISTS`, matching the existing `workspace-memory-service.ts` pattern, so upgrades never require a manual migration step.
- **Packaging:** Phase D's new `packages/mcp-os` / `packages/mcp-shell` need their `dist/` output added to `forge.config.ts`'s `extraResource` (or bundled via the existing Vite/esbuild pipeline into `apps/desktop`) — verify a packaged build (`pnpm --filter nexusdesk run make`) actually finds and spawns them, not just `pnpm dev:full`, since dev and packaged path resolution differ.
