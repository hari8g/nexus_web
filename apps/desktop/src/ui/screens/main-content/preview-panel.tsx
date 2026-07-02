import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Spinner } from '../../components/ui/spinner';
import { useKartonProcedure } from '../../hooks/use-karton';
import { previewBootstrapBlocksLoad } from '../../lib/preview-utils';
import type { WorkspacePreviewBootstrapState } from '@nexus/shared-types';

type LoadState = 'idle' | 'loading' | 'live' | 'waiting' | 'error';

const INITIAL_RETRY_MS = 2_000;
const MAX_RETRY_MS = 15_000;

function retryDelayMs(failureCount: number): number {
  return Math.min(INITIAL_RETRY_MS * 1.5 ** failureCount, MAX_RETRY_MS);
}

export function PreviewPanel({
  mountKey,
  url,
  reloadToken,
  paused = false,
  bootstrap,
  onReload,
  onRegisterDevTools,
}: {
  mountKey: string;
  url: string;
  reloadToken: number;
  paused?: boolean;
  bootstrap?: WorkspacePreviewBootstrapState;
  onReload: () => void;
  onRegisterDevTools?: (openDevTools: () => void) => void;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const probeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadGenerationRef = useRef(0);
  const liveUrlRef = useRef<string | null>(null);
  const probeUrl = useKartonProcedure((p) => p.preview.probeUrl);
  const probeUrlRef = useRef(probeUrl);
  probeUrlRef.current = probeUrl;

  const [loadState, setLoadState] = useState<LoadState>('idle');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [iframeSrc, setIframeSrc] = useState<string | null>(null);

  const hasUrl = url.trim().length > 0;
  const bootstrapBlocksLoad = previewBootstrapBlocksLoad(bootstrap);
  const shouldLoadPreview = hasUrl && !bootstrapBlocksLoad;

  const clearProbeTimer = useCallback(() => {
    if (probeTimerRef.current) {
      clearTimeout(probeTimerRef.current);
      probeTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    onRegisterDevTools?.(() => {
      window.open(url, '_blank', 'noopener,noreferrer');
    });
    return () => onRegisterDevTools?.(() => {});
  }, [onRegisterDevTools, url]);

  useEffect(() => {
    clearProbeTimer();

    if (paused) {
      return;
    }

    const generation = ++loadGenerationRef.current;

    if (!shouldLoadPreview || !hasUrl) {
      liveUrlRef.current = null;
      setIframeSrc(null);
      setLoadState('idle');
      setLoadError(null);
      return;
    }

    // URL changed or forced reload — drop the current iframe.
    if (liveUrlRef.current && liveUrlRef.current !== url) {
      liveUrlRef.current = null;
      setIframeSrc(null);
    }

    let cancelled = false;

    const probeUntilReady = (failureCount: number) => {
      void probeUrlRef.current(url).then((reachable) => {
        if (cancelled || generation !== loadGenerationRef.current || paused) return;
        if (reachable) {
          setLoadError(null);
          setLoadState((prev) => (prev === 'live' && liveUrlRef.current === url ? 'live' : 'loading'));
          setIframeSrc(url);
          return;
        }
        if (liveUrlRef.current === url) {
          return;
        }
        setLoadState('waiting');
        setIframeSrc(null);
        probeTimerRef.current = setTimeout(
          () => probeUntilReady(failureCount + 1),
          retryDelayMs(failureCount),
        );
      });
    };

    if (liveUrlRef.current === url && iframeRef.current) {
      setLoadState('live');
      setIframeSrc(url);
      return;
    }

    probeUntilReady(0);
    return () => {
      cancelled = true;
      clearProbeTimer();
    };
  }, [
    shouldLoadPreview,
    hasUrl,
    url,
    paused,
    reloadToken,
    clearProbeTimer,
  ]);

  const handleIframeLoad = () => {
    liveUrlRef.current = url;
    setLoadState('live');
    setLoadError(null);
    clearProbeTimer();
  };

  const handleIframeError = () => {
    liveUrlRef.current = null;
    setLoadError('Preview failed to load — try Reload or open in an external browser.');
    setLoadState('error');
  };

  const handleBack = () => {
    try {
      iframeRef.current?.contentWindow?.history.back();
    } catch {
      // cross-origin
    }
  };

  const handleForward = () => {
    try {
      iframeRef.current?.contentWindow?.history.forward();
    } catch {
      // cross-origin
    }
  };

  const handleManualReload = () => {
    clearProbeTimer();
    liveUrlRef.current = null;
    loadGenerationRef.current += 1;
    setIframeSrc(null);
    setLoadState('idle');
    onReload();
  };

  const bootstrapActive =
    bootstrap &&
    bootstrap.phase !== 'idle' &&
    bootstrap.phase !== 'ready' &&
    bootstrap.phase !== 'failed';

  const showWaitingOverlay =
    shouldLoadPreview && hasUrl && !paused && !iframeSrc && loadState !== 'error';

  if (!shouldLoadPreview) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-bg-base px-6 text-center">
        {bootstrapActive ? (
          <>
            <Spinner className="h-6 w-6 text-nexus-blue" />
            <p className="text-sm font-medium text-fg-primary">
              {bootstrap?.phase === 'installing'
                ? 'Installing dependencies'
                : bootstrap?.phase === 'starting'
                  ? 'Starting dev server'
                  : bootstrap?.phase === 'detecting'
                    ? 'Setting up your workspace'
                    : bootstrap?.phase === 'probing'
                      ? 'Waiting for dev server'
                      : 'Preparing live preview'}
            </p>
            <p className="max-w-sm text-xs leading-relaxed text-fg-tertiary">
              {bootstrap?.statusMessage ??
                'Detecting package.json and launching your frontend on localhost…'}
            </p>
          </>
        ) : bootstrap?.phase === 'failed' ? (
          <>
            <p className="text-sm font-medium text-nexus-red">Could not start preview</p>
            <p className="max-w-sm text-xs leading-relaxed text-fg-tertiary">
              {bootstrap.statusMessage ??
                'Add a package.json with a dev or start script, then open the browser again.'}
            </p>
          </>
        ) : (
          <>
            <p className="text-sm text-fg-secondary">No preview URL yet</p>
            <p className="max-w-sm text-xs text-fg-tertiary">
              Open the browser to auto-detect package.json, install dependencies, and launch your
              frontend on localhost.
            </p>
          </>
        )}
      </div>
    );
  }

  if (!hasUrl) {
    return null;
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-bg-base">
      <div className="flex shrink-0 items-center gap-1 border-b border-border-subtle bg-bg-surface px-2 py-1">
        <button
          type="button"
          onClick={handleBack}
          className="rounded p-1 text-fg-tertiary hover:bg-bg-overlay hover:text-fg-primary"
          title="Back"
        >
          <ArrowLeft size={13} />
        </button>
        <button
          type="button"
          onClick={handleForward}
          className="rounded p-1 text-fg-tertiary hover:bg-bg-overlay hover:text-fg-primary"
          title="Forward"
        >
          <ArrowRight size={13} />
        </button>
        <button
          type="button"
          onClick={handleManualReload}
          className="rounded p-1 text-fg-tertiary hover:bg-bg-overlay hover:text-fg-primary"
          title="Reload"
        >
          <RotateCcw size={13} />
        </button>
        <span className="min-w-0 flex-1 truncate rounded-md border border-border-subtle bg-bg-base px-2 py-0.5 font-mono text-[11px] text-fg-secondary">
          {url}
        </span>
        {showWaitingOverlay && (
          <span className="shrink-0 text-[10px] text-nexus-amber">Waiting for server…</span>
        )}
        {loadState === 'error' && (
          <span className="shrink-0 text-[10px] text-nexus-red">Load failed</span>
        )}
        <Button
          variant="secondary"
          size="xs"
          className="gap-1"
          onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
        >
          <ExternalLink size={11} />
        </Button>
      </div>

      <div className="relative min-h-0 flex-1">
        {loadState === 'loading' && iframeSrc && !paused && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-bg-base/90 text-xs text-fg-secondary">
            Loading {url}…
          </div>
        )}
        {showWaitingOverlay && (
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-bg-base px-6 text-center text-xs text-fg-secondary">
            <Spinner className="h-5 w-5 text-nexus-blue" />
            <span>
              {bootstrapActive
                ? (bootstrap?.statusMessage ?? 'Starting dev server…')
                : `Waiting for ${url}…`}
            </span>
          </div>
        )}
        {loadState === 'error' && loadError && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-bg-base/80 px-4 text-center text-xs text-fg-secondary">
            {loadError}
          </div>
        )}
        {iframeSrc && (
          <iframe
            ref={iframeRef}
            key={`${mountKey}-${iframeSrc}`}
            src={iframeSrc}
            title={`Preview: ${iframeSrc}`}
            className={`absolute inset-0 h-full w-full border-0 bg-white ${paused ? 'invisible' : ''}`}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
            onLoad={handleIframeLoad}
            onError={handleIframeError}
          />
        )}
      </div>
    </div>
  );
}
