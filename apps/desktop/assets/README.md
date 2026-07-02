# NexusDesk packaging assets

| File | Purpose |
|------|---------|
| `icon.svg` | Source vector (blue N tile) |
| `icon.png` | 1024×1024 raster source |
| `icon.icns` | macOS app icon |
| `icon.ico` | Windows app icon |
| `dmg-background.png` | DMG window background (600×400) |

Generate on macOS:

```bash
pnpm --filter nexusdesk generate:assets
```

Build distributables:

```bash
pnpm --filter nexusdesk run make
```

For signed/notarized macOS builds, set `APPLE_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_ID_PASSWORD`, `APPLE_TEAM_ID`.

For Windows code signing, set `WINDOWS_CERT_FILE` and `WINDOWS_CERT_PASSWORD`.
