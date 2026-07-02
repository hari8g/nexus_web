# NexusDesk — Enterprise AI Desktop Assistant
## Complete Cursor-Ready Implementation Plan

**Version:** 1.0 | **Target:** macOS + Windows | **Stack:** Electron + React 19 + Karton IPC + Tailwind 4 + SQLite  
**Source references:** `trove_v1` (agent/LLM architecture) · `trove-web` (Electron shell + UI patterns)

> **How to use with Cursor:** Work through each Phase sequentially. Every step includes exact file paths, the code to write, and explicit cross-references to `trove_v1` and `trove-web` source files you've already cloned. **Never skip phases** — later phases import from earlier ones. Run each `# CURSOR COMMAND:` block in the Cursor terminal before proceeding.

---

## Project Overview

NexusDesk is a cross-platform Electron desktop assistant that gives enterprise workers a persistent, AI-powered workspace companion. It understands your files at the meta level, remembers your working patterns across sessions, orchestrates targeted agents per workspace, processes rich attachments (PDF/DOCX/PPTX/images), and converts meeting transcripts into structured action items — all without a cloud subscription or data leaving your machine (unless you choose a cloud LLM).

### Feature Map

| # | Feature | Key Subsystems |
|---|---------|---------------|
| 1 | Smart Workspace + Persistent Memory | WAIF indexer · SQLite · Chokidar watcher |
| 2 | Chat Window with OpenAI/Anthropic | LLM Gateway · TipTap editor · Drag-drop |
| 3 | Multi-workspace + Agent Orchestration | AgentManager · Context Agents · Persistent persona |
| 4 | Cross-platform (Mac + Windows) | Electron Forge · Squirrel · NSIS |
| 5 | Workspace Rules Engine | `.nexusrules` per workspace · Rules injector |
| 6 | Rich Attachments | Mammoth (DOCX) · PDF.js · Sharp (images) |
| 7 | Meeting Minutes Agent | Transcript parser · Summary agent · Action extractor |

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         NexusDesk Electron App                              │
├─────────────────────────────────┬───────────────────────────────────────────┤
│   Renderer (React 19 + Vite)    │          Main Process (Node.js)           │
│                                 │                                           │
│  ┌─────────────────────────┐   │  ┌──────────────────────────────────────┐ │
│  │  nexusdesk-ui/          │   │  │  nexusdesk-backend/                  │ │
│  │  · AppShell             │◄──┼──┤  · LLMGatewayService (HTTP/stream)   │ │
│  │  · ChatPanel            │   │  │  · AgentManagerService               │ │
│  │  · WorkspacePanel       │   │  │  · WorkspaceMemoryService (SQLite)   │ │
│  │  · FileTreePanel        │   │  │  · WAIFService (indexer)             │ │
│  │  · RulesEditor          │   │  │  · AttachmentProcessorService        │ │
│  │  · MeetingMinutesPanel  │   │  │  · MeetingMinutesAgentService        │ │
│  └──────────┬──────────────┘   │  │  · RulesEngineService                │ │
│             │ Karton IPC        │  │  · FileSystemService (chokidar)      │ │
│             │ (MessagePort)     │  └──────────────────────────────────────┘ │
│  ┌──────────▼──────────────┐   │                                           │
│  │  @nexus/karton          │◄──┼── MessagePort preload bridge              │
│  │  useKartonState()       │   │                                           │
│  │  useKartonProcedure()   │   │                                           │
│  └─────────────────────────┘   │                                           │
└─────────────────────────────────┴───────────────────────────────────────────┘

Golden rule (from trove_v1/ARCHITECTURE.md):
  Main process → HTTP, SQLite, fs, subprocess
  Renderer → React UI, DOM only
  IPC boundary → Karton MessagePort (copied from trove-web/packages/karton)
```

---

## Monorepo Structure

```
nexusdesk/
├── apps/
│   └── desktop/                   ← Electron shell (based on trove-web/apps/desktop)
│       ├── src/
│       │   ├── backend/           ← Main process services
│       │   ├── preload/           ← Electron preload bridge
│       │   ├── shared/            ← electron-api.d.ts
│       │   └── ui/                ← React 19 renderer
│       ├── forge.config.ts
│       ├── vite.ui.config.ts
│       └── package.json
├── packages/
│   ├── shared-types/              ← All shared TypeScript types + Karton contract
│   ├── karton/                    ← IPC MessagePort framework (copy from trove-web)
│   ├── llm-gateway/               ← OpenAI + Anthropic streaming (from trove-web)
│   ├── agent-core/                ← Agent loop + tool execution (from trove-web)
│   ├── waif/                      ← Workspace AI Index Framework (NEW — like trove-web/riaf)
│   ├── attachment-processor/      ← DOCX/PDF/PPTX/image parser (NEW)
│   └── meeting-agent/             ← Meeting minutes extraction agent (NEW)
├── pnpm-workspace.yaml
├── turbo.json
├── biome.jsonc
└── package.json
```

---

## Phase 1: Monorepo Bootstrap

### 1.1 — Create the workspace root

```bash
# CURSOR COMMAND:
mkdir nexusdesk && cd nexusdesk
pnpm init
```

**Create `pnpm-workspace.yaml`:**
```yaml
packages:
  - 'apps/*'
  - 'packages/*'
