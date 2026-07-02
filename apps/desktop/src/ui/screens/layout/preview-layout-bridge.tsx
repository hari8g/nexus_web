import { useNexusEventListeners } from '../../hooks/use-nexus-events';
import { useLayout } from '../../lib/layout-context';

/** Opens the browser pane when the agent (or backend) requests a preview. */
export function PreviewLayoutBridge() {
  const { openBrowser } = useLayout();

  useNexusEventListeners({
    onPreviewOpen: () => {
      openBrowser();
    },
  });

  return null;
}
