# NexusDesk

Enterprise AI desktop assistant — Electron + React 19 + Karton IPC + SQLite.

See `NEXUSDESK_IMPLEMENTATION_PLAN.md` for architecture and implementation notes.

## Quick start

```bash
pnpm install
pnpm --filter nexusdesk run build:deps
cd apps/desktop && pnpm dev:full
```

## Project structure

```
apps/desktop/          Electron shell (main + renderer)
packages/
  karton/              IPC MessagePort framework
  shared-types/        Karton contract + NexusDesk types
  llm-gateway/         OpenAI + Anthropic streaming
  agent-core/          Agent loop + tools
  waif/                Workspace indexer + persistent memory
  attachment-processor/  PDF/DOCX/PPTX/image parsing
  meeting-agent/       Meeting minutes extraction
```

## NexusDesk features

- **Persistent workspace memory** — query patterns and file frequency per workspace
- **Context agents** — read/compose/meeting/custom personas per workspace
- **Workspace rules** — SQLite rules + `.nexusrules` file watcher
- **Rich attachments** — drag-drop / file picker with text extraction
- **Meeting minutes** — Settings → Meeting Minutes panel (5–7 action items enforced)
- **Cross-platform packaging** — DMG (macOS) + Squirrel (Windows) via Electron Forge

## Packaging

Generate branded icons (macOS required for `.icns`):

```bash
pnpm --filter nexusdesk generate:assets
pnpm --filter nexusdesk run make
```