```

**Create root `package.json`:**
```json
{
  "name": "nexusdesk-monorepo",
  "private": true,
  "scripts": {
    "dev": "turbo dev",
    "build": "turbo build",
    "typecheck": "turbo typecheck",
    "test": "turbo test",
    "clean": "turbo clean"
  },
  "devDependencies": {
    "turbo": "^2.5.0",
    "typescript": "^5.9.0",
    "@biomejs/biome": "^1.9.0"
  },
  "engines": { "node": ">=20", "pnpm": ">=10" }
}
```

**Create `turbo.json`:**
```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**"] },
    "dev": { "cache": false, "persistent": true },
    "typecheck": { "dependsOn": ["^build"] },
    "test": { "dependsOn": ["^build"] },
    "clean": { "cache": false }
  }
}
```

**Create `biome.jsonc`** (copy verbatim from `trove-web/biome.jsonc` — it has the right TS settings).

### 1.2 — Bootstrap the desktop app package

```bash
# CURSOR COMMAND:
mkdir -p apps/desktop/src/{backend/services,preload,shared,ui/{components/ui,hooks,lib,screens/{chat,workspace,settings,meeting,file-tree,sidebar,title-bar}}}
cd apps/desktop
```

**Create `apps/desktop/package.json`:**
```json
{
  "name": "nexusdesk",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "productName": "NexusDesk",
  "main": "dist/backend/index.js",
  "config": { "forge": "./forge.config.ts" },
  "scripts": {
    "dev": "concurrently -n main,renderer -c blue,green \"pnpm dev:main\" \"pnpm dev:renderer\"",
    "dev:main": "tsc -p tsconfig.backend.json --watch",
    "dev:renderer": "vite --config vite.ui.config.ts",
    "dev:app": "NODE_ENV=development electron dist/backend/index.js",
    "dev:full": "concurrently -k -n main,renderer,app -c blue,green,magenta \"pnpm dev:main\" \"pnpm dev:renderer\" \"node scripts/wait-and-launch.mjs\"",
    "rebuild-native": "electron-rebuild -f -w better-sqlite3,node-pty",
    "build": "pnpm build:main && pnpm build:renderer",
    "build:main": "tsc -p tsconfig.backend.json",
    "build:renderer": "NODE_OPTIONS=--max-old-space-size=8192 vite build --config vite.ui.config.ts",
    "build:deps": "pnpm --filter @nexus/shared-types --filter @nexus/karton --filter @nexus/llm-gateway --filter @nexus/agent-core --filter @nexus/waif --filter @nexus/attachment-processor --filter @nexus/meeting-agent build",
    "package": "electron-forge package",
    "make": "electron-forge make",
    "typecheck": "tsc -p tsconfig.backend.json --noEmit && tsc -p tsconfig.ui.json --noEmit",
    "clean": "rm -rf dist"
  },
  "dependencies": {
    "@nexus/agent-core": "workspace:*",
    "@nexus/attachment-processor": "workspace:*",
    "@nexus/karton": "workspace:*",
    "@nexus/llm-gateway": "workspace:*",
    "@nexus/meeting-agent": "workspace:*",
    "@nexus/shared-types": "workspace:*",
    "@nexus/waif": "workspace:*",
    "@tiptap/extension-mention": "^3.27.1",
    "@tiptap/extension-placeholder": "^3.27.1",
    "@tiptap/react": "^3.27.1",
    "@tiptap/starter-kit": "^3.27.1",
    "better-sqlite3": "^9.6.0",
    "chokidar": "^4.0.3",
    "class-variance-authority": "^0.7.1",
    "clsx": "^2.1.1",
    "electron-squirrel-startup": "^1.0.1",
    "electron-store": "^10.1.0",
    "framer-motion": "^11.0.0",
    "lucide-react": "^0.383.0",
    "mammoth": "^1.8.0",
    "node-pty": "^1.0.0",
    "pdfjs-dist": "^4.6.82",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "react-dropzone": "^14.3.5",
    "sharp": "^0.33.0",
    "tailwind-merge": "^2.5.4",
    "uuid": "^10.0.0"
  },
  "devDependencies": {
    "@electron-forge/cli": "^7.6.0",
    "@electron-forge/maker-dmg": "^7.6.0",
    "@electron-forge/maker-squirrel": "^7.6.0",
    "@electron-forge/maker-zip": "^7.6.0",
    "@electron-forge/plugin-auto-unpack-natives": "^7.6.0",
    "@electron-forge/shared-types": "^7.6.0",
    "@types/better-sqlite3": "^7.6.13",
    "@types/mammoth": "^1.8.0",
    "@types/node": "^22.0.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@types/uuid": "^10.0.0",
    "@vitejs/plugin-react": "^4.3.0",
    "autoprefixer": "^10.4.20",
    "concurrently": "^9.1.0",
    "electron": "^33.0.0",
    "electron-rebuild": "^3.2.9",
    "postcss": "^8.4.47",
    "tailwindcss": "^3.4.14",
    "typescript": "^5.9.0",
    "vite": "^6.0.0"
  }
}
```

### 1.3 — TypeScript configs

**Create `apps/desktop/tsconfig.backend.json`:**
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022"],
    "outDir": "dist/backend",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "paths": {
      "@nexus/*": ["../../packages/*/src/index.ts"]
    }
  },
  "include": ["src/backend/**/*", "src/preload/**/*", "src/shared/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

**Create `apps/desktop/tsconfig.ui.json`:**
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "jsx": "react-jsx",
    "outDir": "dist/ui",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "paths": {
      "@nexus/*": ["../../packages/*/src/index.ts"]
    }
  },
  "include": ["src/ui/**/*", "src/shared/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

**Create `apps/desktop/vite.ui.config.ts`:**
```typescript
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'src/ui',
  plugins: [react()],
  resolve: {
    alias: {
      '@nexus/shared-types': path.resolve('../../packages/shared-types/src/index.ts'),
      '@nexus/karton': path.resolve('../../packages/karton/src/index.ts'),
      '@nexus/agent-core': path.resolve('../../packages/agent-core/src/index.ts'),
      '@nexus/waif': path.resolve('../../packages/waif/src/index.ts'),
    },
  },
  build: {
    outDir: path.resolve('dist/ui'),
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve('src/ui/index.html'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
```

---

## Phase 2: Core Packages — Karton IPC + Shared Types

### 2.1 — Copy Karton from trove-web

The `@nexus/karton` package is a direct copy of `trove-web/packages/karton` with renamed imports.

```bash
# CURSOR COMMAND:
cp -r /path/to/trove-web/packages/karton packages/karton
# Then find-replace "@trove/karton" → "@nexus/karton" in all files
find packages/karton -type f -name "*.ts" | xargs sed -i 's/@trove\/karton/@nexus\/karton/g'
```

Update `packages/karton/package.json` → set `"name": "@nexus/karton"`.

### 2.2 — Shared Types package

**Create `packages/shared-types/package.json`:**
```json
{
  "name": "@nexus/shared-types",
  "version": "0.1.0",
  "type": "module",
  "exports": { ".": { "import": "./src/index.ts" } },
  "scripts": { "build": "tsc", "typecheck": "tsc --noEmit" },
  "devDependencies": {
    "@nexus/karton": "workspace:*",
    "typescript": "^5.9.0"
  }
}
```

**Create `packages/shared-types/src/index.ts`** — re-exports everything:
```typescript
export * from './karton-contract.js';
export * from './chat-types.js';
export * from './llm-types.js';
export * from './settings-types.js';
export * from './tools-types.js';
export * from './workspace-types.js';
export * from './meeting-types.js';
export * from './attachment-types.js';
export * from './agent-types.js';
```

**Create `packages/shared-types/src/karton-contract.ts`:**

> **Reference:** Port from `trove-web/packages/shared-types/src/karton-contract.ts`.
> Add these new sections on top of the existing `TroveWebState` shape:

```typescript
import type { AppType } from '@nexus/karton/shared';

// ─── Existing from trove-web ────────────────────────────────────────────────
// (Copy all types verbatim from trove-web/packages/shared-types/src/karton-contract.ts)
// Then add the following NexusDesk extensions:

// ─── NEW: Workspace Memory ──────────────────────────────────────────────────
export type WorkspaceMemory = {
  workspacePath: string;
  summary: string;            // AI-generated summary of this workspace
  queryStyles: string[];      // patterns extracted from user's past queries
  frequentFiles: string[];    // files opened/queried most often
  lastUpdated: number;
};

// ─── NEW: Context Agent ─────────────────────────────────────────────────────
export type ContextAgent = {
  id: string;
  workspacePath: string;
  name: string;
  role: 'read' | 'compose' | 'meeting' | 'custom';
  systemPrompt: string;       // persisted persona prompt
  memory: WorkspaceMemory;
  isActive: boolean;
};

// ─── NEW: Workspace Rules ────────────────────────────────────────────────────
export type WorkspaceRule = {
  id: string;
  workspacePath: string;
  title: string;
  content: string;            // free-text rule injected into every agent prompt
  scope: 'global' | 'workspace' | 'agent';
  enabled: boolean;
  createdAt: number;
};

// ─── NEW: Attachment ────────────────────────────────────────────────────────
export type AttachmentType = 'pdf' | 'docx' | 'pptx' | 'image' | 'text' | 'unknown';

export type ProcessedAttachment = {
  id: string;
  originalName: string;
  type: AttachmentType;
  extractedText: string;      // plain text extracted from the file
  thumbnailBase64?: string;   // for images/PDFs
  sizeBytes: number;
  processedAt: number;
};

// ─── NEW: Meeting Minutes ────────────────────────────────────────────────────
export type MeetingMinutesRequest = {
  id: string;
  transcriptText: string;
  templateType: 'enterprise' | 'standup' | 'decision-log' | 'custom';
  customTemplate?: string;
};

export type ActionItem = {
  owner: string;
  action: string;
  deadline?: string;
  priority: 'high' | 'medium' | 'low';
};

export type MeetingMinutesResult = {
  id: string;
  requestId: string;
  title: string;
  date: string;
  attendees: string[];
  executiveSummary: string;
  keyDecisions: string[];
  actionItems: ActionItem[];   // exactly 5–7 items
  nextSteps: string;
  generatedAt: number;
};

// ─── NEW: Extended App State ─────────────────────────────────────────────────
// Extend TroveWebState (copy it, then add):
export type NexusDeskState = TroveWebState & {
  contextAgents: Record<string, ContextAgent>;          // agentId → ContextAgent
  workspaceMemories: Record<string, WorkspaceMemory>;  // workspacePath → memory
  workspaceRules: WorkspaceRule[];
  meetingMinutes: MeetingMinutesResult[];
  attachments: Record<string, ProcessedAttachment>;    // attachmentId → processed
  ui: TroveWebState['ui'] & {
    activePanel: 'chat' | 'workspace' | 'meeting' | 'settings';
    rulesEditorOpen: boolean;
    meetingPanelOpen: boolean;
  };
};

// ─── NEW: Extended Server Procedures ─────────────────────────────────────────
export type NexusDeskServerProcedures = TroveWebServerProcedures & {
  contextAgent: {
    create: (workspacePath: string, role: ContextAgent['role']) => Promise<{ agentId: string }>;
    updateSystemPrompt: (agentId: string, systemPrompt: string) => Promise<void>;
    getMemory: (workspacePath: string) => Promise<WorkspaceMemory | null>;
    refreshMemory: (workspacePath: string) => Promise<void>;
  };
  rules: {
    list: (workspacePath?: string) => Promise<WorkspaceRule[]>;
    create: (rule: Omit<WorkspaceRule, 'id' | 'createdAt'>) => Promise<WorkspaceRule>;
    update: (id: string, partial: Partial<WorkspaceRule>) => Promise<void>;
    delete: (id: string) => Promise<void>;
    injectIntoPrompt: (workspacePath: string) => Promise<string>;  // returns assembled rules block
  };
  attachment: {
    process: (filePath: string) => Promise<ProcessedAttachment>;
    processBase64: (base64: string, fileName: string) => Promise<ProcessedAttachment>;
    delete: (attachmentId: string) => Promise<void>;
  };
  meeting: {
    generateMinutes: (request: MeetingMinutesRequest) => Promise<{ jobId: string }>;
    getResult: (jobId: string) => Promise<MeetingMinutesResult | null>;
    exportMarkdown: (resultId: string) => Promise<string>;
    exportDocx: (resultId: string) => Promise<string>;  // returns file path
  };
  workspace: TroveWebServerProcedures['workspace'] & {
    getMemory: (workspacePath: string) => Promise<WorkspaceMemory | null>;
    indexWorkspace: (workspacePath: string) => Promise<void>;
  };
};
```

**Create `packages/shared-types/src/settings-types.ts`:**

> **Reference:** Port from `trove-web/packages/shared-types/src/settings-types.ts` verbatim.  
> The `defaultProviderSettings` object already has `anthropic` and `openAI` as the first two entries — keep them. Add a `nexusDeskSettings` extension block at the bottom:

```typescript
export type NexusDeskSettings = {
  // Provider keys — keep the shape from trove-web
  settingsOfProvider: SettingsOfProvider;
  chatModelSelection: ModelSelection | null;

  // NexusDesk-specific
  enablePersistentMemory: boolean;         // store query patterns per workspace
  memoryRetentionDays: number;             // default 30
  enableContextAgents: boolean;
  defaultContextAgentRole: ContextAgent['role'];
  autoInjectRules: boolean;                // auto-inject workspace rules on every message
  meetingMinutesModel: ModelSelection | null;  // can use a faster model for meetings
  attachmentMaxMB: number;                 // default 50

  // From trove-web — keep all fields
  autoApproveEdits: boolean;
  autoApproveTerminal: boolean;
  autoApproveMCP: boolean;
  maxAgentIterations: number;
  troveRules: string;
  userMemory: string;
};
```

---

## Phase 3: LLM Gateway & Agent Core

### 3.1 — Copy LLM Gateway from trove-web

```bash
# CURSOR COMMAND:
cp -r /path/to/trove-web/packages/llm-gateway packages/llm-gateway
cp -r /path/to/trove-web/packages/agent-core packages/agent-core
# Rename all @trove/ → @nexus/
find packages/llm-gateway packages/agent-core -type f -name "*.ts" | \
  xargs sed -i 's/@trove\//@nexus\//g'
# Update package names
sed -i 's/"name": "@trove\/llm-gateway"/"name": "@nexus\/llm-gateway"/' packages/llm-gateway/package.json
sed -i 's/"name": "@trove\/agent-core"/"name": "@nexus\/agent-core"/' packages/agent-core/package.json
```

### 3.2 — Extend the LLM Gateway for NexusDesk needs

**Edit `packages/llm-gateway/src/llm-gateway.ts`:**

The `LLMGateway` class from trove-web (sourced from `trove_v1/src/vs/workbench/contrib/trove/electron-main/llmMessage/`) already handles Anthropic and OpenAI streaming. Add one method to support attachment context injection:

```typescript
// Add to the existing LLMGateway class:
buildAttachmentSystemBlock(attachments: ProcessedAttachment[]): string {
  if (attachments.length === 0) return '';
  const blocks = attachments.map(a =>
    `<attachment name="${a.originalName}" type="${a.type}">\n${a.extractedText.slice(0, 8000)}\n</attachment>`
  );
  return `<attached_documents>\n${blocks.join('\n')}\n</attached_documents>`;
}
```

---

## Phase 4: WAIF — Workspace AI Index Framework

The WAIF package is NexusDesk's equivalent of trove-web's `@trove/riaf` package, extended with persistent user-behavior memory.

> **Reference:** Port `trove-web/packages/riaf/src/` as the starting point. The `RiafService`, `RiafDatabase`, `WorkspaceScanner`, and `CodeChunker` all carry over. Add the `WorkspaceMemoryService` on top.

### 4.1 — Bootstrap the WAIF package

```bash
# CURSOR COMMAND:
cp -r /path/to/trove-web/packages/riaf packages/waif
sed -i 's/"name": "@trove\/riaf"/"name": "@nexus\/waif"/' packages/waif/package.json
find packages/waif -type f -name "*.ts" | xargs sed -i 's/@trove\//@nexus\//g'
```

### 4.2 — Create `packages/waif/src/workspace-memory-service.ts`

This is the **new** persistent memory engine — nothing equivalent exists in trove-web.

```typescript
/**
 * WorkspaceMemoryService
 * 
 * Persists cross-session memory per workspace:
 *   - AI summary of workspace purpose
 *   - Query style patterns (how the user typically queries)
 *   - Frequently touched files
 *   - Historical context for context agents
 * 
 * Storage: SQLite tables `workspace_memories` and `query_events`
 *          at userData/nexusdesk-waif.db
 */
import Database from 'better-sqlite3';
import type { WorkspaceMemory } from '@nexus/shared-types';

export class WorkspaceMemoryService {
  private db: Database.Database;

  constructor(dbPath: string) {
    this.db = new Database(dbPath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS workspace_memories (
        workspace_path TEXT PRIMARY KEY,
        summary TEXT NOT NULL DEFAULT '',
        query_styles TEXT NOT NULL DEFAULT '[]',   -- JSON array of string patterns
        frequent_files TEXT NOT NULL DEFAULT '[]', -- JSON array of file paths
        last_updated INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS query_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        workspace_path TEXT NOT NULL,
        query_text TEXT NOT NULL,
        files_accessed TEXT NOT NULL DEFAULT '[]',  -- JSON array
        agent_id TEXT,
        timestamp INTEGER NOT NULL,
        FOREIGN KEY(workspace_path) REFERENCES workspace_memories(workspace_path)
          ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_query_events_workspace
        ON query_events(workspace_path, timestamp DESC);
    `);
  }

  /** Record a user query event for memory learning */
  recordQueryEvent(params: {
    workspacePath: string;
    queryText: string;
    filesAccessed: string[];
    agentId?: string;
  }): void {
    // Ensure row exists
    this.db.prepare(`
      INSERT OR IGNORE INTO workspace_memories (workspace_path, last_updated)
      VALUES (?, ?)
    `).run(params.workspacePath, Date.now());

    this.db.prepare(`
      INSERT INTO query_events (workspace_path, query_text, files_accessed, agent_id, timestamp)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      params.workspacePath,
      params.queryText,
      JSON.stringify(params.filesAccessed),
      params.agentId ?? null,
      Date.now(),
    );

    // Trim events older than 90 days
    const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
    this.db.prepare(`DELETE FROM query_events WHERE workspace_path = ? AND timestamp < ?`)
      .run(params.workspacePath, cutoff);
  }

  /** Compute and update the memory snapshot for a workspace */
  async updateMemory(
    workspacePath: string,
    summaryGenerator: (prompt: string) => Promise<string>,
  ): Promise<WorkspaceMemory> {
    // Fetch last 100 queries for this workspace
    const events = this.db.prepare(`
      SELECT query_text, files_accessed, timestamp
      FROM query_events
      WHERE workspace_path = ?
      ORDER BY timestamp DESC LIMIT 100
    `).all(workspacePath) as { query_text: string; files_accessed: string; timestamp: number }[];

    // Compute frequent files
    const fileFreq: Record<string, number> = {};
    for (const e of events) {
      const files: string[] = JSON.parse(e.files_accessed);
      for (const f of files) fileFreq[f] = (fileFreq[f] ?? 0) + 1;
    }
    const frequentFiles = Object.entries(fileFreq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([f]) => f);

    // Extract query style patterns (simple heuristic — noun phrases from queries)
    const queryStyles = this.extractQueryStyles(events.map(e => e.query_text));

    // Generate AI summary
    const contextBlock = [
      `Workspace: ${workspacePath}`,
      `Recent query count: ${events.length}`,
      `Frequent files: ${frequentFiles.slice(0, 5).join(', ')}`,
      `Sample queries: ${events.slice(0, 5).map(e => e.query_text).join(' | ')}`,
    ].join('\n');

    const summary = await summaryGenerator(
      `You are a workspace analyst. Summarize in 2-3 sentences what this user's primary work involves in this workspace based on their activity:\n${contextBlock}`
    );

    const memory: WorkspaceMemory = {
      workspacePath,
      summary,
      queryStyles,
      frequentFiles,
      lastUpdated: Date.now(),
    };

    this.db.prepare(`
      INSERT OR REPLACE INTO workspace_memories
        (workspace_path, summary, query_styles, frequent_files, last_updated)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      workspacePath,
      memory.summary,
      JSON.stringify(memory.queryStyles),
      JSON.stringify(memory.frequentFiles),
      memory.lastUpdated,
    );

    return memory;
  }

  getMemory(workspacePath: string): WorkspaceMemory | null {
    const row = this.db.prepare(`
      SELECT * FROM workspace_memories WHERE workspace_path = ?
    `).get(workspacePath) as {
      workspace_path: string; summary: string;
      query_styles: string; frequent_files: string; last_updated: number;
    } | undefined;

    if (!row) return null;
    return {
      workspacePath: row.workspace_path,
      summary: row.summary,
      queryStyles: JSON.parse(row.query_styles),
      frequentFiles: JSON.parse(row.frequent_files),
      lastUpdated: row.last_updated,
    };
  }

  private extractQueryStyles(queries: string[]): string[] {
    // Simple frequency-based keyword extraction — no NLP dependency needed
    const stopWords = new Set(['the', 'a', 'an', 'in', 'on', 'at', 'to', 'for',
      'of', 'and', 'or', 'how', 'what', 'where', 'why', 'when', 'is', 'are',
      'can', 'do', 'does', 'show', 'me', 'my', 'this', 'that', 'with']);

    const freq: Record<string, number> = {};
    for (const q of queries) {
      const words = q.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/);
      for (const w of words) {
        if (w.length > 3 && !stopWords.has(w)) {
          freq[w] = (freq[w] ?? 0) + 1;
        }
      }
    }
    return Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([w]) => w);
  }

  close(): void { this.db.close(); }
}
```

### 4.3 — Create `packages/waif/src/index.ts`

```typescript
export { RiafService } from './riaf-service.js';         // ported from trove-web
export { RiafDatabase } from './riaf-db.js';             // ported from trove-web
export { WorkspaceMemoryService } from './workspace-memory-service.js';
export { WorkspaceScanner } from './workspace-scanner.js'; // ported from trove-web
export type { RiafProgress, SummaryGenerator } from './riaf-service.js';
```

---

## Phase 5: Attachment Processor Package

### 5.1 — Create `packages/attachment-processor/package.json`

```json
{
  "name": "@nexus/attachment-processor",
  "version": "0.1.0",
  "type": "module",
  "exports": { ".": { "import": "./src/index.ts" } },
  "dependencies": {
    "mammoth": "^1.8.0",
    "pdfjs-dist": "^4.6.82",
    "sharp": "^0.33.0"
  }
}
```

### 5.2 — Create `packages/attachment-processor/src/attachment-processor.ts`

```typescript
/**
 * AttachmentProcessorService
 * 
 * Extracts plain text from:
 *   DOCX  → mammoth (same lib used in Vault implementation plan)
 *   PDF   → pdfjs-dist (text layer extraction, page by page)
 *   PPTX  → JSZip + XML parsing (PowerPoint slides are zipped XML)
 *   Images→ sharp → base64 thumbnail; text via Claude vision if API key set
 *   Text  → fs.readFile directly
 * 
 * Returns ProcessedAttachment with extractedText + optional thumbnail.
 */
import { readFile } from 'fs/promises';
import path from 'path';
import { createCanvas } from 'canvas';            // bundled with sharp
import mammoth from 'mammoth';
import type { ProcessedAttachment, AttachmentType } from '@nexus/shared-types';
import { randomUUID } from 'crypto';

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp']);
const TEXT_EXTS  = new Set(['.txt', '.md', '.csv', '.json', '.yaml', '.yml',
                             '.ts', '.js', '.py', '.java', '.kt', '.swift']);

export class AttachmentProcessorService {
  async processFile(filePath: string): Promise<ProcessedAttachment> {
    const ext = path.extname(filePath).toLowerCase();
    const name = path.basename(filePath);
    const buf = await readFile(filePath);
    return this.processBuffer(buf, name, ext);
  }

  async processBase64(base64: string, fileName: string): Promise<ProcessedAttachment> {
    const buf = Buffer.from(base64, 'base64');
    const ext = path.extname(fileName).toLowerCase();
    return this.processBuffer(buf, fileName, ext);
  }

  private async processBuffer(
    buf: Buffer, name: string, ext: string
  ): Promise<ProcessedAttachment> {
    const type = this.detectType(ext);
    let extractedText = '';
    let thumbnailBase64: string | undefined;

    try {
      switch (type) {
        case 'docx':
          extractedText = await this.extractDocx(buf);
          break;
        case 'pdf':
          extractedText = await this.extractPdf(buf);
          thumbnailBase64 = await this.renderPdfThumbnail(buf);
          break;
        case 'pptx':
          extractedText = await this.extractPptx(buf);
          break;
        case 'image':
          thumbnailBase64 = buf.toString('base64');
          extractedText = `[Image file: ${name}. Use the image as visual context.]`;
          break;
        case 'text':
        default:
          extractedText = buf.toString('utf-8');
          break;
      }
    } catch (err) {
      extractedText = `[Error extracting text: ${(err as Error).message}]`;
    }

    return {
      id: randomUUID(),
      originalName: name,
      type,
      extractedText: extractedText.slice(0, 100_000),  // hard cap at ~100k chars
      thumbnailBase64,
      sizeBytes: buf.byteLength,
      processedAt: Date.now(),
    };
  }

  private detectType(ext: string): AttachmentType {
    if (ext === '.pdf') return 'pdf';
    if (ext === '.docx' || ext === '.doc') return 'docx';
    if (ext === '.pptx' || ext === '.ppt') return 'pptx';
    if (IMAGE_EXTS.has(ext)) return 'image';
    if (TEXT_EXTS.has(ext)) return 'text';
    return 'unknown';
  }

  private async extractDocx(buf: Buffer): Promise<string> {
    const result = await mammoth.extractRawText({ buffer: buf });
    return result.value;
  }

  private async extractPdf(buf: Buffer): Promise<string> {
    // pdfjs-dist text extraction — works in Node with canvas polyfill
    // Dynamic import to avoid bundler issues with pdfjs worker
    const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.js');
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
    const pages: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      pages.push(content.items.map((s: { str?: string }) => s.str ?? '').join(' '));
    }
    return pages.join('\n\n');
  }

  private async extractPptx(buf: Buffer): Promise<string> {
    // PPTX is a ZIP; slides are in ppt/slides/slide*.xml
    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(buf);
    const slideFiles = Object.keys(zip.files)
      .filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f))
      .sort();

    const texts: string[] = [];
    for (const slideFile of slideFiles) {
      const xml = await zip.file(slideFile)!.async('string');
      // Extract text from <a:t> nodes (DrawingML)
      const matches = [...xml.matchAll(/<a:t[^>]*>([^<]+)<\/a:t>/g)];
      texts.push(matches.map(m => m[1]).join(' '));
    }
    return texts.join('\n\n');
  }

  private async renderPdfThumbnail(buf: Buffer): Promise<string> {
    // Render page 1 of PDF to a 200px wide base64 PNG using canvas
    // For now return empty — full implementation requires canvas native module
    // which is heavy; placeholder keeps the API stable
    void buf;
    return '';
  }
}
```

### 5.3 — Create `packages/attachment-processor/src/index.ts`

```typescript
export { AttachmentProcessorService } from './attachment-processor.js';
```

---

## Phase 6: Meeting Minutes Agent Package

### 6.1 — Create `packages/meeting-agent/src/meeting-agent.ts`

```typescript
/**
 * MeetingMinutesAgent
 * 
 * A specialized two-stage agent that produces structured meeting minutes
 * from a raw transcript:
 * 
 * Stage 1 (Chunk Agent): Split transcript into semantic segments, identify
 *   speakers, decisions, and action cues using a fast model.
 * 
 * Stage 2 (Compose Agent): Given chunks + context, compose:
 *   - Executive summary (3-4 sentences)
 *   - Key decisions (bulleted list)
 *   - Exactly 5-7 action items with owner + priority + optional deadline
 *   - Next steps paragraph
 * 
 * The hard constraint of 5-7 action items is enforced via JSON schema
 * validation with retry (max 3 attempts).
 */
import type {
  MeetingMinutesRequest,
  MeetingMinutesResult,
  ActionItem,
} from '@nexus/shared-types';
import type { LLMGateway, SendChatParams } from '@nexus/llm-gateway';
import { randomUUID } from 'crypto';

const ENTERPRISE_TEMPLATE = `
## Meeting Minutes Template

**Title:** [Auto-detected from transcript]
**Date:** [Auto-detected or today's date]
**Attendees:** [Extract all speakers mentioned]

### Executive Summary
[3-4 sentence summary of what was discussed and decided]

### Key Decisions
- [Decision 1]
- [Decision 2]

### Action Items (5-7 items — no more, no less)
| Owner | Action | Priority | Deadline |
|-------|--------|----------|----------|
| ...   | ...    | High/Med/Low | YYYY-MM-DD or TBD |

### Next Steps
[Short paragraph on what happens after this meeting]
`.trim();

const STANDUP_TEMPLATE = `Focus on: what each person did yesterday, what they're doing today, and blockers. Action items = unblocked blockers.`;

export class MeetingMinutesAgent {
  constructor(
    private llmGateway: LLMGateway,
    private providerName: string,
    private modelName: string,
    private settingsOfProvider: Record<string, unknown>,
  ) {}

  async generate(request: MeetingMinutesRequest): Promise<MeetingMinutesResult> {
    const template = this.selectTemplate(request);

    // Stage 1: Extract raw structure
    const rawStructure = await this.extractStructure(request.transcriptText, template);

    // Stage 2: Compose minutes with strict action item count enforcement
    const minutes = await this.composeMinutes(rawStructure, request);

    return {
      id: randomUUID(),
      requestId: request.id,
      ...minutes,
      generatedAt: Date.now(),
    };
  }

  private selectTemplate(request: MeetingMinutesRequest): string {
    if (request.templateType === 'custom' && request.customTemplate) {
      return request.customTemplate;
    }
    switch (request.templateType) {
      case 'standup': return STANDUP_TEMPLATE;
      case 'decision-log': return `Focus on: decisions made, rationale, and who owns each decision.`;
      default: return ENTERPRISE_TEMPLATE;
    }
  }

  private async extractStructure(
    transcript: string, template: string
  ): Promise<string> {
    const CHUNK_SIZE = 8000;
    const chunks: string[] = [];
    for (let i = 0; i < transcript.length; i += CHUNK_SIZE) {
      chunks.push(transcript.slice(i, i + CHUNK_SIZE));
    }

    const chunkSummaries: string[] = [];
    for (let i = 0; i < chunks.length; i++) {
      const summary = await this.callLLM(
        `You are a meeting analyst. Extract: speakers, decisions made, action items mentioned, and key topics from this transcript segment (${i + 1}/${chunks.length}). Be concise.`,
        chunks[i]!,
      );
      chunkSummaries.push(summary);
    }

    return chunkSummaries.join('\n\n---SEGMENT BOUNDARY---\n\n');
  }

  private async composeMinutes(
    rawStructure: string,
    request: MeetingMinutesRequest,
  ): Promise<Omit<MeetingMinutesResult, 'id' | 'requestId' | 'generatedAt'>> {
    const systemPrompt = `
You are an expert enterprise meeting minutes composer.
Given extracted meeting content, produce ONLY a valid JSON object (no markdown, no backticks) with exactly this schema:

{
  "title": "string",
  "date": "YYYY-MM-DD or today's date if not mentioned",
  "attendees": ["name1", "name2"],
  "executiveSummary": "3-4 sentence summary",
  "keyDecisions": ["decision1", "decision2"],
  "actionItems": [
    { "owner": "name", "action": "description", "deadline": "YYYY-MM-DD or null", "priority": "high|medium|low" }
  ],
  "nextSteps": "paragraph"
}

CRITICAL RULE: actionItems array MUST contain between 5 and 7 items. Not fewer, not more.
If the meeting had fewer real action items, synthesize reasonable follow-up actions from the discussion.
If it had more, consolidate similar ones or pick the 7 most impactful.
`.trim();

    let lastResult: string = '';
    for (let attempt = 0; attempt < 3; attempt++) {
      lastResult = await this.callLLM(systemPrompt, rawStructure);

      try {
        const clean = lastResult.replace(/```json|```/g, '').trim();
        const parsed = JSON.parse(clean) as {
          title: string; date: string; attendees: string[];
          executiveSummary: string; keyDecisions: string[];
          actionItems: ActionItem[]; nextSteps: string;
        };

        // Enforce 5-7 action items
        if (parsed.actionItems.length >= 5 && parsed.actionItems.length <= 7) {
          return {
            title: parsed.title,
            date: parsed.date,
            attendees: parsed.attendees,
            executiveSummary: parsed.executiveSummary,
            keyDecisions: parsed.keyDecisions,
            actionItems: parsed.actionItems,
            nextSteps: parsed.nextSteps,
          };
        }
        // If wrong count, add constraint to next attempt
      } catch {
        // JSON parse error — retry
      }
    }

    // Fallback: return best-effort parsed or error structure
    return this.buildFallbackResult(lastResult);
  }

  private async callLLM(systemPrompt: string, userContent: string): Promise<string> {
    return new Promise((resolve, reject) => {
      let fullText = '';
      this.llmGateway.sendChat(randomUUID(), {
        messages: [{ role: 'user', content: userContent }],
        separateSystemMessage: systemPrompt,
        chatMode: 'normal',
        providerName: this.providerName as import('@nexus/shared-types').ProviderName,
        settingsOfProvider: this.settingsOfProvider as import('@nexus/shared-types').SettingsOfProvider,
        modelName: this.modelName,
        onText: (text) => { fullText = text; },
        onFinalMessage: () => { resolve(fullText); },
        onError: (err) => { reject(new Error(err.message)); },
      });
    });
  }

  private buildFallbackResult(
    raw: string
  ): Omit<MeetingMinutesResult, 'id' | 'requestId' | 'generatedAt'> {
    return {
      title: 'Meeting Minutes',
      date: new Date().toISOString().split('T')[0]!,
      attendees: [],
      executiveSummary: raw.slice(0, 500),
      keyDecisions: [],
      actionItems: [],
      nextSteps: 'Please review the raw transcript for details.',
    };
  }
}
```

### 6.2 — Create `packages/meeting-agent/src/index.ts`

```typescript
export { MeetingMinutesAgent } from './meeting-agent.js';
```

---

## Phase 7: Backend Main Process

### 7.1 — Create `apps/desktop/src/backend/index.ts`

```typescript
// Port from: trove-web/apps/desktop/src/backend/index.ts
// Changes: app name → NexusDesk, userData path → nexusdesk
import { app, protocol } from 'electron';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
if (require('electron-squirrel-startup')) app.quit();

app.setName('NexusDesk');
app.setPath('userData', path.join(app.getPath('appData'), 'nexusdesk'));

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'nexus',
    privileges: { standard: true, secure: true, stream: true,
                  supportFetchAPI: true, corsEnabled: true },
  },
  {
    scheme: 'attachment',
    privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true },
  },
]);

app.on('ready', async () => {
  try {
    const { main } = await import('./main.js');
    await main();
  } catch (err) {
    console.error('[NexusDesk] Failed to start:', err);
    app.quit();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
```

### 7.2 — Create backend services

#### `apps/desktop/src/backend/services/workspace-memory-backend-service.ts`

```typescript
/**
 * Backend service wrapping WorkspaceMemoryService from @nexus/waif.
 * Handles Karton procedure bridging and auto-refresh scheduling.
 */
import { WorkspaceMemoryService } from '@nexus/waif';
import type { WorkspaceMemory } from '@nexus/shared-types';
import type { KartonService } from './karton-service.js';
import type { LLMGatewayService } from './llm-gateway-service.js';
import type { SettingsService } from './settings-service.js';

export class WorkspaceMemoryBackendService {
  private memoryService: WorkspaceMemoryService;
  private refreshTimers = new Map<string, NodeJS.Timeout>();

  constructor(
    dbPath: string,
    private kartonService: KartonService,
    private llmGatewayService: LLMGatewayService,
    private settingsService: SettingsService,
  ) {
    this.memoryService = new WorkspaceMemoryService(dbPath);
  }

  recordQueryEvent(params: {
    workspacePath: string;
    queryText: string;
    filesAccessed: string[];
    agentId?: string;
  }): void {
    this.memoryService.recordQueryEvent(params);

    // Schedule a memory refresh 5 seconds after user activity
    const existing = this.refreshTimers.get(params.workspacePath);
    if (existing) clearTimeout(existing);

    const timer = setTimeout(() => {
      void this.refreshMemory(params.workspacePath);
    }, 5000);
    this.refreshTimers.set(params.workspacePath, timer);
  }

  async refreshMemory(workspacePath: string): Promise<WorkspaceMemory> {
    const settings = this.settingsService.nexusDeskSettings;
    if (!settings.chatModelSelection) {
      throw new Error('No model selected for memory refresh');
    }

    const memory = await this.memoryService.updateMemory(
      workspacePath,
      async (prompt) => {
        return new Promise((resolve) => {
          let text = '';
          this.llmGatewayService.gateway.sendChat(crypto.randomUUID(), {
            messages: [{ role: 'user', content: prompt }],
            separateSystemMessage: undefined,
            chatMode: 'normal',
            providerName: settings.chatModelSelection!.providerName,
            modelName: settings.chatModelSelection!.modelName,
            settingsOfProvider: settings.settingsOfProvider,
            onText: (t) => { text = t; },
            onFinalMessage: () => resolve(text),
            onError: () => resolve(''),
          });
        });
      },
    );

    // Push updated memory to renderer state
    this.kartonService.setState((draft) => {
      draft.workspaceMemories[workspacePath] = memory;
    });

    return memory;
  }

  getMemory(workspacePath: string): WorkspaceMemory | null {
    return this.memoryService.getMemory(workspacePath);
  }

  teardown(): void {
    for (const t of this.refreshTimers.values()) clearTimeout(t);
    this.memoryService.close();
  }
}
```

#### `apps/desktop/src/backend/services/rules-engine-service.ts`

```typescript
/**
 * RulesEngineService
 * 
 * Manages workspace rules stored in SQLite.
 * Rules are injected into every agent system prompt via injectIntoPrompt().
 * 
 * Also watches for .nexusrules files in each workspace root (like .cursorrules).
 */
import Database from 'better-sqlite3';
import { randomUUID } from 'crypto';
import { readFile, watch } from 'fs/promises';
import type { WorkspaceRule } from '@nexus/shared-types';

export class RulesEngineService {
  private db: Database.Database;
  private fileWatchers = new Map<string, AsyncIterable<unknown>>();

  constructor(dbPath: string) {
    this.db = new Database(dbPath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS workspace_rules (
        id TEXT PRIMARY KEY,
        workspace_path TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        scope TEXT NOT NULL DEFAULT 'workspace',
        enabled INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_rules_workspace
        ON workspace_rules(workspace_path, enabled);
    `);
  }

  listRules(workspacePath?: string): WorkspaceRule[] {
    const rows = workspacePath
      ? this.db.prepare(
          `SELECT * FROM workspace_rules WHERE workspace_path = ? OR scope = 'global' ORDER BY created_at`
        ).all(workspacePath) as RuleRow[]
      : this.db.prepare(
          `SELECT * FROM workspace_rules ORDER BY created_at`
        ).all() as RuleRow[];

    return rows.map(rowToRule);
  }

  createRule(rule: Omit<WorkspaceRule, 'id' | 'createdAt'>): WorkspaceRule {
    const newRule: WorkspaceRule = {
      ...rule,
      id: randomUUID(),
      createdAt: Date.now(),
    };
    this.db.prepare(`
      INSERT INTO workspace_rules (id, workspace_path, title, content, scope, enabled, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(newRule.id, newRule.workspacePath, newRule.title,
           newRule.content, newRule.scope, newRule.enabled ? 1 : 0, newRule.createdAt);
    return newRule;
  }

  updateRule(id: string, partial: Partial<WorkspaceRule>): void {
    const existing = this.db.prepare(`SELECT * FROM workspace_rules WHERE id = ?`).get(id);
    if (!existing) throw new Error(`Rule ${id} not found`);

    const fields = Object.entries(partial)
      .filter(([k]) => k !== 'id' && k !== 'createdAt')
      .map(([k]) => `${camelToSnake(k)} = ?`);
    const values = Object.entries(partial)
      .filter(([k]) => k !== 'id' && k !== 'createdAt')
      .map(([, v]) => (typeof v === 'boolean' ? (v ? 1 : 0) : v));

    if (fields.length === 0) return;
    this.db.prepare(`UPDATE workspace_rules SET ${fields.join(', ')} WHERE id = ?`)
      .run(...values, id);
  }

  deleteRule(id: string): void {
    this.db.prepare(`DELETE FROM workspace_rules WHERE id = ?`).run(id);
  }

  /** Assemble all active rules for a workspace into a system prompt block */
  injectIntoPrompt(workspacePath: string): string {
    const rules = this.listRules(workspacePath).filter(r => r.enabled);
    if (rules.length === 0) return '';
    const sections = rules.map(r => `### ${r.title}\n${r.content}`);
    return `<workspace_rules>\n${sections.join('\n\n')}\n</workspace_rules>`;
  }

  /** Watch a workspace for a .nexusrules file and auto-import it as a rule */
  async watchNexusRulesFile(workspacePath: string): Promise<void> {
    const rulesPath = `${workspacePath}/.nexusrules`;
    try {
      const content = await readFile(rulesPath, 'utf-8');
      this.upsertFileRule(workspacePath, content);
    } catch {
      // File doesn't exist yet — that's fine
    }

    try {
      const watcher = watch(rulesPath);
      this.fileWatchers.set(workspacePath, watcher);
      void (async () => {
        for await (const _ of watcher) {
          try {
            const content = await readFile(rulesPath, 'utf-8');
            this.upsertFileRule(workspacePath, content);
          } catch { /* file deleted */ }
        }
      })();
    } catch { /* cannot watch */ }
  }

  private upsertFileRule(workspacePath: string, content: string): void {
    const existing = this.db.prepare(
      `SELECT id FROM workspace_rules WHERE workspace_path = ? AND title = '.nexusrules'`
    ).get(workspacePath) as { id: string } | undefined;

    if (existing) {
      this.updateRule(existing.id, { content });
    } else {
      this.createRule({
        workspacePath,
        title: '.nexusrules',
        content,
        scope: 'workspace',
        enabled: true,
      });
    }
  }

  close(): void {
    for (const w of this.fileWatchers.values()) {
      void (w as AsyncGenerator).return?.();
    }
    this.db.close();
  }
}

type RuleRow = {
  id: string; workspace_path: string; title: string; content: string;
  scope: string; enabled: number; created_at: number;
};

function rowToRule(r: RuleRow): WorkspaceRule {
  return {
    id: r.id, workspacePath: r.workspace_path, title: r.title,
    content: r.content, scope: r.scope as WorkspaceRule['scope'],
    enabled: r.enabled === 1, createdAt: r.created_at,
  };
}

function camelToSnake(s: string): string {
  return s.replace(/[A-Z]/g, c => `_${c.toLowerCase()}`);
}
```

#### `apps/desktop/src/backend/services/attachment-backend-service.ts`

```typescript
import { AttachmentProcessorService } from '@nexus/attachment-processor';
import type { ProcessedAttachment } from '@nexus/shared-types';
import type { KartonService } from './karton-service.js';
import path from 'path';
import { mkdtemp, writeFile } from 'fs/promises';
import { tmpdir } from 'os';

export class AttachmentBackendService {
  private processor = new AttachmentProcessorService();
  private cache = new Map<string, ProcessedAttachment>();

  constructor(private kartonService: KartonService) {}

  async processFile(filePath: string): Promise<ProcessedAttachment> {
    const result = await this.processor.processFile(filePath);
    this.cache.set(result.id, result);
    this.kartonService.setState(draft => {
      draft.attachments[result.id] = result;
    });
    return result;
  }

  async processBase64(base64: string, fileName: string): Promise<ProcessedAttachment> {
    // Write to temp file then process (handles pdfjs path requirements)
    const tmpDir = await mkdtemp(path.join(tmpdir(), 'nexus-attach-'));
    const tmpPath = path.join(tmpDir, fileName);
    await writeFile(tmpPath, Buffer.from(base64, 'base64'));
    return this.processFile(tmpPath);
  }

  deleteAttachment(attachmentId: string): void {
    this.cache.delete(attachmentId);
    this.kartonService.setState(draft => {
      delete draft.attachments[attachmentId];
    });
  }

  getAttachment(attachmentId: string): ProcessedAttachment | undefined {
    return this.cache.get(attachmentId);
  }
}
```

#### `apps/desktop/src/backend/services/meeting-minutes-backend-service.ts`

```typescript
import { MeetingMinutesAgent } from '@nexus/meeting-agent';
import type { MeetingMinutesRequest, MeetingMinutesResult } from '@nexus/shared-types';
import type { LLMGatewayService } from './llm-gateway-service.js';
import type { SettingsService } from './settings-service.js';
import type { KartonService } from './karton-service.js';

export class MeetingMinutesBackendService {
  private results = new Map<string, MeetingMinutesResult>();
  private jobs = new Map<string, Promise<MeetingMinutesResult>>();

  constructor(
    private llmGatewayService: LLMGatewayService,
    private settingsService: SettingsService,
    private kartonService: KartonService,
  ) {}

  startGeneration(request: MeetingMinutesRequest): string {
    const jobId = crypto.randomUUID();
    const settings = this.settingsService.nexusDeskSettings;
    const modelSel = settings.meetingMinutesModel ?? settings.chatModelSelection;

    if (!modelSel) throw new Error('No model configured for meeting minutes');

    const agent = new MeetingMinutesAgent(
      this.llmGatewayService.gateway,
      modelSel.providerName,
      modelSel.modelName,
      settings.settingsOfProvider,
    );

    const job = agent.generate(request).then(result => {
      this.results.set(result.id, result);
      this.kartonService.setState(draft => {
        draft.meetingMinutes.push(result);
      });
      return result;
    });

    this.jobs.set(jobId, job);
    return jobId;
  }

  async getResult(jobId: string): Promise<MeetingMinutesResult | null> {
    const job = this.jobs.get(jobId);
    if (!job) return null;
    try {
      return await job;
    } catch {
      return null;
    }
  }

  exportMarkdown(resultId: string): string {
    const r = this.results.get(resultId);
    if (!r) throw new Error(`Result ${resultId} not found`);

    const actionTable = r.actionItems.map(a =>
      `| ${a.owner} | ${a.action} | ${a.priority} | ${a.deadline ?? 'TBD'} |`
    ).join('\n');

    return [
      `# ${r.title}`,
      `**Date:** ${r.date}  `,
      `**Attendees:** ${r.attendees.join(', ')}`,
      '',
      '## Executive Summary',
      r.executiveSummary,
      '',
      '## Key Decisions',
      ...r.keyDecisions.map(d => `- ${d}`),
      '',
      '## Action Items',
      '| Owner | Action | Priority | Deadline |',
      '|-------|--------|----------|----------|',
      actionTable,
      '',
      '## Next Steps',
      r.nextSteps,
    ].join('\n');
  }
}
```

### 7.3 — Create `apps/desktop/src/backend/main.ts`

```typescript
/**
 * NexusDesk Main Process
 * 
 * Based on: trove-web/apps/desktop/src/backend/main.ts
 * 
 * All service wiring + Karton procedure registration.
 * This file orchestrates everything — keep it as the single source
 * of truth for what procedure → what service.
 */
import { app, shell } from 'electron';
import path from 'path';
import { AgentManagerService } from './services/agent-manager-service.js';
import { AttachmentBackendService } from './services/attachment-backend-service.js';
import { FileSystemService } from './services/file-system-service.js';
import { KartonService } from './services/karton-service.js';
import { LLMGatewayService } from './services/llm-gateway-service.js';
import { MeetingMinutesBackendService } from './services/meeting-minutes-backend-service.js';
import { RiafManagerService } from './services/riaf-manager-service.js';
import { RulesEngineService } from './services/rules-engine-service.js';
import { SettingsService } from './services/settings-service.js';
import { WindowService } from './services/window-service.js';
import { WorkspaceMemoryBackendService } from './services/workspace-memory-backend-service.js';

export async function main(): Promise<void> {
  const userData = app.getPath('userData');

  // ─── Core services ──────────────────────────────────────────────────────
  const kartonService = new KartonService();

  const settingsService = await SettingsService.create(
    path.join(userData, 'settings.json'), kartonService,
  );

  const llmGatewayService = new LLMGatewayService();

  // ─── NexusDesk-specific services ────────────────────────────────────────
  const workspaceMemoryService = new WorkspaceMemoryBackendService(
    path.join(userData, 'nexusdesk-memory.db'),
    kartonService, llmGatewayService, settingsService,
  );

  const rulesEngineService = new RulesEngineService(
    path.join(userData, 'nexusdesk-rules.db'),
  );

  const attachmentService = new AttachmentBackendService(kartonService);

  const meetingMinutesService = new MeetingMinutesBackendService(
    llmGatewayService, settingsService, kartonService,
  );

  // ─── Ported trove-web services ───────────────────────────────────────────
  const riafManagerService = new RiafManagerService({
    dbPath: path.join(userData, 'nexusdesk-riaf.db'),
    kartonService,
  });

  const agentManagerService = new AgentManagerService({
    llmGatewayService, riafManagerService,
    settingsService, kartonService,
    // Intercept sendMessage to record memory events
    onMessageSent: (agentId, workspacePath, query, filesAccessed) => {
      workspaceMemoryService.recordQueryEvent({
        workspacePath, queryText: query, filesAccessed, agentId,
      });
    },
    // Inject rules into every agent prompt
    getRulesBlock: (workspacePath) => rulesEngineService.injectIntoPrompt(workspacePath),
  });

  const fileSystemService = new FileSystemService({ kartonService });

  let windowService!: WindowService;

  // ─── Karton procedure registration ──────────────────────────────────────
  // (All trove-web procedures — copy from trove-web/apps/desktop/src/backend/main.ts)
  // Port the full agent.*, fileSystem.*, riaf.*, settings.*, workspace.* blocks verbatim,
  // changing @trove → @nexus and class names where needed.

  // ─── NEW: Context Agent procedures ─────────────────────────────────────
  kartonService.registerProcedureHandler('contextAgent.create', async (_cid, workspacePath, role) => {
    const agentId = agentManagerService.createContextAgent(
      workspacePath as string,
      role as string,
    );
    return { agentId };
  });

  kartonService.registerProcedureHandler('contextAgent.getMemory', async (_cid, workspacePath) => {
    return workspaceMemoryService.getMemory(workspacePath as string);
  });

  kartonService.registerProcedureHandler('contextAgent.refreshMemory', async (_cid, workspacePath) => {
    await workspaceMemoryService.refreshMemory(workspacePath as string);
  });

  // ─── NEW: Rules procedures ──────────────────────────────────────────────
  kartonService.registerProcedureHandler('rules.list', async (_cid, workspacePath) => {
    return rulesEngineService.listRules(workspacePath as string | undefined);
  });

  kartonService.registerProcedureHandler('rules.create', async (_cid, rule) => {
    return rulesEngineService.createRule(rule as Parameters<typeof rulesEngineService.createRule>[0]);
  });

  kartonService.registerProcedureHandler('rules.update', async (_cid, id, partial) => {
    rulesEngineService.updateRule(id as string, partial as Parameters<typeof rulesEngineService.updateRule>[1]);
  });

  kartonService.registerProcedureHandler('rules.delete', async (_cid, id) => {
    rulesEngineService.deleteRule(id as string);
  });

  kartonService.registerProcedureHandler('rules.injectIntoPrompt', async (_cid, workspacePath) => {
    return rulesEngineService.injectIntoPrompt(workspacePath as string);
  });

  // ─── NEW: Attachment procedures ─────────────────────────────────────────
  kartonService.registerProcedureHandler('attachment.process', async (_cid, filePath) => {
    return attachmentService.processFile(filePath as string);
  });

  kartonService.registerProcedureHandler('attachment.processBase64', async (_cid, base64, fileName) => {
    return attachmentService.processBase64(base64 as string, fileName as string);
  });

  kartonService.registerProcedureHandler('attachment.delete', async (_cid, id) => {
    attachmentService.deleteAttachment(id as string);
  });

  // ─── NEW: Meeting minutes procedures ───────────────────────────────────
  kartonService.registerProcedureHandler('meeting.generateMinutes', async (_cid, request) => {
    const jobId = meetingMinutesService.startGeneration(
      request as import('@nexus/shared-types').MeetingMinutesRequest
    );
    return { jobId };
  });

  kartonService.registerProcedureHandler('meeting.getResult', async (_cid, jobId) => {
    return meetingMinutesService.getResult(jobId as string);
  });

  kartonService.registerProcedureHandler('meeting.exportMarkdown', async (_cid, resultId) => {
    return meetingMinutesService.exportMarkdown(resultId as string);
  });

  // ─── Workspace mount hook: start watching for .nexusrules ───────────────
  kartonService.registerProcedureHandler('workspace.openPicker', async () => {
    const picked = await windowService.openFolderPicker();
    if (picked) {
      const agentId = agentManagerService.ensureAgentForWorkspace([picked]);
      await fileSystemService.mountWorkspace(picked, agentId);
      void rulesEngineService.watchNexusRulesFile(picked);
    }
    return picked;
  });

  windowService = await WindowService.create({ kartonService });

  app.on('will-quit', async (event) => {
    event.preventDefault();
    workspaceMemoryService.teardown();
    rulesEngineService.close();
    await riafManagerService.teardown();
    await kartonService.teardown();
    app.exit(0);
  });
}
```

---

## Phase 8: React UI — App Shell & Layout

### 8.1 — Tailwind config

**Create `apps/desktop/src/ui/tailwind.config.ts`:**
```typescript
import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/ui/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // NexusDesk design tokens — dark enterprise palette
        surface: {
          DEFAULT: '#0f1117',   // main bg
          panel:   '#161b22',   // panel bg
          card:    '#1e2430',   // card / input bg
          hover:   '#252d3a',   // hover state
          border:  '#2d3748',   // borders
        },
        accent: {
          primary:  '#4f8ef7',  // brand blue (buttons, highlights)
          success:  '#22c55e',
          warning:  '#f59e0b',
          danger:   '#ef4444',
          purple:   '#a855f7',  // context agents
          teal:     '#14b8a6',  // workspace memory
        },
        fg: {
          primary:   '#e2e8f0',
          secondary: '#94a3b8',
          tertiary:  '#475569',
          disabled:  '#334155',
        },
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Fira Code"', 'monospace'],
      },
      animation: {
        'fade-in': 'fadeIn 0.15s ease-out',
        'slide-up': 'slideUp 0.2s ease-out',
        'pulse-slow': 'pulse 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
export default config;
```

### 8.2 — Create `apps/desktop/src/ui/app.tsx` — the root shell

```tsx
/**
 * App root — wraps Karton providers and renders the 3-column shell:
 *   [WorkspacePanel] [FileTreePanel] [ChatPanel + MeetingPanel]
 * 
 * Visual references: trove-web/apps/desktop/src/ui/screens/app-shell.tsx
 */
import { useState } from 'react';
import { KartonProvider } from './hooks/use-karton.js';
import { TitleBar } from './screens/title-bar/title-bar.js';
import { WorkspacePanel } from './screens/workspace/workspace-panel.js';
import { FileTreePanel } from './screens/file-tree/file-tree-panel.js';
import { ChatPanel } from './screens/chat/chat-panel.js';
import { MeetingPanel } from './screens/meeting/meeting-panel.js';
import { SettingsPanel } from './screens/settings/settings-panel.js';
import { RulesEditor } from './screens/settings/rules-editor.js';
import { useKartonState } from './hooks/use-karton.js';

function AppShell() {
  const activePanel = useKartonState(s => s.ui.activePanel);
  const rulesEditorOpen = useKartonState(s => s.ui.rulesEditorOpen);
  const fileTreeOpen = useKartonState(s => s.ui.fileTreeOpen);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-surface text-fg-primary font-sans">
      <TitleBar />

      <div className="flex flex-1 overflow-hidden">
        {/* Left Nav — workspace selector + context agents */}
        <WorkspacePanel />

        {/* File tree — collapsible */}
        {fileTreeOpen && <FileTreePanel />}

        {/* Main content area */}
        <main className="flex flex-1 flex-col overflow-hidden">
          {activePanel === 'chat'     && <ChatPanel />}
          {activePanel === 'meeting'  && <MeetingPanel />}
          {activePanel === 'settings' && <SettingsPanel />}
        </main>
      </div>

      {/* Rules editor — slides in as overlay */}
      {rulesEditorOpen && <RulesEditor />}
    </div>
  );
}

export function App() {
  return (
    <KartonProvider>
      <AppShell />
    </KartonProvider>
  );
}
```

### 8.3 — Create `apps/desktop/src/ui/screens/workspace/workspace-panel.tsx`

```tsx
/**
 * WorkspacePanel — left sidebar with:
 *   - Multiple workspace switcher
 *   - Context agent list (read agent, compose agent, custom)
 *   - Memory indicator (shows when workspace memory was last refreshed)
 *   - Nav icons for Chat / Meeting / Settings
 * 
 * Analogous to: trove-web/apps/desktop/src/ui/screens/sidebar/sidebar.tsx
 */
import { FolderOpen, MessageSquare, ClipboardList, Settings,
         BrainCircuit, Plus, ChevronDown } from 'lucide-react';
import { useKartonState, useKartonProcedure } from '../../hooks/use-karton.js';
import { cn } from '../../lib/utils.js';
import { AgentRoleBadge } from './agent-role-badge.js';
import { MemoryStatusDot } from './memory-status-dot.js';

export function WorkspacePanel() {
  const workspaceMounts = useKartonState(s => s.workspaceMounts);
  const contextAgents = useKartonState(s => s.contextAgents);
  const activePanel = useKartonState(s => s.ui.activePanel);
  const activeAgentId = useKartonState(s => s.activeAgentId);
  const workspaceMemories = useKartonState(s => s.workspaceMemories);
  const { workspace, agent, contextAgent } = useKartonProcedure();

  return (
    <aside className="flex w-16 flex-col items-center gap-2 border-r border-surface-border
                      bg-surface-panel py-3 md:w-56 md:items-start md:px-3">

      {/* App logo + name */}
      <div className="flex items-center gap-2 px-1 pb-2 border-b border-surface-border w-full">
        <div className="h-7 w-7 rounded-lg bg-accent-primary flex items-center justify-center text-white text-xs font-bold">N</div>
        <span className="hidden md:block text-sm font-semibold text-fg-primary">NexusDesk</span>
      </div>

      {/* Workspace list */}
      <section className="w-full">
        <p className="hidden md:block text-xs text-fg-tertiary mb-1 px-1">Workspaces</p>
        {workspaceMounts.map(mount => {
          const memory = workspaceMemories[mount.rootPath];
          return (
            <div key={mount.key}
              className="group flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-surface-hover cursor-pointer w-full"
              onClick={() => void agent.select(activeAgentId!)}
            >
              <FolderOpen size={15} className="text-accent-primary shrink-0" />
              <span className="hidden md:block text-sm text-fg-primary truncate flex-1">
                {mount.displayName}
              </span>
              {memory && <MemoryStatusDot lastUpdated={memory.lastUpdated} />}
            </div>
          );
        })}
        <button
          onClick={() => void workspace.openPicker()}
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-fg-tertiary
                     hover:text-fg-primary hover:bg-surface-hover w-full mt-1"
        >
          <Plus size={14} />
          <span className="hidden md:block text-xs">Add workspace</span>
        </button>
      </section>

      {/* Context Agents for active workspace */}
      <section className="w-full mt-2">
        <p className="hidden md:block text-xs text-fg-tertiary mb-1 px-1">Context Agents</p>
        {Object.values(contextAgents).map(ca => (
          <div key={ca.id}
            className={cn(
              'flex items-center gap-2 rounded-md px-2 py-1.5 cursor-pointer w-full',
              ca.isActive ? 'bg-surface-card' : 'hover:bg-surface-hover',
            )}
          >
            <BrainCircuit size={14} className="text-accent-purple shrink-0" />
            <span className="hidden md:block text-sm text-fg-primary truncate flex-1">{ca.name}</span>
            <AgentRoleBadge role={ca.role} />
          </div>
        ))}
        <button
          onClick={() => {
            const mountPath = workspaceMounts[0]?.rootPath;
            if (mountPath) void contextAgent.create(mountPath, 'read');
          }}
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-fg-tertiary
                     hover:text-fg-primary hover:bg-surface-hover w-full"
        >
          <Plus size={14} />
          <span className="hidden md:block text-xs">Add agent</span>
        </button>
      </section>

      {/* Nav */}
      <div className="mt-auto flex flex-col gap-1 w-full">
        {[
          { id: 'chat',     icon: MessageSquare, label: 'Chat' },
          { id: 'meeting',  icon: ClipboardList,  label: 'Meetings' },
          { id: 'settings', icon: Settings,        label: 'Settings' },
        ].map(({ id, icon: Icon, label }) => (
          <button key={id}
            onClick={() => {/* dispatch UI state change */}}
            className={cn(
              'flex items-center gap-2 rounded-md px-2 py-2 w-full',
              activePanel === id
                ? 'bg-accent-primary/20 text-accent-primary'
                : 'text-fg-secondary hover:text-fg-primary hover:bg-surface-hover',
            )}
          >
            <Icon size={16} />
            <span className="hidden md:block text-sm">{label}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}
```

### 8.4 — Create `apps/desktop/src/ui/screens/chat/chat-input-panel.tsx`

```tsx
/**
 * ChatInputPanel — TipTap editor with:
 *   @mention file picker (from trove-web/apps/desktop/src/ui/screens/sidebar/chat-input.tsx)
 *   Drag-and-drop attachment zone
 *   Attachment pill previews
 *   Model selector dropdown
 *   Send / Cancel buttons
 */
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Paperclip, Send, Square, X, FileText, Image } from 'lucide-react';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton.js';
import { ModelSelectorDropdown } from './model-selector-dropdown.js';
import { MentionSuggestionList } from './mention-suggestion-list.js';
import { cn } from '../../lib/utils.js';
import type { ProcessedAttachment } from '@nexus/shared-types';

interface ChatInputPanelProps {
  agentId: string;
  isStreaming: boolean;
  onCancel: () => void;
}

export function ChatInputPanel({ agentId, isStreaming, onCancel }: ChatInputPanelProps) {
  const { agent, attachment } = useKartonProcedure();
  const fileTree = useKartonState(s => s.fileTree);
  const workspaceMounts = useKartonState(s => s.workspaceMounts);
  const [content, setContent] = useState('');
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [attachments, setAttachments] = useState<ProcessedAttachment[]>([]);
  const [processingAttachment, setProcessingAttachment] = useState(false);

  // File paths from all workspace mounts — for @mention suggestions
  const allFilePaths = useMemo(() => {
    const paths: string[] = [];
    for (const mount of workspaceMounts) {
      const nodes = fileTree[mount.key] ?? [];
      collectPaths(nodes, paths);
    }
    return paths;
  }, [fileTree, workspaceMounts]);

  const mentionSuggestions = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return allFilePaths.filter(p => p.toLowerCase().includes(q)).slice(0, 8);
  }, [mentionQuery, allFilePaths]);

  // Drag-and-drop zone
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: async (acceptedFiles) => {
      setProcessingAttachment(true);
      for (const file of acceptedFiles) {
        const base64 = await fileToBase64(file);
        const processed = await attachment.processBase64(base64, file.name);
        setAttachments(prev => [...prev, processed]);
      }
      setProcessingAttachment(false);
    },
    noClick: true,    // don't open file picker on click — use paperclip button
    noKeyboard: true,
  });

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ bold: false, italic: false, code: false, heading: false }),
      Placeholder.configure({
        placeholder: 'Ask NexusDesk anything… (@file for context, drag files here)',
      }),
    ],
    editorProps: {
      attributes: {
        class: 'outline-none text-sm text-fg-primary leading-relaxed min-h-[36px] max-h-[200px] overflow-y-auto px-3 py-2',
      },
      handleKeyDown: (_view, event) => {
        if (mentionSuggestions.length > 0) {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setMentionIndex(i => Math.min(i + 1, mentionSuggestions.length - 1));
            return true;
          }
          if (event.key === 'ArrowUp') {
            event.preventDefault();
            setMentionIndex(i => Math.max(i - 1, 0));
            return true;
          }
          if (event.key === 'Tab' || (event.key === 'Enter' && !event.shiftKey)) {
            event.preventDefault();
            const picked = mentionSuggestions[mentionIndex];
            if (picked) insertMention(picked);
            return true;
          }
          if (event.key === 'Escape') {
            setMentionQuery(null);
            return true;
          }
        }
        if (event.key === 'Enter' && !event.shiftKey && mentionSuggestions.length === 0) {
          event.preventDefault();
          void handleSend();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: e }) => {
      const text = e.getText();
      setContent(text);
      // Detect @mention
      const atMatch = text.match(/@(\w*)$/);
      setMentionQuery(atMatch ? atMatch[1]! : null);
      setMentionIndex(0);
    },
  });

  const insertMention = useCallback((filePath: string) => {
    if (!editor) return;
    const text = editor.getText();
    const atIdx = text.lastIndexOf('@');
    // Replace @query with @filename
    const { from } = editor.state.selection;
    editor.chain()
      .deleteRange({ from: from - (text.length - atIdx), to: from })
      .insertContent(`@${filePath} `)
      .run();
    setMentionQuery(null);
  }, [editor]);

  const handleSend = async () => {
    if (!content.trim() && attachments.length === 0) return;
    const msgContent = content.trim();
    const stagingSelections = buildStagingSelections(msgContent, allFilePaths, attachments);
    editor?.commands.clearContent();
    setContent('');
    setAttachments([]);
    await agent.sendMessage(agentId, msgContent, stagingSelections);
  };

  const handleAttachClick = async () => {
    // Trigger file picker via Electron dialog
    const filePath = await window.nexusApi.openFilePicker();
    if (filePath) {
      setProcessingAttachment(true);
      const processed = await attachment.process(filePath);
      setAttachments(prev => [...prev, processed]);
      setProcessingAttachment(false);
    }
  };

  return (
    <div className="border-t border-surface-border bg-surface-panel">
      {/* Attachment previews */}
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 px-3 pt-2">
          {attachments.map(a => (
            <AttachmentPill key={a.id} attachment={a}
              onRemove={() => {
                setAttachments(prev => prev.filter(x => x.id !== a.id));
                void attachment.delete(a.id);
              }}
            />
          ))}
        </div>
      )}

      {/* Model selector */}
      <div className="flex items-center justify-between px-3 pt-2">
        <ModelSelectorDropdown agentId={agentId} />
        <span className="text-xs text-fg-tertiary">Shift+Enter for new line</span>
      </div>

      {/* Editor + drop zone */}
      <div
        {...getRootProps()}
        className={cn(
          'mx-3 mb-3 mt-1 rounded-xl border bg-surface-card transition-colors',
          isDragActive ? 'border-accent-primary bg-accent-primary/10' : 'border-surface-border',
        )}
      >
        <input {...getInputProps()} />
        {isDragActive && (
          <div className="flex items-center justify-center py-6 text-sm text-accent-primary">
            Drop files to attach
          </div>
        )}
        {!isDragActive && (
          <>
            <EditorContent editor={editor} />
            {mentionSuggestions.length > 0 && (
              <MentionSuggestionList
                suggestions={mentionSuggestions}
                selectedIndex={mentionIndex}
                onSelect={insertMention}
              />
            )}
          </>
        )}
      </div>

      {/* Send / stop row */}
      <div className="flex items-center justify-end gap-2 px-3 pb-3">
        <button onClick={handleAttachClick} disabled={processingAttachment}
          className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-fg-tertiary hover:text-fg-primary hover:bg-surface-hover">
          <Paperclip size={15} />
          <span className="text-xs">{processingAttachment ? 'Processing…' : 'Attach'}</span>
        </button>
        {isStreaming ? (
          <button onClick={onCancel}
            className="flex items-center gap-1.5 rounded-lg bg-surface-hover px-3 py-1.5 text-sm text-fg-primary hover:bg-surface-border">
            <Square size={14} />Stop
          </button>
        ) : (
          <button onClick={() => void handleSend()} disabled={!content.trim() && attachments.length === 0}
            className="flex items-center gap-1.5 rounded-lg bg-accent-primary px-3 py-1.5 text-sm text-white disabled:opacity-40">
            <Send size={14} />Send
          </button>
        )}
      </div>
    </div>
  );
}

