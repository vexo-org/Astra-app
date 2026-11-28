# ASTRA

ASTRA is an independent media library and player application built with Expo/React Native. It is not a rename or redistribution of the reference Vega application.

## Run

```bash
cd C:\Users\hp\Desktop\ASTRA
npm install
npx expo start --clear
```

Open the project with Expo Go or a development build. Native video background playback and Picture-in-Picture require a development build because the `expo-video` config plugin is enabled.<img width="1080" height="2400" alt="190940" src="https://github.com/user-attachments/assets/1de1ce4d-8dd0-4c93-9423-7b625d799fba" />


## Implemented in this revision

- Expo Router app shell with Home, Search, Library, Downloads, Settings, Details, and Player routes.
- Persistent on-device library, watchlist, progress, downloads, settings, and provider configurations using AsyncStorage.
- Local video import through the system document picker.
- Direct stream URL playback through `expo-video`.
- Custom player overlay with play/pause, skip, seek bar, speed, fullscreen, PiP, progress restoration, and background playback configuration.
- HTTP download queue with progress, pause/resume, cancel, retry, completion, and removal.
- Theme, accent, playback, skip interval, download concurrency, provider configuration, and JSON backup/restore settings.
- Independent ASTRA application identity and package identifier.

## Verification

```bash
npx tsc --noEmit
npx eslint .
npx expo start --clear
curl "http://localhost:8081/.expo/.virtual-metro-entry.bundle?platform=android&dev=true&minify=false"
```

Current status: TypeScript passes, ESLint passes, Android Metro bundle returns HTTP 200, and Expo Doctor passes 19/20 checks. The remaining doctor warning is that `.expo/` is not recognized as Git-ignored in this workspace; `.gitignore` already contains `.expo/`.

## Scope note

This revision is the functional foundation. It does not yet include Android TV remote navigation, Google Cast/DLNA discovery, external provider module execution, HLS/Torrent download engines, download notifications, ads, or release signing. Those are tracked in `ASTRA_FEATURE_PARITY_MATRIX.md`.
