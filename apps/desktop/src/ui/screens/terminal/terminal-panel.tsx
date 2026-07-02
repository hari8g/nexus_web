import { useCallback, useEffect, useRef, useState } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { Plus, X } from 'lucide-react';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { useLayout } from '../../lib/layout-context';
import { resolveActiveMount } from '../../lib/workspace-utils';
import { useElementSize } from '../../hooks/use-element-size';
import { NEXUS_EVENTS } from '../../lib/nexus-events';
import { Button } from '../../components/ui/button';
import '@xterm/xterm/css/xterm.css';

const xtermTheme = {
  background: '#0F0F0F',
  foreground: '#F0F0F0',
  cursor: '#4A90E2',
  black: '#1A1A1A',
  red: '#E74C3C',
  green: '#2ECC71',
  yellow: '#F39C12',
  blue: '#4A90E2',
  magenta: '#9B59B6',
  cyan: '#1ABC9C',
  white: '#ECF0F1',
  brightBlack: '#444444',
  brightRed: '#E74C3C',
  brightGreen: '#27AE60',
  brightYellow: '#F1C40F',
  brightBlue: '#3498DB',
  brightMagenta: '#8E44AD',
  brightCyan: '#16A085',
  brightWhite: '#F0F0F0',
};

export function TerminalPanel({
  onClose,
  embedded = false,
  compact = false,
}: {
  onClose?: () => void;
  embedded?: boolean;
  compact?: boolean;
}) {
  const terminalCreate = useKartonProcedure((p) => p.terminal.create);
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const activeWorkspaceKey = useKartonState((s) => s.activeWorkspaceKey);
  const activeMount = resolveActiveMount(workspaceMounts, activeWorkspaceKey);
  const mountKey = activeMount?.key ?? null;
  const workspaceRoot = activeMount?.rootPath ?? workspaceMounts[0]?.rootPath;
  const terminalStates = useKartonState((s) => s.terminals);
  const { getWorkspaceTerminalId, setWorkspaceTerminalId } = useLayout();
  const storedTerminalId = mountKey ? getWorkspaceTerminalId(mountKey) : null;
  const [activeTerminalId, setActiveTerminalId] = useState<string | null>(storedTerminalId);
  const ensuringRef = useRef(false);

  const terminalCreateRef = useRef(terminalCreate);
  terminalCreateRef.current = terminalCreate;

  const ensureWorkspaceTerminal = useCallback(async () => {
    if (!mountKey || !workspaceRoot || ensuringRef.current) return;
    ensuringRef.current = true;
    try {
      const existingId = getWorkspaceTerminalId(mountKey);
      if (existingId && terminalStates[existingId]?.isAlive) {
        setActiveTerminalId(existingId);
        return;
      }
      const { terminalId } = await terminalCreateRef.current({ cwd: workspaceRoot });
      setWorkspaceTerminalId(mountKey, terminalId);
      setActiveTerminalId(terminalId);
    } finally {
      ensuringRef.current = false;
    }
  }, [
    getWorkspaceTerminalId,
    mountKey,
    setWorkspaceTerminalId,
    terminalStates,
    workspaceRoot,
  ]);

  useEffect(() => {
    if (!mountKey) {
      setActiveTerminalId(null);
      return;
    }
    const existingId = getWorkspaceTerminalId(mountKey);
    if (existingId && terminalStates[existingId]?.isAlive) {
      setActiveTerminalId(existingId);
      return;
    }
    void ensureWorkspaceTerminal();
  }, [ensureWorkspaceTerminal, getWorkspaceTerminalId, mountKey, terminalStates]);

  useEffect(() => {
    const onExit = (event: Event) => {
      const { terminalId } = (event as CustomEvent<{ terminalId: string }>).detail;
      if (!mountKey) return;
      if (terminalId === getWorkspaceTerminalId(mountKey)) {
        setWorkspaceTerminalId(mountKey, null);
        setActiveTerminalId(null);
        void ensureWorkspaceTerminal();
      }
    };
    window.addEventListener(NEXUS_EVENTS.terminalExit, onExit);
    return () => window.removeEventListener(NEXUS_EVENTS.terminalExit, onExit);
  }, [ensureWorkspaceTerminal, getWorkspaceTerminalId, mountKey, setWorkspaceTerminalId]);

  const handlePanelClose = useCallback(() => {
    onClose?.();
  }, [onClose]);

  const workspaceLabel = activeMount?.displayName ?? 'Terminal';

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-bg-base">
      {!compact && (
        <div className="flex h-8 shrink-0 items-center gap-1 border-b border-border-subtle bg-bg-surface px-2">
          {activeTerminalId && (
            <div className="flex max-w-[200px] items-center gap-0.5 rounded border border-border-default bg-bg-overlay px-1 text-xs text-fg-primary">
              <span className="truncate px-1 py-0.5">
                {workspaceLabel} · {terminalStates[activeTerminalId]?.title ?? 'zsh'}
              </span>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              if (mountKey) {
                setWorkspaceTerminalId(mountKey, null);
                setActiveTerminalId(null);
              }
              void ensureWorkspaceTerminal();
            }}
            title="New terminal in workspace"
          >
            <Plus size={11} />
          </Button>
          <div className="flex-1" />
          {!embedded && onClose && (
            <Button variant="ghost" size="icon" onClick={handlePanelClose} title="Close Terminal Panel">
              <X size={11} />
            </Button>
          )}
        </div>
      )}

      <div className="relative min-h-0 flex-1 basis-0 overflow-hidden bg-[#0f0f0f]">
        {activeTerminalId && (
          <TerminalInstance key={activeTerminalId} terminalId={activeTerminalId} />
        )}
      </div>
    </div>
  );
}