function AttachmentPill({ attachment: a, onRemove }: { attachment: ProcessedAttachment; onRemove: () => void }) {
  return (
    <div className="flex items-center gap-1.5 rounded-full bg-surface-card border border-surface-border px-2.5 py-1 text-xs text-fg-secondary">
      {a.type === 'image' ? <Image size={11} /> : <FileText size={11} />}
      <span className="max-w-[120px] truncate">{a.originalName}</span>
      <button onClick={onRemove} className="text-fg-tertiary hover:text-fg-primary ml-0.5">
        <X size={10} />
      </button>
    </div>
  );
}

// Helpers
async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',')[1]!);
    reader.readAsDataURL(file);
  });
}

function collectPaths(nodes: { path: string; isDirectory: boolean; children?: typeof nodes }[], out: string[]): void {
  for (const n of nodes) {
    if (!n.isDirectory) out.push(n.path);
    if (n.children) collectPaths(n.children, out);
  }
}

function buildStagingSelections(
  content: string,
  allFilePaths: string[],
  attachments: ProcessedAttachment[],
): import('@nexus/shared-types').StagingSelection[] {
  const selections: import('@nexus/shared-types').StagingSelection[] = [];

  // @mention files
  const mentions = [...content.matchAll(/@([^\s]+)/g)].map(m => m[1]!);
  for (const mention of mentions) {
    const match = allFilePaths.find(p => p.endsWith(mention) || p.includes(mention));
    if (match) {
      selections.push({ type: 'file', filePath: match, content: '' });
    }
  }

  // Attachment extracted text
  for (const a of attachments) {
    selections.push({
      type: 'attachment',
      attachmentId: a.id,
      fileName: a.originalName,
      extractedText: a.extractedText,
    } as import('@nexus/shared-types').StagingSelection);
  }

  return selections;
}
```

---

## Phase 9: Meeting Minutes UI Panel

### 9.1 — Create `apps/desktop/src/ui/screens/meeting/meeting-panel.tsx`

```tsx
/**
 * MeetingPanel — full-screen panel for:
 *   1. Paste / upload transcript
 *   2. Choose template (Enterprise, Standup, Decision Log, Custom)
 *   3. Generate → shows loading with animated agent status
 *   4. Display structured output with action items table
 *   5. Export as Markdown or DOCX
 */
