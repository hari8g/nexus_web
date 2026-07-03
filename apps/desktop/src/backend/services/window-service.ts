import { BrowserWindow, dialog, ipcMain, nativeImage, session, shell } from 'electron';
import path from 'path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import type { KartonService } from './karton-service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

const isDev = process.env.NODE_ENV === 'development';

/** Register once — preload posts the port as soon as the page loads. */
function ensureKartonConnectHandler(kartonService: KartonService): void {
  if (ipcMain.listenerCount('karton-connect') > 0) return;

  ipcMain.on('karton-connect', (event, connectionId: string) => {
    if (connectionId === 'ui-main' && event.ports[0]) {
      kartonService.setTransportPort(event.ports[0]);
    }
  });
}

export class WindowService {
  private window: BrowserWindow;
  private kartonService: KartonService;

  private constructor(window: BrowserWindow, kartonService: KartonService) {
    this.window = window;
    this.kartonService = kartonService;
  }

  static async create(opts: { kartonService: KartonService }): Promise<WindowService> {
    // Must be registered before loadURL — preload sends the port on first paint.
    ensureKartonConnectHandler(opts.kartonService);
    configurePreviewSession();

    const preloadPath = path.join(__dirname, '../../preload/index.js');
    const isWin = process.platform === 'win32';
    const iconPath = path.join(__dirname, '../../../assets/icon.png');
    const windowIcon = existsSync(iconPath) ? nativeImage.createFromPath(iconPath) : undefined;

    const window = new BrowserWindow({
      width: 1600,
      height: 1000,
      minWidth: 900,
      minHeight: 600,
      titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : undefined,
      frame: isWin ? false : true,
      trafficLightPosition: { x: 14, y: 14 },
      backgroundColor: '#0f1117',
      ...(windowIcon ? { icon: windowIcon } : {}),
      // In dev, show immediately — `ready-to-show` is unreliable with Vite HMR.
      show: isDev,
      webPreferences: {
        preload: preloadPath,
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: false,
        webviewTag: true,
      },
    });

    const revealWindow = () => {
      if (!window.isDestroyed() && !window.isVisible()) {
        window.show();
        window.focus();
      }
    };

    window.webContents.on('console-message', (_event, level, message, _line, sourceId) => {
      if (level >= 2) {
        console.error(`[renderer] ${message} (${sourceId})`);
      }
    });

    window.webContents.on(
      'did-fail-load',
      (_event, errorCode, _errorDescription, url, isMainFrame) => {
        if (!isMainFrame) return;
        if (errorCode === -3) return;
        if (typeof url === 'string' && url.startsWith('http://localhost:')) return;

        console.error(
          `[WindowService] Failed to load ${url}: (${errorCode}). ` +
            'Start the UI dev server first: pnpm dev',
        );
        revealWindow();
      },
    );

    if (isDev) {
      try {
        await window.loadURL('http://localhost:5173');
      } catch {
        console.error(
          '[WindowService] Vite is not running at http://localhost:5173. ' +
            'Use `pnpm dev` (starts everything) or run `pnpm dev:desktop` in another terminal, then reload the window.',
        );
        revealWindow();
      }

      if (process.env.NEXUS_OPEN_DEVTOOLS === '1') {
        window.webContents.openDevTools({ mode: 'right' });
      }
    } else {
      await window.loadFile(path.join(__dirname, '../../renderer/index.html'));
    }

    window.once('ready-to-show', revealWindow);
    window.webContents.once('did-finish-load', revealWindow);

    const service = new WindowService(window, opts.kartonService);
    service.setupAppIPC();
    return service;
  }

  private setupAppIPC(): void {
    if (ipcMain.listenerCount('app-version') === 0) {
      ipcMain.on('app-version', (event) => {
        const pkg = require('../../../package.json') as { version: string };
        event.returnValue = pkg.version;
      });
    }

    ipcMain.handle('nexus:openFilePicker', async () => {
      const result = await dialog.showOpenDialog(this.window, {
        properties: ['openFile'],
        title: 'Select File to Attach',
      });
      if (result.canceled || result.filePaths.length === 0) return null;
      return result.filePaths[0] ?? null;
    });

    ipcMain.handle('nexus:openFolderPicker', async () => this.openFolderPicker());

    ipcMain.handle('nexus:showSaveDialog', async (_event, defaultName: string) => {
      const result = await dialog.showSaveDialog(this.window, {
        defaultPath: defaultName,
      });
      if (result.canceled) return null;
      return result.filePath ?? null;
    });

    ipcMain.handle('nexus:openExternal', async (_event, url: string) => {
      await shell.openExternal(url);
    });

    ipcMain.handle('nexus:window-minimize', () => {
      if (!this.window.isDestroyed()) this.window.minimize();
    });

    ipcMain.handle('nexus:window-maximize', () => {
      if (this.window.isDestroyed()) return;
      if (this.window.isMaximized()) this.window.unmaximize();
      else this.window.maximize();
    });

    ipcMain.handle('nexus:window-close', () => {
      if (!this.window.isDestroyed()) this.window.close();
    });
  }

  sendMenuAction(action: string): void {
    if (this.window.isDestroyed()) return;
    this.window.webContents.send('app:menu-action', action);
  }

  async openFolderPicker(): Promise<string | null> {
    const result = await dialog.showOpenDialog(this.window, {
      properties: ['openDirectory'],
      title: 'Select Workspace Folder',
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0] ?? null;
  }

  async openJsonFilePicker(): Promise<string | null> {
    const result = await dialog.showOpenDialog(this.window, {
      properties: ['openFile'],
      title: 'Import MCP Configuration',
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0] ?? null;
  }

  getBrowserWindow(): BrowserWindow {
    return this.window;
  }
}

function configurePreviewSession(): void {
  const stripEmbedHeaders = (
    details: Electron.OnHeadersReceivedListenerDetails,
    callback: (response: Electron.HeadersReceivedResponse) => void,
  ) => {
    if (
      !details.url.startsWith('http://localhost:') &&
      !details.url.startsWith('http://127.0.0.1:')
    ) {
      callback({ responseHeaders: details.responseHeaders });
      return;
    }

    const headers = { ...details.responseHeaders };
    delete headers['content-security-policy'];
    delete headers['Content-Security-Policy'];
    delete headers['x-frame-options'];
    delete headers['X-Frame-Options'];
    callback({ responseHeaders: headers });
  };

  // Default session — preview uses an iframe in the main window.
  session.defaultSession.webRequest.onHeadersReceived(stripEmbedHeaders);

  // Legacy webview partition (kept for any persisted guest sessions).
  const previewSession = session.fromPartition('persist:nexus-preview');
  previewSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(true);
  });
  previewSession.setPermissionCheckHandler(() => true);
  previewSession.webRequest.onHeadersReceived(stripEmbedHeaders);
}
