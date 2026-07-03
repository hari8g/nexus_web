# NexusDesk — Dual-Mode Chat, MCP-to-OS Bridge & Modern Feature Proposal

*Grounded in a full read of `hari8g/nexus_web` @ HEAD (551 files, 7 packages + apps/desktop). Every gap and hook cited below refers to real files in the repo.*

---

## 0. What the codebase already gives you (audit summary)

Before proposing anything, here is the honest state of the repo, because roughly half of what you're asking for is *already scaffolded but not surfaced*, and the proposal should exploit that rather than rebuild it.

| Capability | Status | Evidence |
|---|---|---|
| Chat modes (`agent` / `gather` / `normal`) | **Typed + prompt-gated, no UI toggle** | `settings-types.ts:719`, `prompts.ts:461-471` gates tools per mode; `agent.setMode` procedure exists in `karton-contract.ts` but no mode switcher component renders in `chat-input.tsx` |
| User file/folder creation | **Backend done, UI is root-only** | `fileSystem.createEntry / renameEntry / deleteEntry` procedures fully implemented in `file-system-service.ts`; `file-tree-panel.tsx` only calls `createEntry` at workspace root (lines 57, 64) — no context menu, no nested create, no inline rename |
| Agent file creation | **Done** | `create_file_or_folder`, `edit_file`, `rewrite_file`, `delete_file_or_folder` tools in `tools-service.ts` with checkpoint snapshots and approval gating (`approvalTypeOfBuiltinToolName`) |
| MCP | **Types + settings UI + approval flow exist; runtime is a stub** | `MCPServerConfig` in contract, `mcp-section.tsx` settings editor, `autoApproveMCP` flag, `RawMCPToolCall` response types, `mcpTools` parameter threaded through `prompts.ts:availableTools` — but `agent-loop.ts:675` hard-returns `"MCP tools are not supported in this environment"` and there is **no `@modelcontextprotocol/sdk` dependency anywhere** |
| Rich chat input | **Strong** | TipTap editor, `@` file mentions, `/plan` + `/preview` slash commands, staging selections (File / CodeSelection / Folder / Attachment), drag-drop attachments |
| Thread persistence | **Missing** | Threads live only in Karton in-memory state; only settings persist (`settings-service.ts` writes JSON). Restart = all conversations lost |
| Workspace memory | **Done** | `waif/workspace-memory-service.ts` — SQLite `workspace_memories` + `query_events` at `userData/nexusdesk-waif.db` |
| RIAF indexing / codebase search | **Done** | `riaf-service.ts`, `code-chunker.ts`, `search_codebase` / `search_symbols` tools |
| Checkpoints & rewind | **Done** | `CheckpointEntry` in chat types, `rewindToCheckpoint` procedure, `edit-diff-from-checkpoint.ts` |
| Terminal, Monaco, diff view, preview, onboarding, meeting agent, rules engine | **Done** | node-pty terminals, `monaco-diff-editor.tsx`, `preview-panel.tsx`, `.nexusrules` watcher |

The three biggest structural gaps: **(1) MCP runtime, (2) thread persistence, (3) mode/file-CRUD surfacing in the UI.** The proposal is organized around exactly these.

---

## 1. Dual-Mode Intelligent Chat + In-Chat File/Folder Creation

### 1.1 The dual-mode model

You already have a *tri*-state (`agent | gather | normal`) baked into `prompts.ts` tool gating. Collapse this into a user-facing **dual mode** with `gather` as an internal sub-behavior:

- **Chat mode** (maps to `gather`) — read-only intelligence. Agent gets all non-mutating tools (`read_file`, `search_codebase`, `search_symbols`, `get_dir_tree`, `search_web`, …) because `prompts.ts:464` already filters out anything in `approvalTypeOfBuiltinToolName`. Zero approval prompts ever. This is the "ask about my repo" mode.
- **Build mode** (maps to `agent`) — full write access: file edits, terminal, and (once implemented) MCP tools, with the existing approval flow (`edits` / `terminal` / `MCP tools`).

