import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { promises as fs } from 'fs';
import { join } from 'path';
import { REPO_INTEL_PROFILE_STALE_MS } from '@nexus/shared-types';
import { detectCommands } from './command-detector.js';
import { buildChunksForWorkspace, extractSymbolsFromFile, supportsSymbolExtraction, } from './code-chunker.js';
import { hashWorkspaceRoot, RiafDatabase } from './riaf-db.js';
import { scanWorkspace } from './workspace-scanner.js';
const ARCH_SUMMARY_SYSTEM_PROMPT = `You are a software architect. Given scan data about a codebase, write a concise 2-4 sentence architecture summary describing the project's structure, main components, and technology patterns. Output plain text only, no markdown.`;
const PURPOSE_SUMMARY_SYSTEM_PROMPT = `You are a software analyst. Given scan data about a codebase, write a concise 1-2 sentence description of what this project does and its primary purpose. Output plain text only, no markdown.`;
const buildScanContext = (scan, commands, workspaceRoot) => {
    const topFiles = scan.fileMeta
        .filter((f) => f.language)
        .slice(0, 30)
        .map((f) => f.filePath);
    return JSON.stringify({
        workspaceRoot,
        languages: scan.languages,
        frameworks: scan.frameworks.map((f) => f.name),
        packageManagers: scan.packageManagers,
        fileCount: scan.fileCount,
        totalLoc: scan.totalLoc,
        buildCommands: commands.buildCommands.slice(0, 3).map((c) => c.command),
        testCommands: commands.testCommands.slice(0, 3).map((c) => c.command),
        sampleFiles: topFiles,
    }, null, 2);
};
export class RiafService {
    db;
    onProgress;
    summaryGenerator;
    memoryFilePath;
    scanInProgress = new Map();
    cachedUserMemory = null;
    constructor(dbPath, onProgress, options) {
        this.db = new RiafDatabase(dbPath);
        this.onProgress = onProgress;
        this.summaryGenerator = options?.summaryGenerator;
        this.memoryFilePath = options?.memoryFilePath;
        if (this.memoryFilePath) {
            this._loadUserMemory().catch((err) => console.error('[Riaf] Memory load failed:', err));
        }
    }
    teardown() {
        this.db.close();
    }
    async indexWorkspace(rootPath) {
        await this.refreshProfile(rootPath);
    }
    async getProfile(workspaceRoot) {
        const hash = hashWorkspaceRoot(workspaceRoot);
        const existing = this.db.getWorkspaceProfile(hash);
        if (existing) {
            const isExpired = Date.now() - existing.lastScannedAt > REPO_INTEL_PROFILE_STALE_MS;
            if (!existing.isStale && !isExpired) {
                await this._ensureChunksIndexed(workspaceRoot, hash);
                return existing;
            }
        }
        return this._ensureScan(workspaceRoot);
    }
    async refreshProfile(workspaceRoot) {
        const hash = hashWorkspaceRoot(workspaceRoot);
        this.db.markStale(hash);
        this.scanInProgress.delete(workspaceRoot);
        return this._ensureScan(workspaceRoot);
    }
    async getWorkspaceProfile(rootPath) {
        const hash = hashWorkspaceRoot(rootPath);
        return this.db.getWorkspaceProfile(hash);
    }
    async searchCodebase(rootPath, query, maxResults = 10) {
        const hash = hashWorkspaceRoot(rootPath);
        await this.getProfile(rootPath);
        const trimmed = query.trim();
        if (!trimmed)
            return [];
        return this.db.searchCodebase(hash, trimmed, maxResults);
    }
    async getChunkCount(workspaceRoot) {
        const hash = hashWorkspaceRoot(workspaceRoot);
        return this.db.getChunkCount(hash);
    }
    async getFileOutline(workspaceRoot, filePath) {
        const hash = hashWorkspaceRoot(workspaceRoot);
        await this.getProfile(workspaceRoot);
        return this.db.getFileOutline(hash, filePath);
    }
    async getSymbol(workspaceRoot, filePath, symbolName) {
        const hash = hashWorkspaceRoot(workspaceRoot);
        await this.getProfile(workspaceRoot);
        return this.db.getSymbol(hash, filePath, symbolName);
    }
    async searchSymbols(rootPath, query, maxResults = 15) {
        const hash = hashWorkspaceRoot(rootPath);
        await this.getProfile(rootPath);
        const trimmed = query.trim();
        if (!trimmed) {
            return [];
        }
        return this.db.searchSymbols(hash, trimmed, maxResults);
    }
    getUserMemory() {
        return this.cachedUserMemory;
    }
    async appendToUserMemory(text) {
        if (!this.memoryFilePath) {
            throw new Error('[Riaf] memoryFilePath not configured');
        }
        const trimmed = text.trim();
        if (!trimmed)
            return;
        const entry = `- ${trimmed}\n`;
        try {
            await fs.appendFile(this.memoryFilePath, entry, 'utf8');
        }
        catch (err) {
            if (err.code === 'ENOENT') {
                await fs.writeFile(this.memoryFilePath, entry, 'utf8');
            }
            else {
                throw err;
            }
        }
        const existing = this.cachedUserMemory ?? '';
        this.cachedUserMemory = (existing ? `${existing}\n` : '') + entry.trim();
    }
    async _ensureScan(workspaceRoot) {
        const inProgress = this.scanInProgress.get(workspaceRoot);
        if (inProgress)
            return inProgress;
        const promise = this._scanWorkspace(workspaceRoot);
        this.scanInProgress.set(workspaceRoot, promise);
        try {
            return await promise;
        }
        finally {
            this.scanInProgress.delete(workspaceRoot);
        }
    }
    async _scanWorkspace(workspaceRoot) {
        const hash = hashWorkspaceRoot(workspaceRoot);
        this.onProgress(workspaceRoot, { phase: 'scanning', filesIndexed: 0, totalFiles: 0 });
        const scan = scanWorkspace(workspaceRoot);
        const commands = detectCommands(workspaceRoot);
        let profile = {
            workspaceRoot,
            lastScannedAt: Date.now(),
            languageStack: scan.languages,
            frameworks: scan.frameworks,
            packageManagers: scan.packageManagers,
            buildCommands: [...commands.buildCommands, ...commands.startCommands],
            testCommands: commands.testCommands,
            lintCommands: commands.lintCommands,
            typecheckCommands: commands.typecheckCommands,
            projectPurpose: null,
            architectureSummary: null,
            fileCount: scan.fileCount,
            totalLoc: scan.totalLoc,
            isStale: false,
        };
        this.db.upsertWorkspaceProfile(hash, profile, scan.fileMeta);
        this.onProgress(workspaceRoot, {
            phase: 'chunking',
            filesIndexed: 0,
            totalFiles: scan.fileMeta.length,
        });
        const chunkStart = Date.now();
        const chunks = buildChunksForWorkspace(workspaceRoot, hash, scan.fileMeta);
        this.db.replaceChunks(hash, chunks);
        console.log(`[Riaf] Indexed ${chunks.length} chunks in ${Date.now() - chunkStart}ms`);
        this.onProgress(workspaceRoot, {
            phase: 'symbols',
            filesIndexed: scan.fileMeta.length,
            totalFiles: scan.fileMeta.length,
        });
        try {
            await this._indexSymbolsIncremental(workspaceRoot, hash, scan.fileMeta);
        }
        catch (err) {
            console.error('[Riaf] Symbol indexing failed:', err);
        }
        const existing = this.db.getWorkspaceProfile(hash);
        if (existing?.projectPurpose && existing?.architectureSummary) {
            profile = {
                ...profile,
                projectPurpose: existing.projectPurpose,
                architectureSummary: existing.architectureSummary,
            };
            this.onProgress(workspaceRoot, {
                phase: 'complete',
                filesIndexed: scan.fileMeta.length,
                totalFiles: scan.fileMeta.length,
            });
            return profile;
        }
        if (this.summaryGenerator) {
            try {
                const scanContext = buildScanContext(scan, commands, workspaceRoot);
                const [architectureSummary, projectPurpose] = await Promise.all([
                    this.summaryGenerator(ARCH_SUMMARY_SYSTEM_PROMPT, scanContext),
                    this.summaryGenerator(PURPOSE_SUMMARY_SYSTEM_PROMPT, scanContext),
                ]);
                if (architectureSummary || projectPurpose) {
                    this.db.updateSummaries(hash, projectPurpose, architectureSummary);
                    profile = { ...profile, projectPurpose, architectureSummary };
                }
            }
            catch (err) {
                console.error('[Riaf] LLM summary generation failed:', err);
            }
        }
        this.onProgress(workspaceRoot, {
            phase: 'complete',
            filesIndexed: scan.fileMeta.length,
            totalFiles: scan.fileMeta.length,
        });
        return profile;
    }
    async _ensureChunksIndexed(workspaceRoot, hash) {
        const chunkCount = this.db.getChunkCount(hash);
        const fileMeta = this.db.getFileMetadata(hash);
        if (chunkCount > 0) {
            if (fileMeta.length > 0) {
                try {
                    await this._indexSymbolsIncremental(workspaceRoot, hash, fileMeta);
                }
                catch (err) {
                    console.error('[Riaf] Symbol indexing failed:', err);
                }
            }
            return;
        }
        if (fileMeta.length > 0) {
            const chunkStart = Date.now();
            const chunks = buildChunksForWorkspace(workspaceRoot, hash, fileMeta);
            this.db.replaceChunks(hash, chunks);
            console.log(`[Riaf] Backfilled ${chunks.length} chunks in ${Date.now() - chunkStart}ms`);
            try {
                await this._indexSymbolsIncremental(workspaceRoot, hash, fileMeta);
            }
            catch (err) {
                console.error('[Riaf] Symbol indexing failed:', err);
            }
            return;
        }
        await this._ensureScan(workspaceRoot);
    }
    async _indexSymbolsIncremental(workspaceRoot, workspaceHash, fileMeta) {
        const storedHashes = this.db.getFileHashes(workspaceHash);
        let indexed = 0;
        for (const file of fileMeta) {
            if (!supportsSymbolExtraction(file.language)) {
                continue;
            }
            const absPath = join(workspaceRoot, file.filePath);
            let content;
            try {
                content = readFileSync(absPath, 'utf8');
            }
            catch {
                continue;
            }
            const currentHash = createHash('sha256').update(content).digest('hex').slice(0, 32);
            if (storedHashes.get(file.filePath) === currentHash) {
                continue;
            }
            const symbols = extractSymbolsFromFile(workspaceHash, file.filePath, content, file.language);
            this.db.replaceSymbolsForFile(workspaceHash, file.filePath, symbols);
            this.db.upsertFileHash(workspaceHash, file.filePath, currentHash);
            indexed += 1;
            this.onProgress(workspaceRoot, {
                phase: 'symbols',
                filesIndexed: indexed,
                totalFiles: fileMeta.length,
            });
        }
        if (indexed > 0) {
            console.log(`[Riaf] Indexed symbols for ${indexed} changed files`);
        }
    }
    async _loadUserMemory() {
        if (!this.memoryFilePath)
            return;
        try {
            const content = await fs.readFile(this.memoryFilePath, 'utf8');
            this.cachedUserMemory = content.trim() || null;
        }
        catch {
            this.cachedUserMemory = null;
        }
    }
}
//# sourceMappingURL=riaf-service.js.map