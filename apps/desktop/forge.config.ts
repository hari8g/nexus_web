import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerDMG } from '@electron-forge/maker-dmg';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { MakerZIP } from '@electron-forge/maker-zip';
import { AutoUnpackNativesPlugin } from '@electron-forge/plugin-auto-unpack-natives';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.join(__dirname, 'assets');

const config: ForgeConfig = {
  packagerConfig: {
    asar: true,
    derefSymlinks: true,
    name: 'NexusDesk',
    executableName: process.platform === 'win32' ? 'NexusDesk' : 'nexusdesk',
    appBundleId: 'com.nexusdesk.app',
    appCategoryType: 'public.app-category.productivity',
    ...(existsSync(path.join(assetsDir, 'icon.icns'))
      ? { icon: path.join(assetsDir, 'icon') }
      : {}),
    ...(process.env.APPLE_SIGNING_IDENTITY
      ? { osxSign: { identity: process.env.APPLE_SIGNING_IDENTITY } }
      : {}),
    ...(process.env.APPLE_ID && process.env.APPLE_ID_PASSWORD && process.env.APPLE_TEAM_ID
      ? {
          osxNotarize: {
            appleId: process.env.APPLE_ID,
            appleIdPassword: process.env.APPLE_ID_PASSWORD,
            teamId: process.env.APPLE_TEAM_ID,
          },
        }
      : {}),
    ignore: [
      /^\/src(\/|$)/,
      /^\/scripts(\/|$)/,
      /^\/forge\.config\.ts$/,
      /^\/vite\.ui\.config\.ts$/,
      /^\/tsconfig.*\.json$/,
    ],
    extraResource: [
      path.join(__dirname, 'packaging-resources/mcp-os'),
      path.join(__dirname, 'packaging-resources/mcp-shell'),
    ].filter((resourcePath) => existsSync(resourcePath)),
  },
  rebuildConfig: {},
  makers: [
    ...(process.platform === 'darwin' && existsSync(path.join(assetsDir, 'icon.icns'))
      ? [
          new MakerDMG({
            ...(existsSync(path.join(assetsDir, 'dmg-background.png'))
              ? { background: path.join(assetsDir, 'dmg-background.png') }
              : {}),
            icon: path.join(assetsDir, 'icon.icns'),
            iconSize: 80,
          }),
        ]
      : []),
    ...(process.platform === 'win32' || process.env.BUILD_WINDOWS
      ? [
          new MakerSquirrel({
            name: 'NexusDesk',
            authors: 'NexusDesk Team',
            description: 'Enterprise AI Desktop Assistant',
            ...(process.env.WINDOWS_CERT_FILE && process.env.WINDOWS_CERT_PASSWORD
              ? {
                  certificateFile: process.env.WINDOWS_CERT_FILE,
                  certificatePassword: process.env.WINDOWS_CERT_PASSWORD,
                }
              : {}),
          }),
        ]
      : []),
    new MakerZIP({}, ['darwin', 'win32']),
  ],
  plugins: [new AutoUnpackNativesPlugin({})],
};

export default config;
