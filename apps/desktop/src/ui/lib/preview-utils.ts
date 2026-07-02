import type {
  AgentDeliverySummary,
  WorkspacePreviewBootstrapState,
} from '@nexus/shared-types';

/** Merge workspace bootstrap with agent delivery progress for the preview panel. */
export function mergePreviewBootstrapState(
  mountBootstrap?: WorkspacePreviewBootstrapState,
  delivery?: AgentDeliverySummary | null,
): WorkspacePreviewBootstrapState | undefined {
  const deliveryPhase =
    delivery?.previewPhase ??
    (delivery?.previewReady ? 'ready' : delivery?.bootstrapError ? 'failed' : undefined);

  if (deliveryPhase) {
    return {
      phase: deliveryPhase,
      statusMessage: delivery?.previewStatusMessage,
      error: delivery?.bootstrapError,
      previewUrl: delivery?.previewReady ? delivery.previewUrl : undefined,
    };
  }

  if (mountBootstrap && mountBootstrap.phase !== 'idle') {
    return mountBootstrap;
  }

  return mountBootstrap;
}

export function previewBootstrapBlocksLoad(
  bootstrap?: WorkspacePreviewBootstrapState,
  delivery?: AgentDeliverySummary | null,
): boolean {
  if (
    bootstrap &&
    bootstrap.phase !== 'ready' &&
    bootstrap.phase !== 'idle' &&
    bootstrap.phase !== 'failed'
  ) {
    return true;
  }
  // Block while delivery has a target URL but has not confirmed the server is live.
  if (delivery?.previewUrl && !delivery.previewReady) {
    return true;
  }
  return false;
}

/** URL safe to pass to the webview — only when bootstrap/delivery reports ready. */
export function resolveReadyPreviewUrl(opts: {
  bootstrap?: WorkspacePreviewBootstrapState;
  delivery?: AgentDeliverySummary | null;
}): string {
  const { bootstrap, delivery } = opts;
  if (previewBootstrapBlocksLoad(bootstrap, delivery)) {
    return '';
  }
  if (bootstrap?.phase === 'ready' && bootstrap.previewUrl) {
    return bootstrap.previewUrl;
  }
  if (delivery?.previewReady && delivery.previewUrl) {
    return delivery.previewUrl;
  }
  return '';
}

/** True when a webview has navigated to the preview origin (not about:blank). */
export function previewUrlsMatch(loaded: string, target: string): boolean {
  if (!loaded || loaded === 'about:blank') return false;
  try {
    const a = new URL(loaded);
    const b = new URL(target);
    return a.origin === b.origin;
  } catch {
    return false;
  }
}
