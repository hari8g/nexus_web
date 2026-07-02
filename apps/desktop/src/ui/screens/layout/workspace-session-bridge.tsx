import { useNexusEventListeners } from '../../hooks/use-nexus-events';
import { useKartonState } from '../../hooks/use-karton';
import { useLayout } from '../../lib/layout-context';
import { resolveActiveMount } from '../../lib/workspace-utils';

/** Persists per-workspace preview URLs when agents open localhost. */
export function WorkspaceSessionBridge() {
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const activeWorkspaceKey = useKartonState((s) => s.activeWorkspaceKey);
  const activeMount = resolveActiveMount(workspaceMounts, activeWorkspaceKey);
  const { setWorkspacePreviewUrl, openBrowser } = useLayout();

  useNexusEventListeners({
    onPreviewOpen: ({ url }) => {
      const mountKey = activeMount?.key ?? activeWorkspaceKey;
      if (mountKey) {
        setWorkspacePreviewUrl(mountKey, url);
      }
      openBrowser();
    },
  });

  return null;
}
