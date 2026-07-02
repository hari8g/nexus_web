import { useEffect } from 'react';
import {
  NEXUS_EVENTS,
  type NexusFileChangedDetail,
  type NexusLlmErrorDetail,
  type NexusLlmFinalDetail,
  type NexusLlmTextDetail,
  type NexusPreviewOpenDetail,
  type NexusTerminalDataDetail,
  type NexusTerminalExitDetail,
  type NexusToolCallDetail,
} from '../lib/nexus-events';

type Handler<T> = (detail: T) => void;

/** Subscribe to backend-pushed LLM / terminal events. */
export function useNexusEventListeners(opts: {
  onLlmText?: Handler<NexusLlmTextDetail>;
  onLlmFinal?: Handler<NexusLlmFinalDetail>;
  onLlmError?: Handler<NexusLlmErrorDetail>;
  onToolCall?: Handler<NexusToolCallDetail>;
  onFileChanged?: Handler<NexusFileChangedDetail>;
  onPreviewOpen?: Handler<NexusPreviewOpenDetail>;
  onPreviewReload?: () => void;
  onTerminalData?: Handler<NexusTerminalDataDetail>;
  onTerminalExit?: Handler<NexusTerminalExitDetail>;
}): void {
  useEffect(() => {
    const wrap =
      <T,>(handler: Handler<T> | undefined) =>
      (event: Event) => {
        if (handler) handler((event as CustomEvent<T>).detail);
      };

    const listeners: [string, (e: Event) => void][] = [];
    const add = <T,>(name: string, handler: Handler<T> | undefined) => {
      if (!handler) return;
      const fn = wrap(handler);
      window.addEventListener(name, fn);
      listeners.push([name, fn]);
    };

    add(NEXUS_EVENTS.llmText, opts.onLlmText);
    add(NEXUS_EVENTS.llmFinal, opts.onLlmFinal);
    add(NEXUS_EVENTS.llmError, opts.onLlmError);
    add(NEXUS_EVENTS.toolCall, opts.onToolCall);
    add(NEXUS_EVENTS.fileChanged, opts.onFileChanged);
    add(NEXUS_EVENTS.previewOpen, opts.onPreviewOpen);
    if (opts.onPreviewReload) {
      const fn = () => opts.onPreviewReload?.();
      window.addEventListener(NEXUS_EVENTS.previewReload, fn);
      listeners.push([NEXUS_EVENTS.previewReload, fn]);
    }
    add(NEXUS_EVENTS.terminalData, opts.onTerminalData);
    add(NEXUS_EVENTS.terminalExit, opts.onTerminalExit);

    return () => {
      for (const [name, fn] of listeners) {
        window.removeEventListener(name, fn);
      }
    };
  }, [
    opts.onLlmText,
    opts.onLlmFinal,
    opts.onLlmError,
    opts.onToolCall,
    opts.onFileChanged,
    opts.onPreviewOpen,
    opts.onPreviewReload,
    opts.onTerminalData,
    opts.onTerminalExit,
  ]);
}
