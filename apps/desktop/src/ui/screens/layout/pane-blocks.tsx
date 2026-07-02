import type { MutableRefObject, ReactNode } from 'react';
import { Component, type ErrorInfo } from 'react';
import { useKartonState } from '../../hooks/use-karton';
import { useLayout } from '../../lib/layout-context';
import {
  mergePreviewBootstrapState,
  resolveReadyPreviewUrl,
} from '../../lib/preview-utils';
import { resolveActiveMount } from '../../lib/workspace-utils';
import type { WorkspacePreviewBootstrapState } from '@nexus/shared-types';
import { PreviewPanel } from '../main-content/preview-panel';

class PreviewErrorBoundary extends Component<
  { children: ReactNode; url: string },
  { error: Error | null }
> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Nexus preview]', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-3 bg-bg-base p-6 text-center">
          <p className="text-sm font-medium text-nexus-red">Preview failed to load</p>
          <p className="max-w-md text-xs text-fg-secondary">{this.state.error.message}</p>
          <button
            type="button"
            className="rounded-lg bg-nexus-blue px-3 py-1.5 text-xs text-white"
            onClick={() => window.open(this.props.url, '_blank', 'noopener,noreferrer')}
          >
            Open in browser
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function PaneBlock({
  children,
  focused,
  className = '',
}: {
  children: ReactNode;
  focused?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-lg border bg-bg-base shadow-sm transition-shadow ${
        focused
          ? 'border-border-default ring-1 ring-nexus-blue/15'
          : 'border-border-subtle'
      } ${className}`}
    >
      {children}
    </div>
  );
}

/** One live preview iframe per workspace — switching workspaces only toggles visibility. */
export function BrowserPaneBlock({
  devToolsRef,
  contentVisible = true,
}: {
  devToolsRef?: MutableRefObject<(() => void) | null>;
  contentVisible?: boolean;
}) {
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const activeWorkspaceKey = useKartonState((s) => s.activeWorkspaceKey);
  const activeAgentId = useKartonState((s) => s.activeAgentId);
  const activeAgent = useKartonState((s) =>
    activeAgentId ? s.agents[activeAgentId] : null,
  );
  const activeMount = resolveActiveMount(workspaceMounts, activeWorkspaceKey);
  const {
    getWorkspacePreviewReloadToken,
    reloadWorkspacePreview,
  } = useLayout();

  if (workspaceMounts.length === 0) {
    return (
      <div className="flex h-full items-center justify-center bg-bg-base text-xs text-fg-tertiary">
        Connect a workspace to preview localhost
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-0 w-full">
      {workspaceMounts.map((mount) => {
        const deliveryForMount =
          activeAgent?.mountedWorkspacePaths[0] === mount.rootPath
            ? activeAgent.delivery
            : null;
        const bootstrap = mergePreviewBootstrapState(
          mount.previewBootstrap,
          deliveryForMount,
        );
        const url = resolveReadyPreviewUrl({
          bootstrap,
          delivery: deliveryForMount,
        });
        const visible = mount.key === activeMount?.key;
        return (
          <div
            key={mount.key}
            className={
              visible
                ? 'absolute inset-0 flex min-h-0 flex-col'
                : 'pointer-events-none absolute inset-0 flex min-h-0 flex-col opacity-0'
            }
            aria-hidden={!visible}
          >
            <PreviewErrorBoundary url={url}>
              <PreviewPanel
                mountKey={mount.key}
                url={url}
                paused={!visible || !contentVisible}
                reloadToken={getWorkspacePreviewReloadToken(mount.key)}
                bootstrap={bootstrap}
                onReload={() => reloadWorkspacePreview(mount.key)}
                onRegisterDevTools={(fn) => {
                  if (visible && devToolsRef) {
                    devToolsRef.current = fn;
                  }
                }}
              />
            </PreviewErrorBoundary>
          </div>
        );
      })}
    </div>
  );
}
