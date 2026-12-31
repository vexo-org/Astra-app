export type MediaKind = 'movie' | 'series' | 'video';

export type MediaSource =
  | { type: 'local'; uri: string; fileName?: string }
  | { type: 'url'; uri: string };

export interface SkipInterval {
  from: number;
  to: number;
  title?: string;
}

export interface Episode {
  id: string;
  title: string;
  seasonNumber?: number;
  episodeNumber?: number;
  description?: string;
  thumbnailUri?: string;
  source: MediaSource;
  durationSeconds?: number;
  skip?: SkipInterval[];
}

export interface MediaItem {
  id: string;
  title: string;
  description?: string;
  year?: number;
  genres?: string[];
  kind: MediaKind;
  source: MediaSource;
  posterUri?: string;
  backdropUri?: string;
  logoUri?: string;
  durationSeconds?: number;
  sizeBytes?: number;
  runtimeMinutes?: number;
  rating?: number;
  tags?: string[];
  episodes?: Episode[];
  collectionIds?: string[];
  providerId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Collection {
  id: string;
  name: string;
  icon?: string;
  color?: string;
  createdAt: number;
}

export interface WatchProgress {
  mediaId: string;
  positionSeconds: number;
  durationSeconds: number;
  updatedAt: number;
}

export interface ContinueWatchingEntry {
  id: string;
  title: string;
  episodeTitle?: string;
  seasonTitle?: string;
  type: string;
  poster?: string;
  background?: string;
  providerValue: string;
  infoUrl: string;
  link?: string;
  positionSeconds: number;
  durationSeconds: number;
  updatedAt: number;
}

export type DownloadStatus =
  | 'queued'
  | 'active'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface DownloadRecord {
  id: string;
  mediaId?: string;
  posterUri?: string;
  background?: string;
  synopsis?: string;
  episodeName?: string;
  seasonTitle?: string;
  provider?: string;
  infoUrl?: string;
  sourceLink?: string;
  sourceType?: string;
  title: string;
  url: string;
  headers?: Record<string, string>;
  fileType?: string;
  downloadLocation?: {
    type: 'saf' | 'path';
    uri?: string;
    path?: string;
    label?: string;
  };
  destinationUri?: string;
  status: DownloadStatus;
  progress: number;
  totalBytes?: number;
  bytesWritten?: number;
  speed?: number;
  error?: string;
  createdAt: number;
  updatedAt: number;
  resumeState?: unknown;
}

export type ThemeMode = 'dark' | 'light' | 'system';
export type AccentName = 'white' | 'tomato' | 'gray' | 'blue' | 'lavender';
export type AccentSource = 'wallpaper' | 'custom';
export type LauncherIcon = 'white' | 'tomato' | 'gray' | 'blue' | 'lavender';

export interface AppSettings {
  themeMode: ThemeMode;
  accent: AccentName;
  accentSource: AccentSource;
  dynamicInfoAccent: boolean;
  launcherIcon: LauncherIcon;
  autoplayNext: boolean;
  backgroundPlayback: boolean;
  pictureInPicture: boolean;
  downloadConcurrency: number;
  wifiOnlyDownloads: boolean;
  showPlayerControls: boolean;
  defaultPlaybackSpeed: number;
  skipForwardSeconds: number;
  skipBackwardSeconds: number;
  subtitleFontSize: number;
  subtitleTextColor: string;
  subtitleBackgroundColor: string;
  subtitleOpacity: number;
  subtitleBottomPadding: number;
  ambientEnabled: boolean;
  ambientIntensity: number;
  showTimeRemaining: boolean;
  swipeGestures: boolean;
  volumeBoost: boolean;
  controlStyle: string;
  playerControlAppearance?: import('../lib/player/controlStyle').PlayerControlAppearance;
  subtitleStyle: string;
  subtitleFontFamily: string;
  subtitleEdgeType: 'outline' | 'dropShadow' | 'raised' | 'depressed' | 'none';
  subtitleEdgeColor: string;
  subtitleOutlineWidth: number;
  subtitleTextOpacity: number;
  doubleTapSeek: boolean;
  controlTimeout: number;
  alwaysCast: boolean;
  askLocalFileFirst: boolean;
  sleepTimerMinutes: number;
  playerControlLayout?: import('../lib/player/controlLayout').PlayerControlLayout;
  subtitleDelayMs?: number;
  audioDelayMs?: number;
  subtitleQuickStyle?: import('../components/player/PlayerSubtitleStyleEditor').SubtitleQuickStyle;
  playerContentFit?: 'none' | 'cover' | 'stretch' | 'contain';
  dohProvider: string;
  dohCustomUrl?: string;
  warpEnabled: boolean;
  byeDpiEnabled: boolean;
  byeDpiArgs: string;
  webViewProxyEnabled?: boolean;
  externalPlayerProxyEnabled?: boolean;
  openVideosFromOtherApps: boolean;
  useExternalPlayer: boolean;
  playerAutoRotate: boolean;
  parallelStreaming: boolean;
  torrentFullDownload: boolean;
  autoDownloadUpdates: boolean;
  autoCheckUpdates: boolean;
  updateChannel: 'stable' | 'beta';
  otaUpdates: boolean;
  ambientSpread: number;
  ambientResponseMs: number;
  hideSeekButtons: boolean;
  showMediaControls: boolean;
  bufferSizeMs: number;
  forwardBufferMB: number;
  backBufferMB: number;
}

export interface ProviderConfig {
  id: string;
  name: string;
  description?: string;
  baseUrl: string;
  enabled: boolean;
  type?: 'json' | 'custom';
  version?: string;
  author?: string;
  createdAt: number;
}

export interface PersistedAppData {
  version: number;
  media: MediaItem[];
  watchlist: string[];
  progress: Record<string, WatchProgress>;
  downloads: DownloadRecord[];
  settings: AppSettings;
  providers: ProviderConfig[];
  collections: Collection[];
  searchHistory: string[];
  continueWatching: ContinueWatchingEntry[];
}