import { useState } from 'react';
import { ClipboardList, Zap, FileDown, ChevronRight } from 'lucide-react';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton.js';
import { ActionItemsTable } from './action-items-table.js';
import { TemplateSelector } from './template-selector.js';
import { TranscriptInput } from './transcript-input.js';
import { AgentProgressIndicator } from './agent-progress-indicator.js';
import type { MeetingMinutesResult } from '@nexus/shared-types';

type Template = 'enterprise' | 'standup' | 'decision-log' | 'custom';

export function MeetingPanel() {
  const [transcript, setTranscript] = useState('');
  const [template, setTemplate] = useState<Template>('enterprise');
  const [customTemplate, setCustomTemplate] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState<MeetingMinutesResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { meeting } = useKartonProcedure();
  const allMinutes = useKartonState(s => s.meetingMinutes);

  const handleGenerate = async () => {
    if (!transcript.trim()) return;
    setIsGenerating(true);
    setError(null);
    try {
      const { jobId } = await meeting.generateMinutes({
        id: crypto.randomUUID(),
        transcriptText: transcript,
        templateType: template,
        customTemplate: template === 'custom' ? customTemplate : undefined,
      });

      // Poll for result (simple polling — WebSocket upgrade optional)
      let attempts = 0;
      const poll = setInterval(async () => {
        attempts++;
        const r = await meeting.getResult(jobId);
        if (r) {
          setResult(r);
          setIsGenerating(false);
          clearInterval(poll);
        } else if (attempts > 120) {
          setError('Generation timed out. Please try again.');
          setIsGenerating(false);
          clearInterval(poll);
        }
      }, 2000);
    } catch (err) {
      setError((err as Error).message);
      setIsGenerating(false);
    }
  };

  const handleExportMarkdown = async () => {
    if (!result) return;
    const md = await meeting.exportMarkdown(result.id);
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${result.title.replace(/\s+/g, '_')}_minutes.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full overflow-hidden">
      {/* Left: Input + configuration */}
      <div className="flex w-96 flex-col border-r border-surface-border bg-surface-panel">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-surface-border">
          <ClipboardList size={16} className="text-accent-primary" />
          <h2 className="text-sm font-semibold">Meeting Minutes</h2>
        </div>

        <div className="flex flex-col gap-4 overflow-y-auto p-4">
          <TemplateSelector selected={template} onChange={setTemplate}
            customTemplate={customTemplate} onCustomTemplateChange={setCustomTemplate} />

          <TranscriptInput value={transcript} onChange={setTranscript} />

          <button
            onClick={() => void handleGenerate()}
            disabled={isGenerating || !transcript.trim()}
            className="flex items-center justify-center gap-2 rounded-lg bg-accent-primary px-4 py-2.5
                       text-sm font-medium text-white disabled:opacity-40 hover:bg-accent-primary/90"
          >
            <Zap size={15} />
            {isGenerating ? 'Generating…' : 'Generate Minutes'}
          </button>

          {error && (
            <p className="rounded-lg bg-accent-danger/10 border border-accent-danger/30 px-3 py-2
                          text-xs text-accent-danger">{error}</p>
          )}

          {/* Past results list */}
          {allMinutes.length > 0 && (
            <section>
              <p className="text-xs text-fg-tertiary mb-2">Past meetings</p>
              {allMinutes.slice().reverse().map(m => (
                <button key={m.id} onClick={() => setResult(m)}
                  className="flex items-center justify-between w-full rounded-lg px-3 py-2
                             hover:bg-surface-hover text-left gap-2">
                  <div>
                    <p className="text-xs font-medium text-fg-primary truncate">{m.title}</p>
                    <p className="text-xs text-fg-tertiary">{m.date}</p>
                  </div>
                  <ChevronRight size={12} className="text-fg-tertiary" />
                </button>
              ))}
            </section>
          )}
        </div>
      </div>

      {/* Right: Result */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {isGenerating && (
          <AgentProgressIndicator
            stages={[
              'Parsing transcript segments…',
              'Identifying speakers & decisions…',
              'Extracting action items…',
              'Composing executive summary…',
              'Enforcing 5-7 action item constraint…',
              'Finalising minutes…',
            ]}
          />
        )}

        {!isGenerating && result && (
          <div className="flex flex-col h-full overflow-y-auto p-6 gap-6">
            {/* Header */}
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-xl font-semibold text-fg-primary">{result.title}</h1>
                <p className="text-sm text-fg-secondary mt-0.5">
                  {result.date} · {result.attendees.join(', ')}
                </p>
              </div>
              <button onClick={() => void handleExportMarkdown()}
                className="flex items-center gap-1.5 rounded-lg border border-surface-border
                           px-3 py-1.5 text-xs text-fg-secondary hover:text-fg-primary hover:bg-surface-hover">
                <FileDown size={13} />Export MD
              </button>
            </div>

            {/* Executive summary */}
            <section>
              <h3 className="text-xs font-semibold text-fg-tertiary uppercase tracking-wider mb-2">
                Executive Summary
              </h3>
              <p className="text-sm text-fg-primary leading-relaxed">{result.executiveSummary}</p>
            </section>

            {/* Key decisions */}
            <section>
              <h3 className="text-xs font-semibold text-fg-tertiary uppercase tracking-wider mb-2">
                Key Decisions
              </h3>
              <ul className="space-y-1">
                {result.keyDecisions.map((d, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-fg-primary">
                    <span className="text-accent-primary mt-0.5 shrink-0">✓</span>
                    {d}
                  </li>
                ))}
              </ul>
            </section>

            {/* Action items table — 5-7 items */}
            <section>
              <h3 className="text-xs font-semibold text-fg-tertiary uppercase tracking-wider mb-2">
                Action Items ({result.actionItems.length})
              </h3>
              <ActionItemsTable items={result.actionItems} />
            </section>

            {/* Next steps */}
            <section>
              <h3 className="text-xs font-semibold text-fg-tertiary uppercase tracking-wider mb-2">
                Next Steps
              </h3>
              <p className="text-sm text-fg-primary leading-relaxed">{result.nextSteps}</p>
            </section>
          </div>
        )}

        {!isGenerating && !result && (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center p-8">
            <ClipboardList size={40} className="text-fg-tertiary" />
            <p className="text-sm text-fg-secondary">
              Paste your meeting transcript on the left and click Generate.
            </p>
            <p className="text-xs text-fg-tertiary max-w-sm">
              The agent will extract exactly 5–7 action items with owners, priorities,
              and an executive summary — regardless of transcript length.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
```

### 9.2 — Create `apps/desktop/src/ui/screens/meeting/action-items-table.tsx`

```tsx
import type { ActionItem } from '@nexus/shared-types';
import { cn } from '../../lib/utils.js';

const PRIORITY_STYLES = {
  high:   'bg-accent-danger/10 text-accent-danger border-accent-danger/30',
  medium: 'bg-accent-warning/10 text-accent-warning border-accent-warning/30',
  low:    'bg-accent-success/10 text-accent-success border-accent-success/30',
};

export function ActionItemsTable({ items }: { items: ActionItem[] }) {
  return (
    <div className="rounded-xl border border-surface-border overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-surface-card border-b border-surface-border">
          <tr>
            {['Owner', 'Action', 'Priority', 'Deadline'].map(h => (
              <th key={h} className="px-3 py-2 text-left text-xs font-medium text-fg-tertiary">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item, i) => (
            <tr key={i} className={cn('border-b border-surface-border last:border-0',
              i % 2 === 0 ? 'bg-surface' : 'bg-surface-panel')}>
              <td className="px-3 py-2.5 text-fg-primary font-medium whitespace-nowrap">{item.owner}</td>
              <td className="px-3 py-2.5 text-fg-secondary">{item.action}</td>
              <td className="px-3 py-2.5">
                <span className={cn('inline-flex rounded-full border px-2 py-0.5 text-xs font-medium capitalize',
                  PRIORITY_STYLES[item.priority])}>
                  {item.priority}
                </span>
              </td>
              <td className="px-3 py-2.5 text-fg-tertiary whitespace-nowrap font-mono text-xs">
                {item.deadline ?? 'TBD'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

---

## Phase 10: Workspace Rules Editor

### 10.1 — Create `apps/desktop/src/ui/screens/settings/rules-editor.tsx`

```tsx
/**
 * RulesEditor — slide-in overlay for managing workspace rules.
 * 
 * Each rule has: title, content (markdown), scope (global/workspace/agent), enabled toggle.
 * Editing the content of a rule shows a live preview of what gets injected.
 */
import { useEffect, useState } from 'react';
import { X, Plus, Trash2, ToggleLeft, ToggleRight, Globe, FolderOpen } from 'lucide-react';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton.js';
import type { WorkspaceRule } from '@nexus/shared-types';
import { cn } from '../../lib/utils.js';

export function RulesEditor() {
  const { rules: rulesApi } = useKartonProcedure();
  const workspaceMounts = useKartonState(s => s.workspaceMounts);
  const [rulesList, setRulesList] = useState<WorkspaceRule[]>([]);
  const [selected, setSelected] = useState<WorkspaceRule | null>(null);
  const [draftContent, setDraftContent] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void rulesApi.list().then(setRulesList);
  }, []);

  const handleCreate = async () => {
    const newRule = await rulesApi.create({
      workspacePath: workspaceMounts[0]?.rootPath ?? '',
      title: 'New Rule',
      content: '# Rule\n\nDescribe the rule here.',
      scope: 'workspace',
      enabled: true,
    });
    setRulesList(prev => [...prev, newRule]);
    setSelected(newRule);
    setDraftContent(newRule.content);
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    await rulesApi.update(selected.id, { content: draftContent });
    setRulesList(prev => prev.map(r => r.id === selected.id ? { ...r, content: draftContent } : r));
    setSaving(false);
  };

  const handleToggle = async (rule: WorkspaceRule) => {
    await rulesApi.update(rule.id, { enabled: !rule.enabled });
    setRulesList(prev => prev.map(r => r.id === rule.id ? { ...r, enabled: !r.enabled } : r));
  };

  const handleDelete = async (ruleId: string) => {
    await rulesApi.delete(ruleId);
    setRulesList(prev => prev.filter(r => r.id !== ruleId));
    if (selected?.id === ruleId) setSelected(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="absolute inset-0 bg-black/60" onClick={() => {/* close */}} />

      <div className="relative ml-auto flex h-full w-[700px] flex-col bg-surface shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-surface-border px-5 py-3">
          <h2 className="text-base font-semibold">Workspace Rules</h2>
          <button className="text-fg-tertiary hover:text-fg-primary">
            <X size={18} />
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Rules list */}
          <div className="flex w-56 flex-col border-r border-surface-border bg-surface-panel">
            <button onClick={() => void handleCreate()}
              className="flex items-center gap-2 border-b border-surface-border px-3 py-2.5
                         text-xs text-fg-secondary hover:text-fg-primary hover:bg-surface-hover">
              <Plus size={13} />Add Rule
            </button>
            <div className="flex-1 overflow-y-auto">
              {rulesList.map(rule => (
                <div key={rule.id}
                  className={cn(
                    'group flex cursor-pointer items-center gap-2 px-3 py-2.5 hover:bg-surface-hover',
                    selected?.id === rule.id && 'bg-surface-card',
                  )}
                  onClick={() => { setSelected(rule); setDraftContent(rule.content); }}
                >
                  {rule.scope === 'global'
                    ? <Globe size={12} className="text-accent-teal shrink-0" />
                    : <FolderOpen size={12} className="text-accent-primary shrink-0" />}
                  <span className={cn('flex-1 truncate text-xs', !rule.enabled && 'opacity-40')}>
                    {rule.title}
                  </span>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
                    <button onClick={e => { e.stopPropagation(); void handleToggle(rule); }}
                      className="text-fg-tertiary hover:text-fg-primary">
                      {rule.enabled ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
                    </button>
                    <button onClick={e => { e.stopPropagation(); void handleDelete(rule.id); }}
                      className="text-fg-tertiary hover:text-accent-danger">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-surface-border p-3">
              <p className="text-xs text-fg-tertiary">
                Rules are injected into every agent prompt. Create a <code className="font-mono">.nexusrules</code> file
                in your workspace root for version-controlled rules.
              </p>
            </div>
          </div>

          {/* Rule editor */}
          {selected ? (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="flex items-center justify-between border-b border-surface-border px-4 py-2">
                <input
                  defaultValue={selected.title}
                  onBlur={e => void rulesApi.update(selected.id, { title: e.target.value })}
                  className="bg-transparent text-sm font-medium text-fg-primary outline-none"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={selected.scope}
                    onChange={e => void rulesApi.update(selected.id, { scope: e.target.value as WorkspaceRule['scope'] })}
                    className="rounded bg-surface-card px-2 py-1 text-xs text-fg-secondary border border-surface-border"
                  >
                    <option value="global">Global</option>
                    <option value="workspace">Workspace</option>
                    <option value="agent">Agent</option>
                  </select>
                  <button onClick={() => void handleSave()} disabled={saving}
                    className="rounded-lg bg-accent-primary px-3 py-1 text-xs text-white disabled:opacity-40">
                    {saving ? 'Saving…' : 'Save'}
                  </button>
                </div>
              </div>
              <textarea
                value={draftContent}
                onChange={e => setDraftContent(e.target.value)}
                className="flex-1 resize-none bg-transparent p-4 font-mono text-xs
                           text-fg-primary outline-none leading-relaxed"
                placeholder="Write your rule in plain text or markdown. It will be injected verbatim."
              />
              <div className="border-t border-surface-border bg-surface-panel px-4 py-2">
                <p className="text-xs text-fg-tertiary">
                  Preview: this rule will be wrapped in <code className="font-mono">&lt;workspace_rules&gt;</code> and injected into every agent system prompt.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center text-sm text-fg-tertiary">
              Select a rule to edit, or create a new one.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
```

---

## Phase 11: Cross-Platform Build — Windows + macOS

### 11.1 — Update `apps/desktop/forge.config.ts`

```typescript
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerDMG } from '@electron-forge/maker-dmg';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';  // Windows .exe installer
import { MakerZIP } from '@electron-forge/maker-zip';
import { AutoUnpackNativesPlugin } from '@electron-forge/plugin-auto-unpack-natives';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.join(__dirname, 'assets');

const config: ForgeConfig = {
  packagerConfig: {
    asar: true,
    derefSymlinks: true,
    name: 'NexusDesk',
    executableName: process.platform === 'win32' ? 'NexusDesk' : 'nexusdesk',
    appBundleId: 'com.nexusdesk.app',
    appCategoryType: 'public.app-category.productivity',
    ...(existsSync(path.join(assetsDir, 'icon.icns'))
      ? { icon: path.join(assetsDir, 'icon') }
      : {}),
    // macOS code signing (CI: set APPLE_SIGNING_IDENTITY env var)
    ...(process.env.APPLE_SIGNING_IDENTITY
      ? { osxSign: { identity: process.env.APPLE_SIGNING_IDENTITY } }
      : {}),
    // macOS notarization (CI: set APPLE_ID, APPLE_ID_PASSWORD, APPLE_TEAM_ID)
    ...(process.env.APPLE_ID && process.env.APPLE_ID_PASSWORD && process.env.APPLE_TEAM_ID
      ? {
          osxNotarize: {
            appleId: process.env.APPLE_ID,
            appleIdPassword: process.env.APPLE_ID_PASSWORD,
            teamId: process.env.APPLE_TEAM_ID,
          },
        }
      : {}),
    // Exclude source files from production bundle
    ignore: [
      /^\/src(\\/|$)/,
      /^\/scripts(\\/|$)/,
      /^\/forge\.config\.ts$/,
      /^\/vite\.ui\.config\.ts$/,
      /^\/tsconfig.*\.json$/,
    ],
  },
  rebuildConfig: {},
  makers: [
    // macOS: .dmg
    ...(process.platform === 'darwin' && existsSync(path.join(assetsDir, 'icon.icns'))
      ? [new MakerDMG({
          background: existsSync(path.join(assetsDir, 'dmg-background.png'))
            ? path.join(assetsDir, 'dmg-background.png') : undefined,
          icon: path.join(assetsDir, 'icon.icns'),
          iconSize: 80,
        })]
      : []),

    // Windows: Squirrel installer (.exe + auto-update)
    ...(process.platform === 'win32' || process.env.BUILD_WINDOWS
      ? [new MakerSquirrel({
          name: 'NexusDesk',
          authors: 'NexusDesk Team',
          description: 'Enterprise AI Desktop Assistant',
          // Windows code signing — set these in CI secrets
          ...(process.env.WINDOWS_CERT_FILE
            ? {
                certificateFile: process.env.WINDOWS_CERT_FILE,
                certificatePassword: process.env.WINDOWS_CERT_PASSWORD,
              }
            : {}),
        })]
      : []),

    // ZIP for all platforms (fallback / CI artifact)
    new MakerZIP({}, ['darwin', 'win32']),
  ],
  plugins: [new AutoUnpackNativesPlugin({})],
};

export default config;
```

### 11.2 — GitHub Actions CI — `.github/workflows/build.yml`

```yaml
name: Build NexusDesk

on:
  push:
    tags: ['v*']
  pull_request:
    branches: [main]

jobs:
  # ─── macOS build ──────────────────────────────────────────────
  build-mac:
    runs-on: macos-14        # Apple Silicon runner
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: '10' }
      - uses: actions/setup-node@v4
        with: { node-version: '20', cache: 'pnpm' }

      - run: pnpm install --frozen-lockfile
      - run: pnpm --filter nexusdesk run build:deps
      - run: pnpm --filter nexusdesk run build
      - run: pnpm --filter nexusdesk run rebuild-native
      - run: pnpm --filter nexusdesk run make
        env:
          APPLE_SIGNING_IDENTITY: ${{ secrets.APPLE_SIGNING_IDENTITY }}
          APPLE_ID: ${{ secrets.APPLE_ID }}
          APPLE_ID_PASSWORD: ${{ secrets.APPLE_ID_PASSWORD }}
          APPLE_TEAM_ID: ${{ secrets.APPLE_TEAM_ID }}

      - uses: actions/upload-artifact@v4
        with:
          name: nexusdesk-mac
          path: apps/desktop/out/make/**/*.dmg

  # ─── Windows build ─────────────────────────────────────────────
  build-windows:
    runs-on: windows-latest   # Required for better-sqlite3 + node-pty native compilation
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: '10' }
      - uses: actions/setup-node@v4
        with: { node-version: '20', cache: 'pnpm' }

      # Windows needs build tools for native modules
      - run: npm install -g windows-build-tools --vs2022
        shell: pwsh

      - run: pnpm install --frozen-lockfile
      - run: pnpm --filter nexusdesk run build:deps
      - run: pnpm --filter nexusdesk run build
      - run: pnpm --filter nexusdesk run rebuild-native
      - run: pnpm --filter nexusdesk run make
        env:
          WINDOWS_CERT_FILE: ${{ secrets.WINDOWS_CERT_FILE }}
          WINDOWS_CERT_PASSWORD: ${{ secrets.WINDOWS_CERT_PASSWORD }}

      - uses: actions/upload-artifact@v4
        with:
          name: nexusdesk-windows
          path: apps/desktop/out/make/squirrel.windows/**/*.exe
```

---

## Phase 12: Preload Bridge (IPC security)

### 12.1 — Create `apps/desktop/src/preload/preload.ts`

```typescript
/**
 * Electron preload script — exposes safe APIs to the renderer via contextBridge.
 * The Karton MessagePort bridge is set up here (port from trove-web preload).
 * 
 * Also exposes nexusApi for Electron-specific actions (file picker, native menu).
 */
import { contextBridge, ipcRenderer } from 'electron';

// Karton MessagePort bridge — identical to trove-web preload
contextBridge.exposeInMainWorld('kartonPort', {
  requestPort: () => ipcRenderer.invoke('karton:requestPort'),
});

// NexusDesk-specific APIs
contextBridge.exposeInMainWorld('nexusApi', {
  openFilePicker: () =>
    ipcRenderer.invoke('nexus:openFilePicker') as Promise<string | null>,

  openFolderPicker: () =>
    ipcRenderer.invoke('nexus:openFolderPicker') as Promise<string | null>,

  showSaveDialog: (defaultName: string) =>
    ipcRenderer.invoke('nexus:showSaveDialog', defaultName) as Promise<string | null>,

  openExternal: (url: string) =>
    ipcRenderer.invoke('nexus:openExternal', url) as Promise<void>,

  platform: process.platform,
});
```

---

## Phase 13: Context Agent Persona System

### 13.1 — Extend `apps/desktop/src/backend/services/agent-manager-service.ts`

> **Reference:** Port from `trove-web/apps/desktop/src/backend/services/agent-manager-service.ts`, then add context agent support.

Add these methods to the `AgentManagerService` class:

```typescript
// Add inside AgentManagerService:

private contextAgents = new Map<string, ContextAgent>();

createContextAgent(workspacePath: string, role: ContextAgent['role']): string {
  const id = randomUUID();
  const ROLE_PERSONAS: Record<ContextAgent['role'], string> = {
    read: `You are a Read Agent for this workspace. Your job is to deeply understand the files and structures in this workspace and answer questions about them accurately. You have persistent memory of what the user has explored. Proactively suggest related files or context the user might be missing.`,
    compose: `You are a Compose Agent for this workspace. Your job is to help the user write, draft, and refine content — whether that's documents, emails, code comments, or reports. You remember the user's writing style and preferences from past sessions.`,
    meeting: `You are a Meeting Agent. You help process, summarize, and extract action items from meeting transcripts. You remember past meetings in this workspace and can reference decisions made previously.`,
    custom: `You are a custom assistant for this workspace. Follow the instructions in your system prompt precisely.`,
  };

  const agent: ContextAgent = {
    id,
    workspacePath,
    name: `${role.charAt(0).toUpperCase() + role.slice(1)} Agent`,
    role,
    systemPrompt: ROLE_PERSONAS[role]!,
    memory: {
      workspacePath,
      summary: '',
      queryStyles: [],
      frequentFiles: [],
      lastUpdated: 0,
    },
    isActive: true,
  };

  this.contextAgents.set(id, agent);

  this.kartonService.setState(draft => {
    draft.contextAgents[id] = agent;
  });

  return id;
}

updateContextAgentPrompt(agentId: string, systemPrompt: string): void {
  const agent = this.contextAgents.get(agentId);
  if (!agent) return;
  agent.systemPrompt = systemPrompt;
  this.kartonService.setState(draft => {
    if (draft.contextAgents[agentId]) {
      draft.contextAgents[agentId]!.systemPrompt = systemPrompt;
    }
  });
}

// Inject context agent persona into every LLM call for that workspace
buildContextAgentSystemBlock(workspacePath: string, memory: WorkspaceMemory | null): string {
  const agents = [...this.contextAgents.values()]
    .filter(a => a.workspacePath === workspacePath && a.isActive);
  if (agents.length === 0) return '';

  const agentBlocks = agents.map(a => {
    const memBlock = memory
      ? `\nYour memory of this workspace:\n- Summary: ${memory.summary}\n- Frequent files: ${memory.frequentFiles.slice(0, 5).join(', ')}\n- User's typical query patterns: ${memory.queryStyles.join(', ')}`
      : '';
    return `<context_agent role="${a.role}">\n${a.systemPrompt}${memBlock}\n</context_agent>`;
  });

  return `<context_agents>\n${agentBlocks.join('\n')}\n</context_agents>`;
}
```

---

## Phase 14: Interactive UI — Memory Status + Agent Progress

### 14.1 — `apps/desktop/src/ui/screens/workspace/memory-status-dot.tsx`

```tsx
import { BrainCircuit } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export function MemoryStatusDot({ lastUpdated }: { lastUpdated: number }) {
  const ageMs = Date.now() - lastUpdated;
  const isStale = ageMs > 24 * 60 * 60 * 1000; // > 1 day

  return (
    <div
      title={`Memory last updated ${formatDistanceToNow(lastUpdated)} ago`}
      className={`h-2 w-2 rounded-full shrink-0 ${isStale ? 'bg-accent-warning' : 'bg-accent-teal'}`}
    />
  );
}
```

### 14.2 — `apps/desktop/src/ui/screens/meeting/agent-progress-indicator.tsx`

```tsx
import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2 } from 'lucide-react';

export function AgentProgressIndicator({ stages }: { stages: string[] }) {
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setStageIdx(i => (i < stages.length - 1 ? i + 1 : i));
    }, 3500);
    return () => clearInterval(interval);
  }, [stages.length]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-8">
      <Loader2 size={32} className="text-accent-primary animate-spin" />
      <div className="flex flex-col items-center gap-2">
        <AnimatePresence mode="wait">
          <motion.p
            key={stageIdx}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3 }}
            className="text-sm font-medium text-fg-primary text-center"
          >
            {stages[stageIdx]}
          </motion.p>
        </AnimatePresence>
        <div className="flex gap-1 mt-2">
          {stages.map((_, i) => (
            <div key={i}
              className={`h-1 w-5 rounded-full transition-colors ${i <= stageIdx ? 'bg-accent-primary' : 'bg-surface-border'}`}
            />
          ))}
        </div>
      </div>
      <p className="text-xs text-fg-tertiary max-w-xs text-center">
        The agent is processing your transcript segment by segment, then composing the final minutes.
      </p>
    </div>
  );
}
```

---

## Phase 15: Settings Panel with Provider Config

### 15.1 — `apps/desktop/src/ui/screens/settings/settings-panel.tsx`

> **Reference:** Model provider config UI mirrors `trove-web/apps/desktop/src/ui/screens/settings/` exactly. Copy all components, then add these NexusDesk panels:

```tsx
// New panels to add inside the settings screen (alongside the existing provider config):

// 1. Memory Settings panel
// Shows: enablePersistentMemory toggle, memoryRetentionDays slider,
//        per-workspace memory viewer (workspaceMemories map)

// 2. Agent Settings panel
// Shows: enableContextAgents toggle, default role selector,
//        per-agent system prompt editor

// 3. Attachment Settings panel
// Shows: attachmentMaxMB slider, list of supported file types

// 4. Meeting Agent Settings panel
// Shows: meetingMinutesModel selector (can differ from chat model),
//        defaultTemplate selector
```

---

## Phase 16: Final Wiring — Karton State Shape

### 16.1 — `apps/desktop/src/backend/services/karton-service.ts`

> **Reference:** Copy `trove-web/apps/desktop/src/backend/services/karton-service.ts` verbatim.
> The `defaultNexusDeskState` must extend `defaultTroveWebState`:

```typescript
import { defaultTroveWebState } from '@nexus/shared-types';
import type { NexusDeskState } from '@nexus/shared-types';

export const defaultNexusDeskState: NexusDeskState = {
  ...defaultTroveWebState,
  contextAgents: {},
  workspaceMemories: {},
  workspaceRules: [],
  meetingMinutes: [],
  attachments: {},
  ui: {
    ...defaultTroveWebState.ui,
    activePanel: 'chat',
    rulesEditorOpen: false,
    meetingPanelOpen: false,
  },
};
```

---

## Phase 17: Developer Scripts

### 17.1 — `apps/desktop/scripts/wait-and-launch.mjs`

```javascript
// Waits for Vite dev server + tsc watch, then launches Electron.
// Identical to trove-web/apps/desktop/scripts/wait-and-launch.mjs — copy verbatim.
```

### 17.2 — `apps/desktop/scripts/build-dmg-deps.mjs`

```javascript
// macOS DMG asset build helper — identical to trove-web equivalent.
```

### 17.3 — Root dev bootstrap

```bash
# CURSOR COMMAND — First-time setup:
pnpm install
pnpm --filter nexusdesk run build:deps

# Development (runs main + renderer + Electron simultaneously):
cd apps/desktop && pnpm dev:full

# Build for current platform:
pnpm --filter nexusdesk run make

# Build Windows from macOS (requires Wine or CI):
BUILD_WINDOWS=true pnpm --filter nexusdesk run make
```

---

## Phase 18: Windows-Specific Fixes

### 18.1 — Path separators (from trove_v1 Windows bug fixes)

> **Reference:** `trove_v1/trove_bug_fixes.md` documents the `\` vs `/` regex bug in RIAF on Windows.

In `packages/waif/src/workspace-scanner.ts`, ensure all path operations use `path.sep` instead of hardcoded `/`:

```typescript
// WRONG (breaks on Windows):
const relativePath = fullPath.replace(workspaceRoot + '/', '');

// CORRECT:
import path from 'path';
const relativePath = path.relative(workspaceRoot, fullPath);
```

### 18.2 — Native module rebuild on Windows

```bash
# CURSOR COMMAND — After npm install on Windows:
cd apps/desktop
npm run rebuild-native
# This recompiles better-sqlite3 and node-pty for the current Electron ABI
```

### 18.3 — Windows title bar

```tsx
// apps/desktop/src/ui/screens/title-bar/title-bar.tsx
// On Windows: show custom minimize/maximize/close buttons (no traffic lights)
// On macOS: show traffic lights, custom drag region only

import { useKartonState } from '../../hooks/use-karton.js';

export function TitleBar() {
  const platform = window.nexusApi.platform;

  return (
    <div
      className="h-9 flex items-center select-none shrink-0 border-b border-surface-border bg-surface-panel"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      {platform === 'win32' && (
        <div style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          className="ml-auto flex">
          <WindowsTrafficLights />
        </div>
      )}
      {platform === 'darwin' && (
        <div className="w-20" /> // macOS traffic lights space
      )}
      <span className="mx-auto text-xs text-fg-tertiary font-medium">NexusDesk</span>
    </div>
  );
}
```

---

## Phase 19: Application Icons & Assets

```bash
# CURSOR COMMAND — Generate icons from a 1024×1024 source PNG:
# Install icon generator:
pnpm add -Dw @electron-forge/cli

# macOS .icns:
mkdir -p apps/desktop/assets
# Generate manually or use iconutil on macOS:
# mkdir icon.iconset && copy scaled versions, then:
iconutil -c icns icon.iconset -o apps/desktop/assets/icon.icns

# Windows .ico (use ImageMagick):
magick convert apps/desktop/assets/icon.png \
  -resize 256x256 -resize 128x128 -resize 64x64 -resize 48x48 \
  -resize 32x32 -resize 16x16 apps/desktop/assets/icon.ico
```

---

## Phase 20: Testing Strategy

### 20.1 — Key unit tests to write

```
packages/waif/src/__tests__/
  workspace-memory-service.test.ts    — record events, extract styles, update memory
  riaf-service.test.ts                — indexing + FTS search (ported from trove-web)

packages/attachment-processor/src/__tests__/
  attachment-processor.test.ts        — DOCX extraction, PDF text, PPTX slides

packages/meeting-agent/src/__tests__/
  meeting-agent.test.ts               — validates 5-7 action items constraint,
                                        template selection, chunk splitting

apps/desktop/src/backend/services/__tests__/
  rules-engine-service.test.ts        — CRUD, scope filtering, .nexusrules watch
  workspace-memory-backend-service.test.ts — event recording + memory refresh
```

### 20.2 — Smoke test checklist

Run this after every major change:

```
□ Open app → workspace panel visible
□ Add workspace → file tree populates
□ Type message → @mention dropdown appears for file paths
□ Drag PDF onto chat → attachment pill appears
□ Send message with attachment → LLM receives extracted text
□ Switch model from Anthropic → OpenAI → response works
□ Open Rules Editor → create rule → toggle it → verify it appears in agent system prompt
□ Open Meeting panel → paste transcript → generate → result shows 5-7 action items
□ Export meeting as Markdown → file downloads
□ Context agent memory dot → green (< 24h), amber (> 24h)
□ Close + reopen app → workspace memory persists
□ On Windows: title bar close/minimize/maximize work
□ On macOS: traffic lights functional
```

---

## Dependency Graph (build order)

```
Phase 1  → Monorepo bootstrap + package.json files
Phase 2  → @nexus/karton (copy) + @nexus/shared-types (new types)
Phase 3  → @nexus/llm-gateway (copy + extend)
Phase 3  → @nexus/agent-core (copy)
Phase 4  → @nexus/waif (riaf copy + WorkspaceMemoryService)
Phase 5  → @nexus/attachment-processor (new)
Phase 6  → @nexus/meeting-agent (new)
Phase 7  → apps/desktop/src/backend/* (all services + main.ts)
Phase 8  → apps/desktop/src/ui/* (React shell + all screens)
Phase 11 → forge.config.ts + GitHub Actions
Phase 12 → preload.ts
Phase 17 → scripts + dev commands
Phase 18 → Windows-specific fixes
Phase 19 → Icons + assets
Phase 20 → Tests
```

---

## Reference Files (cross-repo)

| This file | Ported from | Changes |
|-----------|-------------|---------|
| `packages/karton/` | `trove-web/packages/karton/` | @trove → @nexus |
| `packages/llm-gateway/` | `trove-web/packages/llm-gateway/` | @trove → @nexus |
| `packages/agent-core/` | `trove-web/packages/agent-core/` | @trove → @nexus + onMessageSent hook |
| `packages/waif/src/riaf-service.ts` | `trove-web/packages/riaf/src/riaf-service.ts` | Namespace rename |
| `packages/waif/src/workspace-memory-service.ts` | **NEW** | Persistent cross-session memory |
| `packages/attachment-processor/` | **NEW** | Mammoth + pdfjs-dist + JSZip |
| `packages/meeting-agent/` | **NEW** | Two-stage MeetingMinutesAgent |
| `apps/desktop/src/backend/main.ts` | `trove-web/.../main.ts` | +4 new service registrations |
| `apps/desktop/src/backend/services/rules-engine-service.ts` | **NEW** | SQLite rules + .nexusrules watcher |
| `apps/desktop/src/ui/screens/workspace/workspace-panel.tsx` | `trove-web/.../sidebar.tsx` | Multi-workspace + context agents |
| `apps/desktop/src/ui/screens/chat/chat-input-panel.tsx` | `trove-web/.../chat-input.tsx` | +drag-drop +attachments |
| `apps/desktop/src/ui/screens/meeting/meeting-panel.tsx` | **NEW** | Meeting minutes full panel |
| `apps/desktop/src/ui/screens/settings/rules-editor.tsx` | **NEW** | Rules CRUD overlay |
| `forge.config.ts` | `trove-web/apps/desktop/forge.config.ts` | +MakerSquirrel (Windows) |
| `.github/workflows/build.yml` | **NEW** | Mac + Windows CI |

---

## Quick-Reference Commands

```bash
# Install everything
pnpm install

# Build all packages
pnpm build

# Dev mode (Mac/Linux)
cd apps/desktop && pnpm dev:full

# Dev mode (Windows — PowerShell)
cd apps/desktop; pnpm dev:main  # terminal 1
cd apps/desktop; pnpm dev:renderer  # terminal 2
cd apps/desktop; pnpm dev:app  # terminal 3 (after first two are ready)

# Rebuild native modules (run after pnpm install or node version change)
cd apps/desktop && pnpm rebuild-native

# Package for current platform
pnpm --filter nexusdesk make

# Type-check everything
pnpm typecheck

# Run all tests
pnpm test
```
