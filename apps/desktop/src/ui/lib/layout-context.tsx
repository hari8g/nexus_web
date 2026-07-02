import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { DEFAULT_WORKSPACE_PREVIEW_URL } from './workspace-preview';

export type FocusedPane = 'browser' | 'terminal' | 'editor';

type LayoutContextValue = {
  contentPaneOpen: boolean;
  fileTreePaneOpen: boolean;
  browserPaneOpen: boolean;
  terminalPaneOpen: boolean;
  browserSessionActive: boolean;
  terminalSessionActive: boolean;
  focusedPane: FocusedPane;
  settingsOpen: boolean;
  featureTourOpen: boolean;
  getWorkspacePreviewUrl: (mountKey: string) => string;
  setWorkspacePreviewUrl: (mountKey: string, url: string) => void;
  clearWorkspacePreviewUrl: (mountKey: string) => void;
  getWorkspacePreviewReloadToken: (mountKey: string) => number;
  reloadWorkspacePreview: (mountKey: string) => void;
  getWorkspaceTerminalId: (mountKey: string) => string | null;
  setWorkspaceTerminalId: (mountKey: string, terminalId: string | null) => void;
  setContentPaneOpen: (open: boolean) => void;
  setFileTreePaneOpen: (open: boolean) => void;
  setFocusedPane: (pane: FocusedPane) => void;
  toggleContentPane: () => void;
  toggleFileTreePane: () => void;
  openSettings: () => void;
  closeSettings: () => void;
  openFeatureTour: () => void;
  closeFeatureTour: () => void;
  openBrowser: () => void;
  openTerminal: () => void;
  hideBrowser: () => void;
  hideTerminal: () => void;
  closeBrowser: () => void;
  closeTerminal: () => void;
  openEditor: () => void;
};

const LayoutContext = createContext<LayoutContextValue | null>(null);

