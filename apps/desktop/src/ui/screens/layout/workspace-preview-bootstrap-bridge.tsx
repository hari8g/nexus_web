import { useEffect, useRef } from 'react';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { useLayout } from '../../lib/layout-context';
import { resolveActiveMount } from '../../lib/workspace-utils';

/** Auto-install + dev server bootstrap when the browser pane opens for a workspace. */
export function WorkspacePreviewBootstrapBridge() {
  const bootstrapPreview = useKartonProcedure((p) => p.workspace.bootstrapPreview);
  const ensurePreviewLive = useKartonProcedure((p) => p.agent.ensurePreviewLive);
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const activeWorkspaceKey = useKartonState((s) => s.activeWorkspaceKey);
  const activeAgentId = useKartonState((s) => s.activeAgentId);
  const activeAgent = useKartonState((s) =>
    activeAgentId ? s.agents[activeAgentId] : null,
  );
  const activeMount = resolveActiveMount(workspaceMounts, activeWorkspaceKey);
  const {
    browserSessionActive,
    browserPaneOpen,
    setWorkspacePreviewUrl,
  } = useLayout();
  const inFlightKeyRef = useRef<string | null>(null);
  const startedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    for (const mount of workspaceMounts) {
      const bootstrap = mount.previewBootstrap;
      if (bootstrap?.phase === 'ready' && bootstrap.previewUrl) {
        setWorkspacePreviewUrl(mount.key, bootstrap.previewUrl);
      }
    }
  }, [workspaceMounts, setWorkspacePreviewUrl]);

  useEffect(() => {
    if (!activeAgent?.delivery?.previewUrl || !activeMount) return;
    if (activeAgent.delivery.previewReady || activeAgent.delivery.previewPhase === 'ready') {
      setWorkspacePreviewUrl(activeMount.key, activeAgent.delivery.previewUrl);
    }
  }, [activeAgent?.delivery, activeMount, setWorkspacePreviewUrl]);

  useEffect(() => {
    if (!browserSessionActive) {
      startedKeysRef.current.clear();
      inFlightKeyRef.current = null;
    }
  }, [browserSessionActive]);

  useEffect(() => {
    if (!browserSessionActive || !browserPaneOpen || !activeMount) return;

    const { key, rootPath } = activeMount;
    const phase = activeMount.previewBootstrap?.phase;

    // Already running or done — never re-bootstrap on ready (prevents flicker loop).
    if (phase === 'ready') return;

    const inProgress =
      phase === 'detecting' ||
      phase === 'installing' ||
      phase === 'starting' ||
      phase === 'probing';
    if (inProgress) return;

    if (startedKeysRef.current.has(key) || inFlightKeyRef.current === key) return;

    startedKeysRef.current.add(key);
    inFlightKeyRef.current = key;

    const agentRoot = activeAgent?.mountedWorkspacePaths[0];
    if (activeAgentId && agentRoot === rootPath) {
      void ensurePreviewLive(activeAgentId).catch(() => {
        startedKeysRef.current.delete(key);
      });
      inFlightKeyRef.current = null;
      return;
    }

    void bootstrapPreview({ rootPath, mountKey: key })
      .catch(() => {
        startedKeysRef.current.delete(key);
      })
      .finally(() => {
        if (inFlightKeyRef.current === key) {
          inFlightKeyRef.current = null;
        }
      });
  }, [
    browserSessionActive,
    browserPaneOpen,
    activeMount?.key,
    activeMount?.rootPath,
    activeMount?.previewBootstrap?.phase,
    activeAgentId,
    activeAgent?.mountedWorkspacePaths,
    bootstrapPreview,
    ensurePreviewLive,
  ]);

  return null;
}
