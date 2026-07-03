import type {
  AgentDeliveryStatus,
  AgentDeliverySummary,
  BuiltinToolCallParams,
  TerminalResolveReason,
  WorkspaceProfile,
} from '@nexus/shared-types';
import { removeAnsiEscapeCodes } from './string-utils.js';
import {
  DEV_SERVER_COMMAND_PATTERN,
  isDevServerCommand,
  isLongRunningTerminalCommand,
  isPackageInstallCommand,
  SERVER_READY_OUTPUT_PATTERN,
  terminalCommandLooksSuccessful,
} from './prompts.js';
import { buildDeliveryNextStepsMessage } from './agent-delivery-next-steps.js';
import { extractPreviewUrl } from './preview-url-utils.js';
import { localhostCurlLooksSuccessful } from './preview-probe.js';
import {
  canBootstrapPreview,
  inferDefaultPreviewUrl,
  suggestedInstallCommand,
  suggestedStartCommand,
} from './preview-bootstrap.js';

export type TerminalToolParams =
  | BuiltinToolCallParams['run_command']
  | BuiltinToolCallParams['run_persistent_command'];

export type TerminalToolResult = {
  result: string;
  resolveReason: TerminalResolveReason;
  autoPersistentTerminalId?: string;
};

export type WorkspacePreviewAdapter = {
  probePreviewUrl: (url: string, timeoutMs?: number) => Promise<boolean>;
  openPreview: (url: string) => Promise<boolean>;
  tryOpenFromTerminalOutput: (output: string, command?: string) => Promise<boolean>;
  getActivePreviewUrl: () => string | undefined;
};

export type PtyRestartAdapter = {
  persistentTerminalExists: (id: string) => boolean;
  listPersistentTerminalIds: () => string[];
  createPersistentTerminal: (cwd?: string | null) => Promise<string>;
  runPersistentCommand: (terminalId: string, command: string) => Promise<void>;
  /** One-shot command (e.g. npm install) in the workspace directory. */
  runSyncCommand?: (
    command: string,
    cwd?: string | null,
  ) => Promise<{ exitCode: number; output: string }>;
  shouldRunInstall?: (cwd: string | null) => Promise<boolean>;
};

export type AgentDeliveryDeps = {
  getWorkspaceProfile?: () => WorkspaceProfile | null | Promise<WorkspaceProfile | null>;
  preview?: WorkspacePreviewAdapter;
  terminal?: PtyRestartAdapter;
  onNotify?: (message: string, level: 'info' | 'warning') => void;
  onChange?: (delivery: AgentDeliverySummary | null) => void;
};

const isLocalhostCurlCommand = (command: string): boolean =>
  /\b(curl|wget|httpie|httpx)\b/i.test(command) &&
  /\b(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)\b/i.test(command);

const isBuildOrCompileCommand = (command: string): boolean =>
  isLongRunningTerminalCommand(command) && !isDevServerCommand(command);

const commandSucceeded = (
  command: string,
  output: string,
  resolveReason: TerminalResolveReason,
): boolean => {
  if (resolveReason.type === 'server_ready') return true;
  if (resolveReason.type === 'timeout' && resolveReason.reason === 'snapshot') return true;
  if (resolveReason.type === 'done' && resolveReason.exitCode === 0) {
    return terminalCommandLooksSuccessful(command, output, resolveReason.exitCode);
  }
  return false;
};

