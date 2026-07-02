import type { MessagePortProxy } from '@nexus/karton/client';

declare global {
  interface Window {
    electron: {
      karton: { portProxy: MessagePortProxy };
      platform: string;
      getAppVersion: () => string;
      onMenuAction: (handler: (action: string) => void) => () => void;
    };
    nexusApi: {
      openFilePicker: () => Promise<string | null>;
      openFolderPicker: () => Promise<string | null>;
      showSaveDialog: (defaultName: string) => Promise<string | null>;
      openExternal: (url: string) => Promise<void>;
      minimize: () => Promise<void>;
      maximize: () => Promise<void>;
      close: () => Promise<void>;
      platform: string;
    };
  }
}

export {};