function TerminalInstance({ terminalId }: { terminalId: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<XTerm | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const replayedRef = useRef(false);
  const terminalWrite = useKartonProcedure((p) => p.terminal.write);
  const terminalResize = useKartonProcedure((p) => p.terminal.resize);
  const terminalGetOutputBuffer = useKartonProcedure((p) => p.terminal.getOutputBuffer);
  const terminalWriteRef = useRef(terminalWrite);
  const terminalResizeRef = useRef(terminalResize);
  const terminalGetOutputBufferRef = useRef(terminalGetOutputBuffer);
  terminalWriteRef.current = terminalWrite;
  terminalResizeRef.current = terminalResize;
  terminalGetOutputBufferRef.current = terminalGetOutputBuffer;
  const size = useElementSize(containerRef);
  const canMount = size.width > 0 && size.height > 0;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !canMount) return;

    const xterm = new XTerm({
      theme: xtermTheme,
      fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
      fontSize: 13,
      lineHeight: 1.4,
      cursorBlink: true,
      cursorStyle: 'bar',
      scrollback: 5000,
      convertEol: true,
    });

    const fitAddon = new FitAddon();
    xterm.loadAddon(fitAddon);
    xterm.open(container);
    fitAddon.fit();
    xtermRef.current = xterm;
    fitAddonRef.current = fitAddon;

    void terminalResizeRef.current(terminalId, xterm.cols, xterm.rows);

    if (!replayedRef.current) {
      replayedRef.current = true;
      void terminalGetOutputBufferRef.current(terminalId).then((buffer) => {
        if (buffer && xtermRef.current) {
          xtermRef.current.write(buffer);
        }
      });
    }

    const writeDisposer = xterm.onData((data) => {
      void terminalWriteRef.current(terminalId, data);
    });

    const handleData = (event: Event) => {
      const { terminalId: id, data } = (
        event as CustomEvent<{ terminalId: string; data: string }>
      ).detail;
      if (id === terminalId) xterm.write(data);
    };

    window.addEventListener(NEXUS_EVENTS.terminalData, handleData);

    return () => {
      writeDisposer.dispose();
      window.removeEventListener(NEXUS_EVENTS.terminalData, handleData);
      xterm.dispose();
      xtermRef.current = null;
      fitAddonRef.current = null;
    };
  }, [canMount, terminalId]);

  useEffect(() => {
    const xterm = xtermRef.current;
    const fitAddon = fitAddonRef.current;
    if (!xterm || !fitAddon || !canMount) return;

    fitAddon.fit();
    void terminalResizeRef.current(terminalId, xterm.cols, xterm.rows);
  }, [canMount, size.width, size.height, terminalId]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 overflow-hidden px-2 py-1"
    />
  );
}