`normal` (no tools, pure LLM) becomes a hidden fallback when no workspace is mounted.

**Implementation (small — the plumbing exists):**

1. **Mode pill in the chat input footer** (`chat-input.tsx`). A segmented control `[ Chat | Build ]` next to the existing model selector, calling the already-implemented `agent.setMode(agentId, mode)` procedure. Persist last-used mode per agent (it's already on `AgentInstanceState.chatMode`).
2. **Keyboard toggle** — `Cmd/Ctrl+.` flips mode; show the active mode as a colored accent on the input border (blue = Chat, amber = Build) so the user always knows whether the agent can mutate.
3. **Mid-conversation mode escalation.** When the user is in Chat mode and asks for something mutating ("create a config file"), the agent loop should detect that the response would need a write tool and emit a one-click *"Switch to Build mode and continue"* chip instead of failing. Hook: in `agent-loop.ts`, when the LLM emits a tool call for a tool not in the current mode's `availableTools`, don't error — surface a `mode_escalation_request` message type the UI renders as the chip. This is the single highest-leverage UX improvement for a dual-mode design.
4. **Per-mode system prompts.** `chat_systemMessage_stable` already takes `chatMode`; add a short mode-specific preamble: Chat mode is instructed to answer with citations into the codebase (file:line), Build mode is instructed to plan-then-act (you already have `enableAgentPlan` and `PlanMessage`).

### 1.2 User-driven file/folder creation (three surfaces)

The backend procedures are complete; you need three UI surfaces:

**Surface A — File tree context menu (the table-stakes one).**
`file-tree-node.tsx` currently renders nodes with no interaction beyond open. Add:

- Right-click context menu (Radix `ContextMenu` or a small custom popover): *New File, New Folder, Rename, Duplicate, Delete, Reveal in Explorer/Finder, Copy Path, Copy Relative Path*.
- **Inline creation**: "New File" inserts a phantom editable node at the target directory (like VS Code) — an `<input>` in the tree that on Enter calls `fileSystem.createEntry(path.join(dir, name), isDirectory)` then `workspace.refreshTree(mountKey)`. On typing `components/Button.tsx` with slashes, create intermediate folders (extend `createEntry` in `file-system-service.ts` with `{ recursive: true }` on `mkdir` — it's a 2-line change since it uses `fs/promises`).
- **Inline rename** (F2 / double-click-slow) → `fileSystem.renameEntry`.
- **Drag-drop move** within the tree → `renameEntry(oldPath, newPath)`.
- Git-status decoration already exists on `FileTreeNode.gitStatus` — color new files green (`untracked`) after creation by re-running `getGitStatus`.

**Surface B — Chat-native creation (this is what makes it feel "modern").**

- New slash commands in `chat-slash-commands.ts` (the registry is trivially extensible — it's a typed array):
  - `/new <path>` — creates the file immediately via the karton procedure (no LLM round-trip), opens it in Monaco, and drops a `File` staging selection into the chat so the next message has it in context.
  - `/scaffold <description>` — LLM-powered: sends a Build-mode message with a system nudge to use `create_file_or_folder` + `rewrite_file` to scaffold a structure ("a Vitest test folder for packages/waif"). The plan view (`plan-view.tsx`) renders what will be created before approval.
- **`@`-mention of non-existent paths.** The mention picker (`chat-input.tsx:108` regex) currently only matches existing workspace entries. When the query matches nothing, show a *"Create `src/hooks/use-thing.ts`"* row at the bottom of the picker. Selecting it creates the file and inserts the mention. This turns file creation into a zero-friction inline gesture.
- **Agent-created files as interactive cards.** `tool-message-card.tsx` already renders tool results; for `create_file_or_folder` success, render a card with the path + *Open* / *Reveal in tree* buttons, and animate the file tree to flash the new node (you already push `fileSystem.onFileChanged` client events — subscribe in the tree and pulse).

**Surface C — Command palette.** `Cmd/Ctrl+K` global palette (see §3) with "New File in <active workspace>…" as a first-class action.

**Safety rails** (all cheap given existing code): route every UI mutation through `resolveWorkspacePath`-style containment (`tools-service.ts:104`) so the tree can never create/delete outside mounted roots; deletes go to OS trash (`shell.trashItem` in Electron main) rather than `rm`; and every user mutation writes a `user_edit` checkpoint (the `CheckpointEntry` type already supports `type: 'user_edit'`) so agent rewind never clobbers user work.

### 1.3 Making the chat itself "really intelligent"

Concrete upgrades ranked by impact-per-effort, all building on existing modules:

1. **Persistent threads (prerequisite for everything).** Add a `chat_threads` + `chat_messages` table pair to the existing `nexusdesk-waif.db` (better-sqlite3 is already a dependency and `WorkspaceMemoryService` shows the pattern). Serialize `ChatThread` on every `onFinalMessage`; hydrate `state.agents` on boot in `agent-manager-service.ts`. Without this, "intelligent" chat resets every launch.
2. **Automatic context injection from memory + RIAF.** You already record `query_events` with `files_accessed`. Before each agent run, silently prepend: (a) top-N `frequent_files` outlines from `get_file_outline`, (b) top-3 `search_codebase` chunks for the user's message, (c) injected rules (`rules.injectIntoPrompt` exists). Show an expandable *"Context: 3 files, 2 rules, workspace memory"* chip above the response so it's transparent, not magic.
3. **Conversation compaction.** `context-window-trim.ts` and `tool-result-compaction.ts` exist for wire trimming; add *semantic* compaction — when a thread crosses ~60% of the model's window, run a `light-agent.ts` summarization pass that replaces old turns with a summary message, keeping checkpoints intact. Surface as a subtle "compacted 24 earlier messages" divider.
4. **Inline follow-up suggestions.** After each assistant turn, a cheap-model call (reuse `light-agent.ts`) generates 2–3 suggested next prompts rendered as tappable chips ("Add tests for this", "Explain the diff"). Suppress in Build mode mid-run.
5. **Multi-file diff review panel.** `AgentDeliverySummary.pendingDiffCount` / `filesChanged` and `compute-unified-diff.ts` already exist. Add a *Review Changes* drawer: list of changed files → `monaco-diff-editor.tsx` per file → per-file Accept / Revert (revert = restore from the checkpoint snapshot). This is the Cursor/Windsurf-grade review loop and you're ~80% of the way there.
6. **Message-level affordances**: retry-with-different-model on any assistant message (thread + `setModel` already exist), copy-as-markdown, fork-thread-from-here (duplicate messages up to index into a new agent), and the already-implemented `editUserMessage` exposed as a hover pencil.
7. **Reasoning display.** `anthropicReasoning` is already stored on assistant messages — render as a collapsible "thinking" section in `chat-message-renderer.tsx` with streaming shimmer.

---

## 2. MCP → OS: Detailed Implementation Plan

### 2.0 Interpretation

"Use MCP to configure to OS" = give NexusDesk a real MCP **client runtime** in the Electron main process, then use MCP servers as the sanctioned bridge between agents and the **operating system** (filesystem beyond the workspace, shell, apps, clipboard, notifications, git, browser), with per-OS configuration (your Bosch Windows environment being the primary target). The design principle: *the agent's OS reach is exactly the set of MCP servers the user enables* — capability-by-configuration, not hardcoded tools.

### Phase 1 — MCP client runtime (the missing core, ~1 week)

**1. Dependency & service.** Add `@modelcontextprotocol/sdk` to `apps/desktop`. New `apps/desktop/src/backend/services/mcp-client-service.ts`:

```ts
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

type McpServerRuntime = {
  config: MCPServerConfig;
  client: Client | null;
  status: 'stopped' | 'starting' | 'running' | 'error';
  tools: McpToolDef[];        // discovered via client.listTools()
  lastError?: string;
  restartCount: number;
};

export class McpClientService {
  private runtimes = new Map<string, McpServerRuntime>();

  async startServer(cfg: MCPServerConfig) {
    const transport = new StdioClientTransport({
      command: resolveCommand(cfg.command),     // see Windows notes below
      args: cfg.args,
      env: { ...processProxyEnv(), ...cfg.env },
    });
    const client = new Client({ name: 'nexusdesk', version: app.getVersion() });
    await client.connect(transport);
    const { tools } = await client.listTools();
    // namespace: `${slug(cfg.name)}__${tool.name}` to avoid collisions
  }

  async callTool(serverId: string, toolName: string, args: unknown,
                 signal: AbortSignal): Promise<RawMCPToolCall> { /* … */ }
}
```

**2. Schema translation.** Convert each discovered MCP tool's JSON Schema into the `InternalToolInfo` shape (`prompts.ts:200`) — name, description, params with type strings. Namespaced name `github__create_issue` keeps `ToolName = BuiltinToolName | string` valid with zero type changes.

**3. Wire into the agent loop.** Two exact touch points:

- `agent-manager-service.ts`: when constructing the agent run, pass `mcpClientService.getEnabledTools()` as the `mcpTools` argument that `prompts.ts:availableTools` already accepts (currently receives `undefined`). Note `prompts.ts:469` already restricts MCP tools to `agent` (Build) mode — exactly the right default.
- `agent-loop.ts:~654-680`: replace the `"MCP tools are not supported"` stub with: resolve `serverName` from the namespaced tool name → approval gate (the `'MCP tools'` approval type, `autoApproveMCP` flag, and `approval-request.tsx` UI all already exist and will light up untouched) → `mcpClientService.callTool(...)` → map the SDK result content blocks into `RawMCPToolCall` (`text` / `image` / `error` variants already typed in `tools-types.ts`).

**4. Lifecycle.** Start enabled servers on app ready (after Karton), lazy-restart on first tool call if crashed (max 3 restarts with backoff → status `error`), kill all on `before-quit`. Pipe each server's stderr to a ring buffer exposed in the UI (Phase 3).

**5. Karton surface.** Extend the contract:

```ts
mcp: {
  listServers: () => Promise<McpServerStatus[]>;
  startServer / stopServer / restartServer: (id: string) => Promise<void>;
  getServerLogs: (id: string) => Promise<string>;
  listTools: (id?: string) => Promise<McpToolDef[]>;
  testServer: (cfg: MCPServerConfig) => Promise<{ ok: boolean; toolCount?: number; error?: string }>;
}
```

plus `state.mcp: Record<string, McpServerRuntimeState>` so the settings page and a status-bar indicator render live health.

### Phase 2 — OS configuration profile (~1 week)

**Config file layout** (mirrors Claude Desktop / Cursor so users can copy configs):

- **Global:** `~/.nexusdesk/mcp.json` (or `%USERPROFILE%\.nexusdesk\mcp.json`)
- **Per-workspace:** `<workspace>/.nexusdesk/mcp.json` — merged over global, watched by the same chokidar pattern as the `.nexusrules` watcher in `rules-engine-service.ts`. Per-workspace servers only run while that workspace is mounted.
- **Import button** in `mcp-section.tsx`: parse `claude_desktop_config.json` / `.cursor/mcp.json` format (`{ mcpServers: { name: { command, args, env } } }`) into `MCPServerConfig[]`.

**The OS bridge server set** (curated presets, one-click enable in settings):

| Preset | Server | OS capability granted | Notes |
|---|---|---|---|
| Filesystem+ | `@modelcontextprotocol/server-filesystem <roots…>` | Read/write *outside* the workspace, e.g. `~/Documents`, `~/Downloads` | Roots are explicit args → capability is visible in config. Keep workspace edits on builtin tools (checkpointed); MCP fs is for everything else |
| Shell | `mcp-server-commands` or a thin in-house `nexus-shell` server | Arbitrary commands outside `run_command`'s workspace cwd | Prefer in-house: you already have node-pty + `terminal-service.ts`; wrap it as an MCP server in `packages/` so output streams into the existing terminal panel |
| Git | `mcp-server-git` | status/log/branch/commit on any repo | Complements the read-only `getGitStatus` |
| OS control | in-house `nexus-os` server (new `packages/mcp-os/`) | Clipboard read/write, native notifications, open app/URL/file, screenshot, system info, power state | Implement on Electron APIs (`clipboard`, `Notification`, `shell.openPath/openExternal`, `desktopCapturer`) — a ~300-line stdio server, cross-platform for free |
| Browser | `@playwright/mcp` | Drive a real browser: navigate, click, screenshot, scrape | Pairs with your preview panel for agent-driven UI verification |
| Windows-specific | in-house `nexus-win` (optional) | Registry read (config discovery), installed apps list, Task Scheduler, PowerShell with `-ExecutionPolicy Bypass` scoping | Only registered when `process.platform === 'win32'` |

The in-house servers live in the monorepo (`packages/mcp-os`, `packages/mcp-shell`) and are spawned via `node dist/index.js` — no npx, no network dependency, which matters on the Bosch network.

**Windows / Bosch-enterprise hardening** (from hard-won proxy experience — bake these in as defaults):

1. **Command resolution:** on win32, `npx`/`node`/`python` must resolve to `.cmd` shims. `resolveCommand()` should try `where <cmd>` and fall back to spawning via `cmd.exe /c <command>` — never rely on `shell: true` (arg-injection risk).
2. **Proxy inheritance:** `processProxyEnv()` injects `HTTP_PROXY`/`HTTPS_PROXY`/`NO_PROXY` from app settings (e.g. `http://127.0.0.1:3128` for px.exe) into every server's env, plus `NODE_EXTRA_CA_CERTS` pointing at the Bosch CA bundle for SSL-inspected TLS. Make these first-class fields in a new "Network" settings card, applied to all MCP spawns and to `search_web`.
3. **No-npx mode:** a settings toggle "Offline server resolution" that refuses `npx -y` commands (they hit the registry on every cold start) and requires local paths — with a helper that pre-installs official servers into `userData/mcp-servers/` once, through the proxy.
4. **Long-path & encoding:** spawn with `windowsHide: true`; force `LANG=en_US.UTF-8` / chcp 65001 handling in the shell server (you've already been bitten by CP1252 in LiteLLM YAML).

### Phase 3 — Trust, approvals & observability (~3–4 days)

- **Per-server trust levels** replacing the single global `autoApproveMCP` boolean: `always_ask | auto_readonly | auto_all` stored on `MCPServerConfig`. Classify tools read-only vs mutating from MCP `annotations.readOnlyHint` (fall back to always-ask when absent).
- **Rich approval card:** extend `approval-request.tsx` to show server name, tool name, and pretty-printed args JSON (currently only a description string), with "Allow once / Always allow this tool / Always allow this server".
- **Audit log:** append every MCP call (server, tool, args hash, duration, outcome) to a `mcp_audit` table in the waif DB. In an enterprise (Bosch) deployment this is the difference between shippable and not.
- **Settings UI upgrade** to `mcp-section.tsx`: status dot (green/amber/red), discovered-tools count with expandable list, *Test* button (`mcp.testServer`), *Logs* drawer (stderr ring buffer), env-var editor (currently the UI edits command/args but not `env` despite the type supporting it), and the preset gallery from Phase 2.
- **Timeouts & cancellation:** per-call timeout (default 60s, configurable), and wire the agent's cancel (`cancelRun`) to abort in-flight MCP calls via `AbortSignal` — the SDK supports request cancellation.

**Sequencing:** Phase 1 → 2 → 3 is ~2.5–3 weeks of focused work, and Phase 1 alone makes the existing settings UI and approval flow fully functional.

---

## 3. Modern feature checklist for a 2026-grade agentic desktop app

Grouped by theme; ✅ = already in the repo, 🔶 = partial, ⬜ = missing. Priorities marked **P1/P2/P3**.

**Conversation & agent UX**
- ✅ Streaming markdown, plan view, checkpoints/rewind, tool cards, approval flow, multi-agent rail, per-agent model selection
- 🔶 **P1** Dual-mode toggle + mode escalation (§1.1)
- ⬜ **P1** Thread persistence + searchable history (SQLite; reuse waif DB) — with a "Continue where we left off" resume card on launch
- ⬜ **P1** Review-changes drawer with per-file accept/revert (§1.3.5)
- ⬜ **P2** Follow-up suggestion chips; thread forking; retry-with-model
- ⬜ **P2** Background agents: let a Build run continue while the user switches agents (the rail + `AgentStreamState` already support it; add OS notification via `nexus-os` MCP server on completion — nice dogfooding loop)
- ⬜ **P3** Sub-agents: a `spawn_agent` builtin tool that runs a scoped `light-agent` task (research/verify) and returns a summary — your multi-agent orchestration ambition, incremental version

**Context & intelligence**
- ✅ RIAF indexing, symbol search, workspace memory, rules engine, attachments (PDF/DOCX/PPTX)
- ⬜ **P1** Auto-context injection with transparency chip (§1.3.2)
- ⬜ **P2** Embedding-based semantic search upgrade to RIAF (local model via `transformers.js`/ONNX, or provider embeddings through the LLM gateway; store vectors in SQLite w/ `sqlite-vec`) — your current `search_codebase` is lexical chunk scoring
- ⬜ **P2** Conversation compaction (§1.3.3)
- ⬜ **P3** Cross-workspace memory synthesis ("you solved this proxy issue in trove_v1")

**Editor & files**
- ✅ Monaco + diff editor, tabs, git-status decorations
- ⬜ **P1** File-tree context menu / inline create / rename / drag-move (§1.2A)
- ⬜ **P2** Inline "quick edit" (`Cmd+K` in Monaco → prompt → diff overlay) — `quickEditModelSelection` setting already exists, unused
- ⬜ **P3** Ghost-text autocomplete via `autocompleteModelSelection` (also already typed, unused)

**Platform & OS**
- 🔶 MCP (types only) → **P1** Phases 1–3 above
- ⬜ **P1** Global command palette (`Cmd/Ctrl+K`): files, agents, actions, settings — cheap with `cmdk`, huge perceived quality
- ⬜ **P2** Deep links (`nexusdesk://open?workspace=…`), tray icon with running-agent status, auto-update (Electron Forge publishers — Squirrel is already your Windows maker)
- ⬜ **P2** Network settings card (proxy + CA bundle) applied app-wide (§2 Phase 2.2)
- ⬜ **P3** Voice input (whisper.cpp local or provider STT) — you already built TTS/Whisper pipelines for the reels project; screenshot-to-context paste (TipTap image paste → attachment-processor OCR path)

**Enterprise & trust**
- ✅ Approval gates, per-provider keys, LiteLLM/Bedrock/Azure providers
- ⬜ **P1** MCP audit log (§2 Phase 3)
- ⬜ **P2** Secrets in OS keychain (`safeStorage` in Electron) instead of plaintext settings JSON — currently API keys sit in the settings file
- ⬜ **P3** Usage metering dashboard per agent/model (`usage-metering.ts` already collects; add a settings panel chart)

### Suggested 6-week sequencing

1. **Wk 1–2:** MCP Phase 1 + thread persistence (the two foundations everything else assumes)
2. **Wk 3:** Dual-mode UI + escalation, file-tree CRUD, `@`-create, `/new`
3. **Wk 4:** MCP Phase 2 (OS bridge presets, `packages/mcp-os`, Windows/proxy hardening)
4. **Wk 5:** Review-changes drawer, auto-context injection, command palette
5. **Wk 6:** MCP Phase 3 (trust levels, audit, logs UI), compaction, keychain secrets

Each week ships something independently usable, and nothing above requires touching Karton, the agent FSM, or the LLM gateway — the architecture you have absorbs all of it at the edges.
