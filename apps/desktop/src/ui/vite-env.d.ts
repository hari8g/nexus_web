/// <reference types="vite/client" />

declare namespace Electron {
  interface WebviewTag extends HTMLElement {
    src: string;
    partition?: string;
    webpreferences?: string;
    loadURL(url: string): void;
    openDevTools(): void;
    canGoBack(): boolean;
    canGoForward(): boolean;
    goBack(): void;
    goForward(): void;
    getURL(): string;
    getWebContentsId(): number;
    executeJavaScript(code: string): Promise<unknown>;
    addEventListener(event: 'dom-ready', listener: () => void): void;
    addEventListener(event: 'did-finish-load', listener: () => void): void;
    addEventListener(event: 'did-fail-load', listener: (event: Event) => void): void;
    removeEventListener(event: 'dom-ready', listener: () => void): void;
    removeEventListener(event: 'did-finish-load', listener: () => void): void;
    removeEventListener(event: 'did-fail-load', listener: (event: Event) => void): void;
  }
}

declare namespace React {
  namespace JSX {
    interface IntrinsicElements {
      webview: React.DetailedHTMLProps<
        React.HTMLAttributes<Electron.WebviewTag> & {
          src?: string;
          allowpopups?: boolean | '';
          partition?: string;
          webpreferences?: string;
        },
        Electron.WebviewTag
      >;
    }
  }
}

declare module '*?worker' {
  const workerConstructor: new () => Worker;
  export default workerConstructor;
}
