import fs from 'fs/promises';
import path from 'path';
import { app } from 'electron';

const MAX_RECENT = 12;

export class RecentWorkspacesStore {
  private filePath: string;

  constructor() {
    this.filePath = path.join(app.getPath('userData'), 'recent-workspaces.json');
  }

  async load(): Promise<string[]> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((entry): entry is string => typeof entry === 'string');
    } catch {
      return [];
    }
  }

  async add(rootPath: string): Promise<string[]> {
    const normalized = path.resolve(rootPath);
    const existing = await this.load();
    const next = [normalized, ...existing.filter((p) => path.resolve(p) !== normalized)].slice(
      0,
      MAX_RECENT,
    );
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    await fs.writeFile(this.filePath, JSON.stringify(next, null, 2), 'utf8');
    return next;
  }
}
