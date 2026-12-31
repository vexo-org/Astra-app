import { mainStorage } from '../lib/storage/storageService';
import { defaultPlayerControlAppearance } from '../lib/player/controlStyle';
import type { AppSettings, PersistedAppData } from '../types';

const STORAGE_KEY = 'veda.app-data.v1';
const MIGRATION_ANTIDPI_KEY = 'veda.antidpi.default.v1';
const MIGRATION_TORRENT_FULL_KEY = 'veda.torrentFull.default.v1';
const MIGRATION_AUTOPLAY_NEXT_KEY = 'veda.autoplayNext.default.v1';
const MIGRATION_AUTO_DOWNLOAD_KEY = 'veda.autoDownloadUpdates.default.v1';

export const defaultSettings: AppSettings = {
  themeMode: 'dark',
  accent: 'white',
  accentSource: 'custom',
  dynamicInfoAccent: true,
  launcherIcon: 'white',
  autoplayNext: true,
  backgroundPlayback: false,
  pictureInPicture: false,
  downloadConcurrency: 2,
  wifiOnlyDownloads: false,
  showPlayerControls: true,
  defaultPlaybackSpeed: 1,
  skipForwardSeconds: 10,
  skipBackwardSeconds: 10,
  subtitleFontSize: 16,
  subtitleTextColor: '#FFFFFF',
  subtitleBackgroundColor: '#000000',
  subtitleOpacity: 1,
  subtitleBottomPadding: 10,
  ambientEnabled: false,
  ambientIntensity: 0.5,
  showTimeRemaining: false,
  swipeGestures: true,
  volumeBoost: true,
  controlStyle: 'Default',
  playerControlAppearance: defaultPlayerControlAppearance(),
  subtitleStyle: 'Default',
  subtitleFontFamily: 'default',
  subtitleEdgeType: 'outline',
  subtitleEdgeColor: '#000000',
  subtitleOutlineWidth: 2,
  subtitleTextOpacity: 1,
  doubleTapSeek: true,
  controlTimeout: 5,
  alwaysCast: false,
  askLocalFileFirst: false,
  sleepTimerMinutes: 0,
  playerContentFit: 'none',
  dohProvider: 'cloudflare',
  warpEnabled: false,
  byeDpiEnabled: true,
  byeDpiArgs: '',
  webViewProxyEnabled: true,
  externalPlayerProxyEnabled: true,
  openVideosFromOtherApps: true,
  useExternalPlayer: false,
  playerAutoRotate: false,
  parallelStreaming: false,
  torrentFullDownload: true,
  autoDownloadUpdates: true,
  autoCheckUpdates: true,
  updateChannel: 'stable',
  otaUpdates: true,
  ambientSpread: 1,
  ambientResponseMs: 100,
  hideSeekButtons: false,
  showMediaControls: true,
  bufferSizeMs: 0,
  forwardBufferMB: 64,
  backBufferMB: 0,
};

export const emptyAppData: PersistedAppData = {
  version: 1,
  media: [],
  watchlist: [],
  progress: {},
  downloads: [],
  settings: defaultSettings,
  providers: [],
  collections: [],
  searchHistory: [],
  continueWatching: [],
};

function mergePersisted(value: Partial<PersistedAppData> | null): PersistedAppData {
  return {
    version: 1,
    media: Array.isArray(value?.media) ? value.media : [],
    watchlist: Array.isArray(value?.watchlist) ? value.watchlist : [],
    progress: value?.progress && typeof value.progress === 'object' ? value.progress : {},
    downloads: Array.isArray(value?.downloads) ? value.downloads : [],
    settings: { ...defaultSettings, ...(value?.settings ?? {}) },
    providers: Array.isArray(value?.providers) ? value.providers : [],
    collections: Array.isArray(value?.collections) ? value.collections : [],
    searchHistory: Array.isArray(value?.searchHistory) ? value.searchHistory : [],
    continueWatching: Array.isArray(value?.continueWatching) ? value.continueWatching : [],
  };
}

export async function loadAppData(): Promise<PersistedAppData> {
  try {
    const raw = mainStorage.getString(STORAGE_KEY);
    if (!raw) return emptyAppData;
    const merged = mergePersisted(JSON.parse(raw) as Partial<PersistedAppData>);
    try {
      const migrated = mainStorage.getString(MIGRATION_ANTIDPI_KEY);
      if (!migrated) {
        merged.settings = { ...merged.settings, byeDpiEnabled: true };
        mainStorage.setString(MIGRATION_ANTIDPI_KEY, '1');
      }
    } catch (error) {
      console.warn('[VEDA] AntiDPI migration failed', error);
    }
    try {
      // Vega parity: "Download full torrent" is ON by default. Force it on once
      // for installs that persisted the old default (false) before this change.
      const torrentMigrated = mainStorage.getString(MIGRATION_TORRENT_FULL_KEY);
      if (!torrentMigrated) {
        merged.settings = { ...merged.settings, torrentFullDownload: true };
        mainStorage.setString(MIGRATION_TORRENT_FULL_KEY, '1');
      }
    } catch (error) {
      console.warn('[VEDA] Torrent full-download migration failed', error);
    }
    try {
      // Vega parity: "Autoplay next episode" is ON by default. Force it on once
      // for installs that persisted the old default (false) before this change.
      const autoplayMigrated = mainStorage.getString(MIGRATION_AUTOPLAY_NEXT_KEY);
      if (!autoplayMigrated) {
        merged.settings = { ...merged.settings, autoplayNext: true };
        mainStorage.setString(MIGRATION_AUTOPLAY_NEXT_KEY, '1');
      }
    } catch (error) {
      console.warn('[VEDA] Autoplay-next migration failed', error);
    }
    try {
      // Vega parity: "Download updates in Veda" is ON by default. Force it on
      // once for installs that persisted the old default (false) before this change.
      const autoDownloadMigrated = mainStorage.getString(MIGRATION_AUTO_DOWNLOAD_KEY);
      if (!autoDownloadMigrated) {
        merged.settings = { ...merged.settings, autoDownloadUpdates: true };
        mainStorage.setString(MIGRATION_AUTO_DOWNLOAD_KEY, '1');
      }
    } catch (error) {
      console.warn('[VEDA] Auto-download updates migration failed', error);
    }
    return merged;
  } catch (error) {
    console.warn('[VEDA] Failed to load app data', error);
    return emptyAppData;
  }
}

export async function saveAppData(data: PersistedAppData) {
  try {
    mainStorage.setString(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.warn('[VEDA] Failed to save app data', error);
  }
}

export async function clearAppData() {
  try {
    mainStorage.delete(STORAGE_KEY);
  } catch (error) {
    console.warn('[VEDA] Failed to clear app data', error);
  }
}

export const OTA_DISMISSED_ID_KEY = 'veda.ota.dismissedId.v1';

export function isOtaUpdatesEnabled(): boolean {
  try {
    const data = mainStorage.getString(STORAGE_KEY);
    if (!data) return false;
    const parsed = JSON.parse(data) as { settings?: { otaUpdates?: boolean } };
    return parsed.settings?.otaUpdates === true;
  } catch {
    return false;
  }
}

export function getOtaDismissedId(): string | undefined {
  try {
    return mainStorage.getString(OTA_DISMISSED_ID_KEY);
  } catch {
    return undefined;
  }
}

export function setOtaDismissedId(id: string | undefined): void {
  try {
    if (id === undefined) {
      mainStorage.delete(OTA_DISMISSED_ID_KEY);
    } else {
      mainStorage.setString(OTA_DISMISSED_ID_KEY, id);
    }
  } catch {}
}

export { STORAGE_KEY };