export function LayoutProvider({ children }: { children: ReactNode }) {
  const [contentPaneOpen, setContentPaneOpen] = useState(false);
  const [fileTreePaneOpen, setFileTreePaneOpen] = useState(false);
  const [browserPaneOpen, setBrowserPaneOpen] = useState(false);
  const [terminalPaneOpen, setTerminalPaneOpen] = useState(false);
  const [browserSessionActive, setBrowserSessionActive] = useState(false);
  const [terminalSessionActive, setTerminalSessionActive] = useState(false);
  const [workspacePreviewUrls, setWorkspacePreviewUrls] = useState<Record<string, string>>({});
  const [workspacePreviewReloadTokens, setWorkspacePreviewReloadTokens] = useState<
    Record<string, number>
  >({});
  const [workspaceTerminalIds, setWorkspaceTerminalIds] = useState<Record<string, string>>({});
  const [focusedPane, setFocusedPane] = useState<FocusedPane>('browser');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [featureTourOpen, setFeatureTourOpen] = useState(false);

  const getWorkspacePreviewUrl = useCallback(
    (mountKey: string) => workspacePreviewUrls[mountKey] ?? DEFAULT_WORKSPACE_PREVIEW_URL,
    [workspacePreviewUrls],
  );

  const setWorkspacePreviewUrl = useCallback((mountKey: string, url: string) => {
    const normalized = url.trim();
    if (!normalized) return;
    setWorkspacePreviewUrls((prev) => {
      if (prev[mountKey] === normalized) return prev;
      setWorkspacePreviewReloadTokens((tokens) => ({
        ...tokens,
        [mountKey]: (tokens[mountKey] ?? 0) + 1,
      }));
      return { ...prev, [mountKey]: normalized };
    });
  }, []);

  const clearWorkspacePreviewUrl = useCallback((mountKey: string) => {
    setWorkspacePreviewUrls((prev) => {
      if (!(mountKey in prev)) return prev;
      const next = { ...prev };
      delete next[mountKey];
      return next;
    });
  }, []);

  const getWorkspacePreviewReloadToken = useCallback(
    (mountKey: string) => workspacePreviewReloadTokens[mountKey] ?? 0,
    [workspacePreviewReloadTokens],
  );

  const reloadWorkspacePreview = useCallback((mountKey: string) => {
    setWorkspacePreviewReloadTokens((prev) => ({
      ...prev,
      [mountKey]: (prev[mountKey] ?? 0) + 1,
    }));
  }, []);

  const getWorkspaceTerminalId = useCallback(
    (mountKey: string) => workspaceTerminalIds[mountKey] ?? null,
    [workspaceTerminalIds],
  );

  const setWorkspaceTerminalId = useCallback((mountKey: string, terminalId: string | null) => {
    setWorkspaceTerminalIds((prev) => {
      if (!terminalId) {
        const next = { ...prev };
        delete next[mountKey];
        return next;
      }
      return { ...prev, [mountKey]: terminalId };
    });
  }, []);

  const toggleContentPane = useCallback(() => {
    setContentPaneOpen((open) => !open);
  }, []);

  const toggleFileTreePane = useCallback(() => {
    setFileTreePaneOpen((open) => !open);
  }, []);

  const openSettings = useCallback(() => {
    setSettingsOpen(true);
  }, []);

  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
  }, []);

  const openFeatureTour = useCallback(() => {
    setSettingsOpen(false);
    setContentPaneOpen(false);
    setFeatureTourOpen(true);
  }, []);

  const closeFeatureTour = useCallback(() => {
    setFeatureTourOpen(false);
  }, []);

  const openBrowser = useCallback(() => {
    setBrowserSessionActive(true);
    setBrowserPaneOpen(true);
    setContentPaneOpen(true);
    setFocusedPane('browser');
  }, []);

  const openTerminal = useCallback(() => {
    setTerminalSessionActive(true);
    setTerminalPaneOpen(true);
    setContentPaneOpen(true);
    setFocusedPane('terminal');
  }, []);

  const hideBrowser = useCallback(() => {
    setBrowserPaneOpen(false);
  }, []);

  const closeBrowser = useCallback(() => {
    setBrowserPaneOpen(false);
    setBrowserSessionActive(false);
  }, []);

  const hideTerminal = useCallback(() => {
    setTerminalPaneOpen(false);
  }, []);

  const closeTerminal = useCallback(() => {
    setTerminalPaneOpen(false);
    setTerminalSessionActive(false);
  }, []);

  const openEditor = useCallback(() => {
    setContentPaneOpen(true);
    setFocusedPane('editor');
  }, []);

  const value = useMemo(
    () => ({
      contentPaneOpen,
      fileTreePaneOpen,
      browserPaneOpen,
      terminalPaneOpen,
      browserSessionActive,
      terminalSessionActive,
      focusedPane,
      settingsOpen,
      featureTourOpen,
      getWorkspacePreviewUrl,
      setWorkspacePreviewUrl,
      clearWorkspacePreviewUrl,
      getWorkspacePreviewReloadToken,
      reloadWorkspacePreview,
      getWorkspaceTerminalId,
      setWorkspaceTerminalId,
      setContentPaneOpen,
      setFileTreePaneOpen,
      setFocusedPane,
      toggleContentPane,
      toggleFileTreePane,
      openSettings,
      closeSettings,
      openFeatureTour,
      closeFeatureTour,
      openBrowser,
      openTerminal,
      hideBrowser,
      hideTerminal,
      closeBrowser,
      closeTerminal,
      openEditor,
    }),
    [
      contentPaneOpen,
      fileTreePaneOpen,
      browserPaneOpen,
      terminalPaneOpen,
      browserSessionActive,
      terminalSessionActive,
      focusedPane,
      settingsOpen,
      featureTourOpen,
      getWorkspacePreviewUrl,
      setWorkspacePreviewUrl,
      clearWorkspacePreviewUrl,
      getWorkspacePreviewReloadToken,
      reloadWorkspacePreview,
      getWorkspaceTerminalId,
      setWorkspaceTerminalId,
      toggleContentPane,
      toggleFileTreePane,
      openSettings,
      closeSettings,
      openFeatureTour,
      closeFeatureTour,
      openBrowser,
      openTerminal,
      hideBrowser,
      hideTerminal,
      closeBrowser,
      closeTerminal,
      openEditor,
    ],
  );

  return <LayoutContext.Provider value={value}>{children}</LayoutContext.Provider>;
}

export function useLayout(): LayoutContextValue {
  const ctx = useContext(LayoutContext);
  if (!ctx) {
    throw new Error('useLayout must be used within LayoutProvider');
  }
  return ctx;
}
