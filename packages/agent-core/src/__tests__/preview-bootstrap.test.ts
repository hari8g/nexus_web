import { describe, expect, it, vi } from 'vitest';
import { inferDefaultPreviewUrl } from '../preview-bootstrap.js';

describe('preview-bootstrap', () => {
  it('defaults to localhost:3000 for generic node projects', () => {
    expect(
      inferDefaultPreviewUrl({
        workspaceRoot: '/proj',
        lastScannedAt: 0,
        languageStack: ['typescript'],
        frameworks: [],
        packageManagers: ['npm'],
        buildCommands: [
          { command: 'npm run start', purpose: 'start', confidence: 'high', source: 'pkg' },
        ],
        testCommands: [],
        lintCommands: [],
        typecheckCommands: [],
        projectPurpose: null,
        architectureSummary: null,
        fileCount: 1,
        totalLoc: 1,
        isStale: false,
      }),
    ).toBe('http://localhost:3000');
  });

  it('uses vite default port when vite is detected', () => {
    expect(
      inferDefaultPreviewUrl({
        workspaceRoot: '/proj',
        lastScannedAt: 0,
        languageStack: ['typescript'],
        frameworks: [{ name: 'vite', version: '5', confidence: 'high' }],
        packageManagers: ['npm'],
        buildCommands: [
          { command: 'npm run dev', purpose: 'start', confidence: 'high', source: 'pkg' },
        ],
        testCommands: [],
        lintCommands: [],
        typecheckCommands: [],
        projectPurpose: null,
        architectureSummary: null,
        fileCount: 1,
        totalLoc: 1,
        isStale: false,
      }),
    ).toBe('http://localhost:5173');
  });
});

describe('AgentDeliveryService bootstrap', () => {
  it('runs install then start and opens preview', async () => {
    const { AgentDeliveryService } = await import('../agent-delivery.js');
    const runSyncCommand = vi.fn().mockResolvedValue({ exitCode: 0, output: 'ok' });
    const runPersistentCommand = vi.fn().mockResolvedValue(undefined);
    const openPreview = vi.fn().mockResolvedValue(true);
    const probePreviewUrl = vi
      .fn()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);

    const profile = {
      workspaceRoot: '/proj',
      lastScannedAt: 0,
      languageStack: ['javascript'],
      frameworks: [],
      packageManagers: ['npm'],
      buildCommands: [
        {
          command: 'npm run start',
          purpose: 'start' as const,
          confidence: 'high' as const,
          source: 'pkg',
        },
      ],
      testCommands: [],
      lintCommands: [],
      typecheckCommands: [],
      projectPurpose: null,
      architectureSummary: null,
      fileCount: 1,
      totalLoc: 1,
      isStale: false,
    };

    const service = new AgentDeliveryService({
      getWorkspaceProfile: async () => profile,
      preview: {
        probePreviewUrl,
        openPreview,
        tryOpenFromTerminalOutput: vi.fn(),
        getActivePreviewUrl: vi.fn(),
      },
      terminal: {
        persistentTerminalExists: vi.fn().mockReturnValue(false),
        listPersistentTerminalIds: vi.fn().mockReturnValue([]),
        createPersistentTerminal: vi.fn().mockResolvedValue('term-1'),
        runPersistentCommand,
        runSyncCommand,
      },
    });

    await service.bootstrapPreview('thread-bootstrap');

    expect(runSyncCommand).toHaveBeenCalledWith('npm install', '/proj');
    expect(runPersistentCommand).toHaveBeenCalledWith('term-1', 'npm run start');
    expect(openPreview).toHaveBeenCalledWith('http://localhost:3000');
    const delivery = service.getDelivery('thread-bootstrap');
    expect(delivery?.previewPhase).toBe('ready');
    expect(delivery?.previewReady).toBe(true);
  });
});
