import { mainStorage } from '../lib/storage/storageService';
import { defaultPlayerControlAppearance } from '../lib/player/controlStyle';
import type { AppSettings, PersistedAppData } from '../types';

const STORAGE_KEY = 'astra.app-data.v1';
const MIGRATION_ANTIDPI_KEY = 'astra.antidpi.default.v1';

export const defaultSettings: AppSettings = {
  themeMode: 'dark',
  accent: 'white',
  accentSource: 'custom',
  dynamicInfoAccent: true,
  launcherIcon: 'white',
  autoplayNext: false,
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
  openVideosFromOtherApps: true,
  useExternalPlayer: false,
  torrentFullDownload: false,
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
      console.warn('[ASTRA] AntiDPI migration failed', error);
    }
    return merged;
  } catch (error) {
    console.warn('[ASTRA] Failed to load app data', error);
    return emptyAppData;
  }
}

export async function saveAppData(data: PersistedAppData) {
  try {
    mainStorage.setString(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.warn('[ASTRA] Failed to save app data', error);
  }
}

export async function clearAppData() {
  try {
    mainStorage.delete(STORAGE_KEY);
  } catch (error) {
    console.warn('[ASTRA] Failed to clear app data', error);
  }
}

export { STORAGE_KEY };