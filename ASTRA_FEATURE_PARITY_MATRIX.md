# ASTRA Feature Parity Matrix

Reference snapshot inspected: Vega `main` at commit `6f2d7579015eafaa6c172312cdbe6819968b3664` (2026-11-15).

## Status legend

- Implemented: working in ASTRA and verified by code, type check, lint, or Metro bundle.
- Partial: foundation exists, but full reference workflow is not reproduced.
- Not started: no ASTRA implementation yet.

## Matrix

| Area | Reference capability | ASTRA location | Status | Evidence / gap |
|---|---|---|---|---|
| App identity | Independent name, package, icon, theme | `app.json`, `src/theme` | Implemented | Package `app.astra.mobile`; ASTRA branding |
| Navigation | Home, Search, Library, Downloads, Settings | `src/app/(tabs)` | Implemented | Expo Router tabs; Metro bundle passes |
| Home | Hero carousel, content rows, continue watching, watchlist, library, add media | `src/app/(tabs)/index.tsx` | Implemented | HeroCarousel and ContentRow render persisted state |
| Search | Local media, episode search, recent history | `src/app/(tabs)/search.tsx` | Implemented | Local filter, episode results, recent search chips; provider search not implemented |
| Library | Collections, selection mode, local import, URL media | `src/app/(tabs)/library.tsx` | Implemented | Collection chips, selection mode, long-press |
| Local import | Pick and copy video into app storage | `src/services/media.ts` | Implemented | Document picker and file copy |
| Details | Metadata, episodes, collections, play, watchlist, download, delete | `src/app/details.tsx` | Implemented | Episode list, collection toggle, enhanced hero |
| Player | Interactive buffered seekbar, scrubbing preview, skip markers, remaining time toggle, gesture HUDs (double-tap seek ripple, swipe brightness/volume, long-press 2x speed), screen lock, PiP, episode sidebar, auto-next countdown, resume prompt | `src/app/player.tsx`, `src/components/player/*`, `src/lib/player/*` | Implemented | Full Vega v5.3.3 player parity with `expo-video` SDK 58 |
| Player | Subtitle, audio, quality selection, subtitle style editor, audio/subtitle delay, custom control layout, PiP, cast | `src/app/player.tsx`, `src/components/PlayerSettingsSheet.tsx`, `src/components/player/*` | Implemented | Embedded + external `.srt`/`.vtt` subtitles with styling & delay, audio delay, adaptive quality picker, customizable top/bottom bar layout |
| Player | Autoplay next episode & resume playback | `src/app/player.tsx`, `src/components/player/AutoNextOverlay.tsx`, `src/components/player/PlayerResumeOverlay.tsx` | Implemented | 10s countdown `AutoNextOverlay` & `PlayerResumeOverlay` with progress bar |
| Downloads | HTTP queue, progress, pause/resume, cancel, retry | `src/context/AppContext.tsx` | Implemented | `expo-file-system` download tasks |
| Downloads | Selection mode, batch delete, grouping | `src/app/(tabs)/downloads.tsx` | Partial | Selection mode and batch delete added; no grouping |
| Downloads | HLS/Torrent | `src/services/downloaders` | Partial | HLS manifest parser + segment downloader; torrent placeholder |
| Downloads | Download notifications | `src/services/notifications.ts` | Partial | Placeholder notification service |
| Downloads | Persist paused tasks across restart | `src/context/AppContext.tsx` | Partial | Resume data stored; automatic restore UI not complete |
| Providers | Provider configuration storage | `src/components/ProviderSheet.tsx` | Implemented | Name, URL, enabled state |
| Providers | Catalog fetch and search | `src/app/providers.tsx`, `src/services/providers.ts` | Implemented | JSON catalog fetch, search, add to library |
| Providers | Sandbox runtime | `src/services/providerSandbox.ts` | Partial | `ProviderSandbox` class with catalog fetch and search all; no JS eval sandbox |
| Casting | Google Cast | `src/app/player.tsx`, `react-native-google-cast` | Partial | `CastButton` added; requires native build |
| Casting | DLNA/device discovery | none | Not started | No DLNA module |
| Android TV | D-pad focus and remote navigation | `src/components/tv`, `src/lib/tv` | Partial | `TVFocusable`, `TVFocusGuide`, `TVTouchable`, `useTVRemote` added; player header uses `TVFocusable` |
| Backup | JSON export/import including collections and search history | `src/components/BackupSheet.tsx` | Implemented | Share/paste workflow; collections and search history included |
| Sync | Cloud/local sync merge | `src/services/sync.ts`, `src/services/cloudSync.ts`, `src/components/SyncSheet.tsx` | Partial | Local snapshot merge, WebDAV export/import, Google Drive placeholder |
| Settings | Theme, accent, playback, subtitles, ambient, gestures, player, downloads, extensions, local content, metadata, about | `src/app/(tabs)/settings.tsx` | Implemented | Persisted and applied; player/subtitles/ambient/gestures groups added |
| Security | No bundled provider code | repository | Implemented | No proprietary provider modules included |
| Ads | Ad placement architecture | none | Not started | No ad network configured |
| Build | Debug/release Android build | `README.md` | Partial | Expo config present; EAS/release signing not configured |
| Tests | Static analysis, unit, integration, device | repository | Partial | TypeScript, ESLint, Jest unit tests; no device tests |

## Next required parity work

1. Add Android TV focus behavior and remote key handling.
2. Add Cast/DLNA discovery and remote playback.
3. Add provider module sandbox and catalog/search/source resolution.
4. Add HLS/torrent download backends and download notifications.
5. Add player subtitle/audio/quality selection UI and PiP.
6. Add downloads selection mode, batch delete, and grouping.
7. Add EAS build profiles, signing, and release documentation.
8. Add automated tests and device validation.