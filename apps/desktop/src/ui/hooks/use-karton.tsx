import {
  createKartonReactClient,
  useComparingSelector,
} from '@nexus/karton/react/client';
import { ElectronClientTransport, type MessagePortProxy } from '@nexus/karton/client';
import {
  defaultNexusDeskState,
  type NexusDeskContract,
  type NexusDeskState,
  type NexusAppServerProcedures,
} from '@nexus/shared-types';
import type { ReactNode } from 'react';
import type { ProcedureSelector } from '@nexus/karton/react/client';
import { NEXUS_EVENTS } from '../lib/nexus-events';

type ServerProcedures = NexusAppServerProcedures;
type ProcedureSelectorFn = <R>(
  selector?: ProcedureSelector<NexusDeskContract, R>,
) => R;

declare global {
  interface Window {
    electron: {
      karton: { portProxy: MessagePortProxy };
      platform: string;
      getAppVersion: () => string;
      onMenuAction?: (handler: (action: string) => void) => () => void;
    };
  }
}

export function isElectron(): boolean {
  return typeof window !== 'undefined' && Boolean(window.electron?.karton?.portProxy);
}

type KartonReact = ReturnType<typeof createKartonReactClient<NexusDeskContract>>;

let kartonReact: KartonReact | null = null;

if (import.meta.hot) {
  const hotData = import.meta.hot.data as { kartonReact?: KartonReact };
  if (hotData.kartonReact) {
    kartonReact = hotData.kartonReact;
  }
  import.meta.hot.dispose((data) => {
    if (kartonReact) {
      (data as { kartonReact?: KartonReact }).kartonReact = kartonReact;
    }
  });
}

function getKartonReact(): KartonReact {
  if (!isElectron()) {
    throw new Error('Karton is only available inside the Electron shell');
  }
  if (!kartonReact) {
    kartonReact = createKartonReactClient<NexusDeskContract>({
      transport: new ElectronClientTransport({
        messagePort: window.electron.karton.portProxy,
      }),
      procedures: {
        llm: {
          onText: async (agentId, requestId, text) => {
            window.dispatchEvent(
              new CustomEvent(NEXUS_EVENTS.llmText, {
                detail: { agentId, requestId, text },
              }),
            );
          },
          onToolCall: async (agentId, requestId, toolName, toolId, params) => {
            window.dispatchEvent(
              new CustomEvent(NEXUS_EVENTS.toolCall, {
                detail: { agentId, requestId, toolName, toolId, params },
              }),
            );
          },
          onFinalMessage: async (agentId, requestId) => {
            window.dispatchEvent(
              new CustomEvent(NEXUS_EVENTS.llmFinal, { detail: { agentId, requestId } }),
            );
          },
          onError: async (agentId, requestId, error) => {
            window.dispatchEvent(
              new CustomEvent(NEXUS_EVENTS.llmError, { detail: { agentId, requestId, error } }),
            );
          },
        },
        terminal: {
          onData: async (terminalId, data) => {
            window.dispatchEvent(
              new CustomEvent(NEXUS_EVENTS.terminalData, { detail: { terminalId, data } }),
            );
          },
          onExit: async (terminalId, code) => {
            window.dispatchEvent(
              new CustomEvent(NEXUS_EVENTS.terminalExit, { detail: { terminalId, code } }),
            );
          },
        },
        fileSystem: {
          onFileChanged: async (filePath, changeType, beforeContent) => {
            window.dispatchEvent(
              new CustomEvent(NEXUS_EVENTS.fileChanged, {
                detail: { filePath, changeType, beforeContent },
              }),
            );
          },
        },
        preview: {
          onOpen: async (url) => {
            window.dispatchEvent(
              new CustomEvent(NEXUS_EVENTS.previewOpen, { detail: { url } }),
            );
          },
          onReload: async () => {
            window.dispatchEvent(new CustomEvent(NEXUS_EVENTS.previewReload));
          },
        },
      },
      fallbackState: defaultNexusDeskState,
    });
  }
  return kartonReact;
}

const KartonProviderInner = ({ children }: { children: ReactNode }) => {
  const Provider = getKartonReact()[0];
  return <Provider>{children}</Provider>;
};

export function KartonProvider({ children }: { children: ReactNode }) {
  return <KartonProviderInner>{children}</KartonProviderInner>;
}

export function useKartonState<R>(selector: (state: NexusDeskState) => R): R {
  return getKartonReact()[1](selector);
}

export function useKartonProcedure<R = ServerProcedures>(
  selector?: ProcedureSelector<NexusDeskContract, R>,
): R {
  const hook = getKartonReact()[2] as ProcedureSelectorFn;
  return hook(selector);
}

export function useKartonConnected(): boolean {
  return getKartonReact()[3]();
}

export { useComparingSelector };