const shortCommandLabel = (command: string): string => {
  const trimmed = command.trim();
  if (trimmed.length <= 64) return trimmed;
  return `${trimmed.slice(0, 61)}...`;
};

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export class AgentDeliveryService {
  private deliveryByThread = new Map<string, AgentDeliverySummary>();
  private bootstrapInProgress = new Set<string>();
  private deps: AgentDeliveryDeps;

  constructor(deps: AgentDeliveryDeps = {}) {
    this.deps = deps;
  }

  setOnChange(handler: AgentDeliveryDeps['onChange']): void {
    this.deps.onChange = handler;
  }

  getDelivery(threadId: string): AgentDeliverySummary | null {
    return this.deliveryByThread.get(threadId) ?? null;
  }

  clearDelivery(threadId: string): void {
    if (this.deliveryByThread.delete(threadId)) {
      this.deps.onChange?.(null);
    }
  }

  private mergeDelivery(
    threadId: string,
    patch: Partial<AgentDeliverySummary> & { status: AgentDeliveryStatus },
  ): AgentDeliverySummary {
    const prev = this.deliveryByThread.get(threadId);
    const next: AgentDeliverySummary = {
      status: patch.status,
      buildCommand: patch.buildCommand ?? prev?.buildCommand,
      serverCommand: patch.serverCommand ?? prev?.serverCommand,
      previewUrl: patch.previewUrl ?? prev?.previewUrl,
      buildLabel: patch.buildLabel ?? prev?.buildLabel,
      serverLabel: patch.serverLabel ?? prev?.serverLabel,
      previewOpenedInEditor: patch.previewOpenedInEditor ?? prev?.previewOpenedInEditor ?? false,
      previewReady: patch.previewReady ?? prev?.previewReady ?? false,
      previewPhase: patch.previewPhase ?? prev?.previewPhase,
      previewStatusMessage: patch.previewStatusMessage ?? prev?.previewStatusMessage,
      bootstrapError: patch.bootstrapError ?? prev?.bootstrapError,
      persistentTerminalId: patch.persistentTerminalId ?? prev?.persistentTerminalId,
      pendingDiffCount: patch.pendingDiffCount ?? prev?.pendingDiffCount,
      filesChanged: patch.filesChanged ?? prev?.filesChanged,
    };
    this.deliveryByThread.set(threadId, next);
    this.deps.onChange?.(next);
    return next;
  }

  private async suggestedServerCommand(): Promise<string | undefined> {
    const profile = await this.deps.getWorkspaceProfile?.();
    const fromProfile = suggestedStartCommand(profile ?? null);
    if (fromProfile) return fromProfile;
    const pm = profile?.packageManagers[0] ?? 'npm';
    for (const name of ['dev', 'start', 'serve', 'server']) {
      const candidate = `${pm} run ${name}`;
      if (DEV_SERVER_COMMAND_PATTERN.test(candidate)) return candidate;
    }
    return undefined;
  }

  /** Run install → dev server → probe → open preview after code changes. */
  async bootstrapPreview(threadId: string): Promise<void> {
    if (this.bootstrapInProgress.has(threadId)) return;

    const existing = this.deliveryByThread.get(threadId);
    if (existing?.previewReady) return;

    const profile = (await this.deps.getWorkspaceProfile?.()) ?? null;
    if (!canBootstrapPreview(profile)) {
      this.deps.onNotify?.(
        'No dev-server script found in this workspace. Add a "start" script to package.json.',
        'warning',
      );
      return;
    }

    const startCmd = suggestedStartCommand(profile)!;
    const installCmd = suggestedInstallCommand(profile);
    const previewUrl = existing?.previewUrl ?? inferDefaultPreviewUrl(profile);
    const cwd = profile?.workspaceRoot ?? null;

    this.bootstrapInProgress.add(threadId);
    try {
      const probe = this.deps.preview?.probePreviewUrl;
      if (probe && (await probe(previewUrl))) {
        this.mergeDelivery(threadId, {
          status: existing?.status ?? 'server_running',
          previewUrl,
          previewPhase: 'probing',
          previewStatusMessage: 'Dev server already running — opening preview…',
          serverCommand: existing?.serverCommand ?? startCmd,
          serverLabel: existing?.serverLabel ?? shortCommandLabel(startCmd),
        });
        await this.ensurePreviewLive(threadId);
        return;
      }

      const terminal = this.deps.terminal;
      if (!terminal) {
        this.mergeDelivery(threadId, {
          status: 'build_succeeded',
          previewPhase: 'failed',
          previewStatusMessage: 'Terminal sandbox unavailable',
          previewUrl,
        });
        return;
      }

      if (installCmd && terminal.runSyncCommand) {
        const needsInstall = this.deps.terminal?.shouldRunInstall
          ? await this.deps.terminal.shouldRunInstall(cwd)
          : true;
        if (needsInstall) {
        this.mergeDelivery(threadId, {
          status: 'build_succeeded',
          previewPhase: 'installing',
          previewStatusMessage: `Running ${installCmd} in sandbox…`,
          previewUrl,
          buildCommand: installCmd,
          buildLabel: shortCommandLabel(installCmd),
          serverCommand: startCmd,
          serverLabel: shortCommandLabel(startCmd),
        });
        this.deps.onNotify?.(`Installing dependencies (${installCmd})…`, 'info');

        const installResult = await terminal.runSyncCommand(installCmd, cwd);
        if (installResult.exitCode !== 0) {
          const tail = installResult.output.slice(-600);
          this.mergeDelivery(threadId, {
            status: 'build_succeeded',
            previewPhase: 'failed',
            previewStatusMessage: `${installCmd} failed — check agent terminal`,
            bootstrapError: tail,
            buildCommand: installCmd,
            buildLabel: shortCommandLabel(installCmd),
            previewUrl,
            serverCommand: startCmd,
            serverLabel: shortCommandLabel(startCmd),
          });
          this.deps.onNotify?.(
            `${installCmd} failed. The agent will retry and fix errors.`,
            'warning',
          );
          return;
        }
        }
      }

      this.mergeDelivery(threadId, {
        status: 'build_succeeded',
        previewPhase: 'starting',
        previewStatusMessage: `Starting ${startCmd}…`,
        previewUrl,
        buildCommand: installCmd,
        buildLabel: installCmd ? shortCommandLabel(installCmd) : undefined,
        serverCommand: startCmd,
        serverLabel: shortCommandLabel(startCmd),
      });
      this.deps.onNotify?.(`Starting dev server (${startCmd})…`, 'info');

      const terminalId = await this.restartDevServer(
        startCmd,
        existing?.persistentTerminalId,
        cwd,
      );

      this.mergeDelivery(threadId, {
        status: 'server_running',
        previewPhase: 'probing',
        previewStatusMessage: `Waiting for ${previewUrl}…`,
        previewUrl,
        persistentTerminalId: terminalId,
        serverCommand: startCmd,
        serverLabel: shortCommandLabel(startCmd),
      });

      const reachable = await this.waitForPreviewUrl(previewUrl, 60_000);
      if (!reachable) {
        this.mergeDelivery(threadId, {
          status: 'server_running',
          previewPhase: 'failed',
          previewStatusMessage: `${previewUrl} not responding — check agent terminal`,
          previewUrl,
        });
        this.deps.onNotify?.(
          `${previewUrl} is not responding. Check the Nexus Agent terminal for errors.`,
          'warning',
        );
        return;
      }

      await this.openPreviewInEditor(previewUrl);
      this.mergeDelivery(threadId, {
        status: 'verified',
        previewPhase: 'ready',
        previewStatusMessage: 'Live preview ready',
        previewReady: true,
        previewOpenedInEditor: true,
        previewUrl,
      });
    } finally {
      this.bootstrapInProgress.delete(threadId);
    }
  }

  private async waitForPreviewUrl(url: string, maxWaitMs: number): Promise<boolean> {
    const probe = this.deps.preview?.probePreviewUrl;
    if (!probe) return false;

    const deadline = Date.now() + maxWaitMs;
    while (Date.now() < deadline) {
      if (await probe(url, 2_000)) return true;
      await sleep(750);
    }
    return false;
  }

  private async resolvePersistentTerminalId(
    existingId?: string,
    cwd?: string | null,
  ): Promise<string> {
    const terminal = this.deps.terminal;
    if (!terminal) throw new Error('Terminal adapter not configured');

    if (existingId && terminal.persistentTerminalExists(existingId)) {
      return existingId;
    }
    const ids = terminal.listPersistentTerminalIds();
    if (ids.length > 0) return ids[0]!;
    return terminal.createPersistentTerminal(cwd ?? null);
  }

  private async restartDevServer(
    serverCommand: string,
    persistentTerminalId?: string,
    cwd?: string | null,
  ): Promise<string> {
    const terminal = this.deps.terminal;
    if (!terminal) throw new Error('Terminal adapter not configured');

    const terminalId = await this.resolvePersistentTerminalId(persistentTerminalId, cwd);
    this.deps.onNotify?.('Starting dev server in Nexus Agent terminal…', 'info');
    await terminal.runPersistentCommand(terminalId, serverCommand);
    return terminalId;
  }

  private async openPreviewInEditor(url: string): Promise<boolean> {
    const openPreview = this.deps.preview?.openPreview;
    if (!openPreview) return false;

    const opened = await openPreview(url);
    if (!opened) {
      this.deps.onNotify?.(
        `Could not open ${url} in the workspace browser. Use "Open in editor" from the delivery card.`,
        'warning',
      );
    }
    return opened;
  }

  async ensurePreviewLive(
    threadId: string,
  ): Promise<{ opened: boolean; restartedServer: boolean }> {
    let delivery = this.deliveryByThread.get(threadId);
    if (!delivery?.previewUrl && !this.bootstrapInProgress.has(threadId)) {
      await this.bootstrapPreview(threadId);
      delivery = this.deliveryByThread.get(threadId);
    }
    if (!delivery?.previewUrl) {
      return { opened: false, restartedServer: false };
    }

    const url = delivery.previewUrl;
    let restartedServer = false;
    const probe = this.deps.preview?.probePreviewUrl;
    let reachable = probe ? await probe(url) : false;

    if (!reachable && delivery.serverCommand && this.deps.terminal) {
      const terminalId = await this.restartDevServer(
        delivery.serverCommand,
        delivery.persistentTerminalId,
        (await this.deps.getWorkspaceProfile?.())?.workspaceRoot ?? null,
      );
      restartedServer = true;
      this.mergeDelivery(threadId, {
        status: delivery.status,
        persistentTerminalId: terminalId,
        serverCommand: delivery.serverCommand,
        serverLabel: delivery.serverLabel,
        previewUrl: url,
      });
      reachable = await this.waitForPreviewUrl(url, 45_000);
    }

    if (!reachable) {
      this.deps.onNotify?.(
        `${url} is not responding yet. Check the Nexus Agent terminal — the dev server runs there.`,
        'warning',
      );
      return { opened: false, restartedServer };
    }

    const opened = await this.openPreviewInEditor(url);
    this.mergeDelivery(threadId, {
      status: delivery.status === 'build_succeeded' ? 'verified' : delivery.status,
      previewUrl: url,
      previewReady: true,
      previewOpenedInEditor: opened || delivery.previewOpenedInEditor,
      persistentTerminalId: delivery.persistentTerminalId,
      serverCommand: delivery.serverCommand,
      serverLabel: delivery.serverLabel,
    });
    if (opened && restartedServer) {
      this.deps.onNotify?.(
        `Dev server restarted in Nexus Agent terminal — opened ${url}.`,
        'info',
      );
    } else if (restartedServer) {
      this.deps.onNotify?.(`Dev server restarted — ${url} is responding.`, 'info');
    }
    return { opened, restartedServer };
  }

  handleLiveTerminalOutput(threadId: string, command: string, output: string): void {
    if (!command.trim() || !output.trim()) return;

    const isDev = isDevServerCommand(command);
    const isCurl = isLocalhostCurlCommand(command);
    if (!isDev && !isCurl) return;

    if (
      isDev &&
      !SERVER_READY_OUTPUT_PATTERN.test(output) &&
      !/(?:localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0):\d{2,5}/i.test(output)
    ) {
      return;
    }

    const delivery = this.deliveryByThread.get(threadId);
    const previewUrl = extractPreviewUrl(output, command);
    if (!previewUrl) return;

    const tryOpen = this.deps.preview?.tryOpenFromTerminalOutput;

    if (delivery?.previewOpenedInEditor && tryOpen) {
      void tryOpen(output, command);
      return;
    }

    const mergeBase = {
      status: (isCurl ? 'verified' : 'server_running') as AgentDeliveryStatus,
      serverCommand: isDev ? command : delivery?.serverCommand,
      serverLabel: isDev ? shortCommandLabel(command) : delivery?.serverLabel,
      previewUrl,
      persistentTerminalId: delivery?.persistentTerminalId,
    };

    this.mergeDelivery(threadId, {
      ...mergeBase,
      previewOpenedInEditor: delivery?.previewOpenedInEditor ?? false,
    });

    if (tryOpen) {
      void tryOpen(output, command).then((opened) => {
        if (!opened) return;
        this.mergeDelivery(threadId, {
          ...mergeBase,
          previewUrl: this.deps.preview?.getActivePreviewUrl() ?? previewUrl,
          previewOpenedInEditor: true,
        });
        if (isDev) {
          this.deps.onNotify?.(`Dev server ready — opened ${previewUrl} in the editor.`, 'info');
        }
      });
    }
  }

  async handleTerminalToolResult(
    threadId: string,
    toolName: 'run_command' | 'run_persistent_command',
    params: TerminalToolParams,
    result: TerminalToolResult,
  ): Promise<void> {
    const command = 'command' in params ? params.command : '';
    const { resolveReason, result: rawOutput, autoPersistentTerminalId } = result;
    const persistentFromParams =
      toolName === 'run_persistent_command'
        ? (params as BuiltinToolCallParams['run_persistent_command']).persistentTerminalId
        : autoPersistentTerminalId;
    const plainOutput = removeAnsiEscapeCodes(rawOutput);
    if (!commandSucceeded(command, plainOutput, resolveReason)) return;

    const url = extractPreviewUrl(plainOutput, command);

    if (
      isLocalhostCurlCommand(command) &&
      resolveReason.type === 'done' &&
      localhostCurlLooksSuccessful(plainOutput, resolveReason.exitCode)
    ) {
      const previewUrl =
        url ?? extractPreviewUrl(plainOutput, command) ?? extractPreviewUrl(command);
      const prev = this.deliveryByThread.get(threadId);
      const serverCommand = prev?.serverCommand ?? (await this.suggestedServerCommand());

      const probe = this.deps.preview?.probePreviewUrl;
      const htmlReady = previewUrl && probe ? await probe(previewUrl) : false;

      if (!htmlReady) {
        this.mergeDelivery(threadId, {
          status: 'server_running',
          previewUrl,
          serverCommand,
          serverLabel: prev?.serverLabel,
          previewPhase: 'probing',
          previewStatusMessage: previewUrl
            ? `${previewUrl} returned no HTML yet — starting dev server…`
            : 'Could not detect preview URL from curl',
          persistentTerminalId: prev?.persistentTerminalId ?? persistentFromParams,
        });
        if (previewUrl) {
          void this.bootstrapPreview(threadId);
        }
        return;
      }

      this.mergeDelivery(threadId, {
        status: 'verified',
        previewUrl,
        serverCommand,
        serverLabel: prev?.serverLabel,
        previewPhase: 'ready',
        previewStatusMessage: 'Live preview ready',
        persistentTerminalId: prev?.persistentTerminalId ?? persistentFromParams,
      });
      if (previewUrl) {
        void this.ensurePreviewLive(threadId);
      }
      return;
    }

    if (isDevServerCommand(command) || toolName === 'run_persistent_command') {
      this.mergeDelivery(threadId, {
        status: 'server_running',
        serverCommand: command,
        serverLabel: shortCommandLabel(command),
        previewUrl: url,
        persistentTerminalId: persistentFromParams,
      });
      if (url) {
        void this.ensurePreviewLive(threadId);
      }
      return;
    }

    if (isPackageInstallCommand(command) && resolveReason.type === 'done') {
      const serverCommand = await this.suggestedServerCommand();
      this.mergeDelivery(threadId, {
        status: 'build_succeeded',
        buildCommand: command,
        buildLabel: shortCommandLabel(command),
        serverCommand,
        serverLabel: serverCommand ? shortCommandLabel(serverCommand) : undefined,
      });
      return;
    }

    if (isBuildOrCompileCommand(command) && resolveReason.type === 'done') {
      const serverCommand = await this.suggestedServerCommand();
      this.mergeDelivery(threadId, {
        status: 'build_succeeded',
        buildCommand: command,
        buildLabel: shortCommandLabel(command),
        serverCommand,
        serverLabel: serverCommand ? shortCommandLabel(serverCommand) : undefined,
        previewUrl: url,
      });
    }
  }

  finalizeDelivery(threadId: string): void {
    const delivery = this.deliveryByThread.get(threadId);
    if (!delivery?.previewUrl) return;
    void this.ensurePreviewLive(threadId);
  }

  setPendingDiffs(threadId: string, pendingDiffCount: number, filesChanged: string[]): void {
    const prev = this.deliveryByThread.get(threadId);
    const next: AgentDeliverySummary = {
      status: prev?.status ?? 'build_succeeded',
      buildCommand: prev?.buildCommand,
      serverCommand: prev?.serverCommand,
      previewUrl: prev?.previewUrl,
      buildLabel: prev?.buildLabel,
      serverLabel: prev?.serverLabel,
      previewOpenedInEditor: prev?.previewOpenedInEditor ?? false,
      previewReady: prev?.previewReady ?? false,
      previewPhase: prev?.previewPhase,
      previewStatusMessage: prev?.previewStatusMessage,
      bootstrapError: prev?.bootstrapError,
      persistentTerminalId: prev?.persistentTerminalId,
      pendingDiffCount,
      filesChanged,
    };
    this.deliveryByThread.set(threadId, next);
    this.deps.onChange?.(next);
  }

  clearPendingDiffs(threadId: string, filePath?: string): void {
    const prev = this.deliveryByThread.get(threadId);
    if (!prev) return;
    if (!filePath) {
      this.setPendingDiffs(threadId, 0, []);
      return;
    }
    const filesChanged = (prev.filesChanged ?? []).filter((f) => f !== filePath);
    this.setPendingDiffs(threadId, filesChanged.length, filesChanged);
  }

  getNextStepsMessage(threadId: string): string | null {
    const delivery = this.deliveryByThread.get(threadId);
    if (!delivery?.previewUrl && !delivery?.pendingDiffCount) {
      return null;
    }
    return buildDeliveryNextStepsMessage(delivery);
  }
}

export { buildDeliveryNextStepsMessage };
