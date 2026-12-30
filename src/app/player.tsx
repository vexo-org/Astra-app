import { Ionicons, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import AnimatedHourglass from '../components/ui/AnimatedHourglass';
import LoadingIndicator from '../components/ui/LoadingIndicator';
import GoogleCast, { CastButton } from 'react-native-google-cast';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as KeepAwake from 'expo-keep-awake';
import * as NavigationBar from 'expo-navigation-bar';
import * as Brightness from 'expo-brightness';
import { VolumeManager } from 'react-native-volume-manager';
import { getPlayerVolumeLevels } from '../lib/playerVolume';
import { openExternalApp } from '../lib/externalApps';
import { SystemBars } from 'react-native-edge-to-edge';
import Video from 'react-native-video';

import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../lib/navigation/navigationRef';
import type { AppScreenProps } from '../lib/navigation/navigationRef';
import Orientation from 'react-native-orientation-locker';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import {
  Animated,
  NativeModules,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  DeviceEventEmitter,
  StatusBar,
  AppState,
  AppStateStatus,
  ToastAndroid,
  useWindowDimensions,
} from 'react-native';
import ReanimatedAnimated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedProps,
  withTiming,
} from 'react-native-reanimated';
// animate the RNV `videoZoom` prop on Android (CSS transform does
// not zoom the video surface there). On iOS the transform-based scale is used.
const AnimatedVideo = ReanimatedAnimated.createAnimatedComponent(Video);
import { AutoNextOverlay } from '../components/player/AutoNextOverlay';
import { PlayerEpisodeSidebar } from '../components/player/PlayerEpisodeSidebar';
import { PlayerGestures } from '../components/player/PlayerGestures';
import { PlayerMoreMenu } from '../components/player/PlayerMoreMenu';
import { PlayerResumeOverlay } from '../components/player/PlayerResumeOverlay';
import { PlayerSeekBar } from '../components/player/PlayerSeekBar';
import {
  DEFAULT_SUBTITLE_QUICK_STYLE,
  type SubtitleQuickStyle,
} from '../components/player/PlayerSubtitleStyleEditor';
import { PlayerSubtitleOverlay } from '../components/player/PlayerSubtitleOverlay';
import { PlayerSettingsSheet, type SettingsTab } from '../components/PlayerSettingsSheet';
import { CastDeviceSheet } from '../components/player/CastDeviceSheet';
import { TVFocusable, TVFocusPressable } from '../components/tv';
import { usePlayerTVControls } from '../lib/tv/usePlayerTVControls';
import { useApp, useTheme } from '../context/AppContext';
import {
  getTopControlLimit,
  normalizePlayerControlLayout,
  PLAYER_CONTROL_META,
  type PlayerControlId,
  type PlayerControlLayout,
} from '../lib/player/controlLayout';
import { normalizePlayerControlAppearance } from '../lib/player/controlStyle';
import { getPlaybackQuality } from '../lib/player/playbackQuality';
import {
  adjustSleepTimer,
  getSleepMinutesLeft,
  getSleepOptionLabel,
  isSleepDeadlineReached,
  shouldStopAtEpisodeEnd,
  SLEEP_TIMER_OFF,
  startSleepTimer,
  type SleepTimerOption,
  type SleepTimerState,
} from '../lib/player/sleepTimer';
import {
  languageLabel,
  parseSubtitleContent,
  type ParsedExternalSubtitle,
} from '../lib/player/subtitles';
import {
  getNextEpisode,
  isWatched,
  type PlayerEpisodeItem,
} from '../lib/player/upNext';
import type { EpisodeLink, SkipInterval, Stream } from '../lib/providers/types';
import { providerManager } from '../lib/services/ProviderManager';
import { setVideoDecoderMode, resolveVideoTag, useRNVPlayer, type RNVPlayerTextTrack, type RNVPlayerVideoTrack } from '../lib/player/useRNVPlayer';
import { throwIfProviderAborted } from '../lib/sandbox/abort';
import { recordVisit } from '../lib/player/watchHistory';
import { radii, spacing } from '../theme';

const BOTTOM_CONTROL_ICON_COLOR = 'rgba(255,255,255,0.94)';

function guessContentType(url: string): 'auto' | 'hls' | 'dash' | 'progressive' {
  const lower = url.toLowerCase().split('?')[0];
  if (lower.includes('.m3u8')) return 'hls';
  if (lower.includes('.mpd')) return 'dash';
  if (lower.endsWith('.mp4') || lower.endsWith('.m4v') || lower.endsWith('.webm')) {
    return 'progressive';
  }
  return 'auto';
}

// react-native-video forces the source content type from this value by calling
// Util.inferContentType("." + type) natively. Only real file extensions are
// recognized (".m3u8" => HLS, ".mpd" => DASH); anything else (including the
// strings "hls"/"dash"/"auto"/"progressive") falls back to the progressive
// extractor. Return the native extension, or undefined to let RNV infer it
// from the URL (correct for .mp4/.mkv/.webm and the progressive default).
function guessRnvSourceType(url: string): 'm3u8' | 'mpd' | undefined {
  const lower = url.toLowerCase().split('?')[0];
  if (lower.includes('.m3u8')) return 'm3u8';
  if (lower.includes('.mpd')) return 'mpd';
  return undefined;
}

function formatClockTime(): string {
  const now = new Date();
  let hours = now.getHours();
  const minutes = now.getMinutes().toString().padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${hours}:${minutes} ${ampm}`;
}

// read params straight from React Navigation's route (NativeStackScreenProps),
// Player (`const Player = ({ route }: Props)` → `route.params.X`).
type PlayerParams = {
  id?: string;
  episodeId?: string;
  link?: string;
  provider?: string;
  type?: string;
  title?: string;
  episodeTitle?: string;
  image?: string;
  sourceLink?: string;
  episodeLink?: string;
  episodesMeta?: string;
  url?: string;
  streams?: string;
  seasonTitle?: string;
  positionSeconds?: number;
};

export default function PlayerScreen({ route }: AppScreenProps<'Player'>) {
  const params = route.params as PlayerParams;
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { data, updateProgress, updateSettings, upsertContinueWatching, updateContinueWatchingProgress } = useApp();
  const { accent, colors } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const topControlLimit = useMemo(() => getTopControlLimit(screenWidth), [screenWidth]);

  const isProviderMode = Boolean(params.provider && params.link);
  const providerValue = params.provider?.trim() || '';
  const providerLink = params.link?.trim() || '';
  const streamType = params.type?.trim() || 'movie';

  const [streams, setStreams] = useState<(Stream & { name?: string; server?: string })[]>([]);
  const [selectedStreamIndex, setSelectedStreamIndex] = useState(0);
  // processedStreamUrl set immediately from resolved link so video starts without blocking UI
  const [processedStreamUrl, setProcessedStreamUrl] = useState<string>('');
  const [isResolvingStream, setIsResolvingStream] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // Material 3 Expressive loading animation
  const loadingOpacity = useSharedValue(0);
  const loadingScale = useSharedValue(0);

  const [showControls, setShowControls] = useState(true);
  const [controlsVisibleAt, setControlsVisibleAt] = useState(() => Date.now());
  const [screenLocked, setScreenLocked] = useState(false);
  // when locked, controls hide; tapping the screen reveals the unlock
  // button (showUnlockButton) which auto-hides after 10s.
  const [showUnlockButton, setShowUnlockButton] = useState(false);
  const unlockButtonTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // unlock button slide+fade animation (translateY -150 → 0, opacity 0 → 1).
  const lockButtonTranslateY = useSharedValue(-150);
  const lockButtonOpacity = useSharedValue(0);
  const lockButtonStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: lockButtonTranslateY.value }],
    opacity: lockButtonOpacity.value,
  }));
  useEffect(() => {
    const shouldShow = screenLocked && showUnlockButton;
    lockButtonTranslateY.value = withTiming(shouldShow ? 0 : -150, { duration: 250 });
    lockButtonOpacity.value = withTiming(shouldShow ? 1 : 0, { duration: 250 });
  }, [screenLocked, showUnlockButton, lockButtonTranslateY, lockButtonOpacity]);
  useEffect(
    () => () => {
      if (unlockButtonTimerRef.current) clearTimeout(unlockButtonTimerRef.current);
    },
    [],
  );
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [sheetType, setSheetType] = useState<SettingsTab>('playback');
  const [moreMenuVisible, setMoreMenuVisible] = useState(false);
  const [episodesSidebarVisible, setEpisodesSidebarVisible] = useState(false);
  const [sidebarSlideAnim] = useState(() => new Animated.Value(340));
  const [clockTime, setClockTime] = useState(formatClockTime);
  const [skipPillFocused, setSkipPillFocused] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setClockTime(formatClockTime());
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [bufferedPosition, setBufferedPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const playbackRetryRef = useRef(0);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [videoRange, setVideoRange] = useState<'sdr' | 'hlg' | 'pq'>('sdr');

  const [playbackRate, setPlaybackRate] = useState(
    data.settings.defaultPlaybackSpeed > 0 ? data.settings.defaultPlaybackSpeed : 1,
  );
  const boostSpeedRef = useRef<number | null>(null);
  const [boostingSpeed, setBoostingSpeed] = useState(false);
  // Always-current playback rate for use inside effects without making the
  // source-loading effect depend on it (a rate change must not reload video).
  const playbackRateRef = useRef(1);
  playbackRateRef.current = playbackRate;
  const [volume, setVolume] = useState(1);
  const [screenBrightness, setScreenBrightness] = useState(0.85);
  const maxVolume = data.settings.volumeBoost ? 2 : 1;
  const lastTimeStateRef = useRef(0);
  const lastSystemVolumeRef = useRef<number | null>(null);

  const [sleepTimer, setSleepTimer] = useState<SleepTimerState>(SLEEP_TIMER_OFF);
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);
  const [sleepToast, setSleepToast] = useState<string | null>(null);
  const [decoderMode, setDecoderMode] = useState<'hardware' | 'software'>('hardware');
  const [decoderToast, setDecoderToast] = useState<string | null>(null);
  // single player toast for lock/unlock (reuses toastPill/toastText).
  const [lockToast, setLockToast] = useState<string | null>(null);
  const decoderModeRef = useRef<'hardware' | 'software'>('hardware');
  const decoderSwitchBusyRef = useRef(false);
  const decoderRestartRef = useRef(false);
  const manualDecoderModeRef = useRef<'hardware' | 'software' | null>(null);
  const watchHistoryVisitedRef = useRef<string>(null);

  useEffect(() => { decoderModeRef.current = decoderMode; }, [decoderMode]);

  useEffect(() => {
    const listener = DeviceEventEmitter.addListener(
      'VegaVideoDecoderFallback',
      (event: {mode?: string; details?: string}) => {
        if (event.details) console.warn('[VedaDecoder]', event.details);
        decoderRestartRef.current = true;
        if (event.mode === 'software' || event.mode === 'hardware') {
          setDecoderMode(event.mode);
          decoderModeRef.current = event.mode;
        }
        if (event.mode === 'software') {
          setDecoderToast('Using software decoding (SW) for this video.');
        }
        setTimeout(() => setDecoderToast(null), 2500);
        manualDecoderModeRef.current = null;
      },
    );
    return () => listener.remove();
  }, []);

  const [subtitleDelayMs, setSubtitleDelayMs] = useState(data.settings.subtitleDelayMs ?? 0);
  const [audioDelayMs, setAudioDelayMs] = useState(data.settings.audioDelayMs ?? 0);
  const [subtitleQuickStyle, setSubtitleQuickStyle] = useState<SubtitleQuickStyle>(
    data.settings.subtitleQuickStyle ?? {
      ...DEFAULT_SUBTITLE_QUICK_STYLE,
      fontSize: data.settings.subtitleFontSize || DEFAULT_SUBTITLE_QUICK_STYLE.fontSize,
      textColor: data.settings.subtitleTextColor || DEFAULT_SUBTITLE_QUICK_STYLE.textColor,
      textOpacity: data.settings.subtitleOpacity ?? DEFAULT_SUBTITLE_QUICK_STYLE.textOpacity,
      paddingBottom:
        data.settings.subtitleBottomPadding ?? DEFAULT_SUBTITLE_QUICK_STYLE.paddingBottom,
    },
  );

  const [showTimeRemaining, setShowTimeRemaining] = useState(
    data.settings.showTimeRemaining,
  );
  const [doubleTapSeekEnabled, setDoubleTapSeekEnabled] = useState(
    data.settings.doubleTapSeek,
  );
  const [autoplayNext, setAutoplayNext] = useState(data.settings.autoplayNext);
  const [contentFit, setContentFit] = useState<'none' | 'cover' | 'stretch' | 'contain'>(
    data.settings.playerContentFit ?? 'none',
  );
  const [rawControlLayout, setRawControlLayout] = useState<PlayerControlLayout>(
    () => normalizePlayerControlLayout(data.settings.playerControlLayout, topControlLimit),
  );
  const controlLayout = useMemo(
    () => normalizePlayerControlLayout(rawControlLayout, topControlLimit),
    [rawControlLayout, topControlLimit],
  );
  const controlScale = normalizePlayerControlAppearance(data.settings.playerControlAppearance).scale;
  const setControlLayout = setRawControlLayout;

  const [externalSubtitles, setExternalSubtitles] = useState<ParsedExternalSubtitle[]>([]);
  const [activeExternalSubtitleId, setActiveExternalSubtitleId] = useState<string | null>(null);
  const [subtitleTracks, setSubtitleTracks] = useState<RNVPlayerTextTrack[]>([]);
  const [selectedSubtitleTrack, setSelectedSubtitleTrack] = useState<RNVPlayerTextTrack | null>(null);
  const [savedPositionPrompt, setSavedPositionPrompt] = useState<number | null>(null);
  const [autoNextVisible, setAutoNextVisible] = useState(false);
  const [providerEpisodes, setProviderEpisodes] = useState<PlayerEpisodeItem[]>([]);

  const media = isProviderMode
    ? undefined
    : data.media.find((item) => item.id === params.id);

  const [subtitleSearchQuery, setSubtitleSearchQuery] = useState<string>(params.title || media?.title || '');

  // autofill subtitle search query from media title when media changes
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setSubtitleSearchQuery(params.title || media?.title || '');
  }, [params.title, media?.title]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const localEpisodes = useMemo<PlayerEpisodeItem[]>(() => {
    if (isProviderMode || !media?.episodes) return [];
    return media.episodes.map((ep) => ({
      id: ep.id,
      title: ep.title,
      description: ep.description,
      thumbnailUri: ep.thumbnailUri,
      episodeNumber: ep.episodeNumber,
      seasonNumber: ep.seasonNumber,
      durationSeconds: ep.durationSeconds,
      source: ep.source,
      skip: ep.skip,
    }));
  }, [isProviderMode, media]);

  const activeEpisodes = isProviderMode ? providerEpisodes : localEpisodes;
  const episode = !isProviderMode && params.episodeId
    ? media?.episodes?.find((item) => item.id === params.episodeId)
    : undefined;

  const activeStream = streams[selectedStreamIndex];
  // directSourceUri is the only gate for video rendering
  const directSourceUri = !isProviderMode
    ? episode?.source.uri ?? media?.source.uri
    : processedStreamUrl || activeStream?.link;

  const displayTitle = isProviderMode
    ? params.title || 'Now Playing'
    : episode?.title ?? media?.title ?? 'Now playing';
  const displaySubtitle = isProviderMode
    ? params.episodeTitle || activeStream?.name || activeStream?.server || providerValue
    : episode && media
      ? `${media.title}${episode.seasonNumber ? ` S${episode.seasonNumber}` : ''}${episode.episodeNumber ? ` E${episode.episodeNumber}` : ''}`
      : undefined;
  const backdrop = isProviderMode
    ? params.image
    : episode?.thumbnailUri ?? media?.backdropUri ?? media?.posterUri;

  // (externalApps.ts + SeasonList playHandler): when "Use external
  // player" is enabled, hand the resolved stream to an external video app
  // instead of rendering in-app. The stream is resolved by the existing
  // non-blocking resolver, so we launch as soon as directSourceUri is ready.
  const externalLaunchedRef = useRef(false);
  useEffect(() => {
    if (!data.settings.useExternalPlayer) return;
    if (externalLaunchedRef.current) return;
    if (!directSourceUri) return;
    externalLaunchedRef.current = true;
    openExternalApp('player', directSourceUri, 'video/*', activeStream?.headers, displayTitle)
      .catch((error) => {
        console.error('Error opening external player:', error);
        ToastAndroid.show('Failed to open external player', ToastAndroid.SHORT);
        externalLaunchedRef.current = false;
      });
    navigation.goBack();
  }, [data.settings.useExternalPlayer, directSourceUri, activeStream?.headers, displayTitle, navigation]);

  const currentEpisodeId = isProviderMode
    ? (params.episodeLink?.trim() || providerLink)
    : (episode?.id ?? params.episodeId);
  // Continue Watching key for provider (online) playback; null for local.
  const continueWatchingId = isProviderMode ? currentEpisodeId : null;
  const nextEpisode = useMemo(
    () => getNextEpisode(activeEpisodes, currentEpisodeId),
    [activeEpisodes, currentEpisodeId],
  );

  // persist watch progress for BOTH local and provider (online)
  // playback. Provider progress feeds the Continue Watching row via
  // upsertContinueWatching/updateContinueWatchingProgress; local progress uses
  // updateProgress keyed by media id.
  const saveProgress = useCallback(
    (position: number, duration: number) => {
      // Vega parity: record watch history once per episode/title when playback progresses.
      if (position > 0) {
        const visitLink = isProviderMode
          ? params.sourceLink?.trim() || providerLink
          : episode?.source.uri || media?.source.uri || '';
        const visitKey = `${isProviderMode ? providerValue || 'local' : 'local'}::${visitLink || params.title || ''}`;
        if (visitKey && watchHistoryVisitedRef.current !== visitKey) {
          watchHistoryVisitedRef.current = visitKey;
          recordVisit({
            title: media?.title || params.title || 'Video',
            episode:
              !isProviderMode && episode?.title && episode.title !== (media?.title || params.title)
                ? episode.title
                : params.episodeTitle,
            poster: media?.posterUri || params.image,
            provider: isProviderMode ? providerValue || 'local' : 'local',
            link: visitLink,
            at: Date.now(),
            adult: false,
          });
        }
      }
      if (isProviderMode) {
        if (continueWatchingId) {
          updateContinueWatchingProgress(continueWatchingId, position, duration);
        }
        return;
      }
      if (params.id) {
        updateProgress(params.id, position, duration);
      }
    },
    [isProviderMode, continueWatchingId, params.id, params.sourceLink, providerLink, providerValue, episode, media, params.title, params.episodeTitle, params.image, updateContinueWatchingProgress, updateProgress],
  );

  // Seed the Continue Watching entry for provider playback so it shows up even
  // before the first progress tick. upsertContinueWatching preserves any
  // existing saved position, so re-seeding on stream switches is safe.
  useEffect(() => {
    if (
      !isProviderMode ||
      !continueWatchingId ||
      !providerValue ||
      !(params.sourceLink || providerLink)
    ) {
      return;
    }
    upsertContinueWatching({
      id: continueWatchingId,
      title: params.title || 'Now Playing',
      episodeTitle: params.episodeTitle,
      seasonTitle: params.seasonTitle,
      type: streamType,
      poster: params.image,
      background: params.image,
      providerValue,
      infoUrl: params.sourceLink || providerLink,
      link: params.episodeLink?.trim() || providerLink,
      positionSeconds: 0,
      durationSeconds: 0,
      updatedAt: 0,
    });
  }, [
    isProviderMode,
    continueWatchingId,
    providerValue,
    params.sourceLink,
    params.title,
    params.episodeTitle,
    params.seasonTitle,
    params.image,
    params.episodeLink,
    providerLink,
    streamType,
    upsertContinueWatching,
  ]);

  const episodesProgressMap = useMemo(() => {
    const map: Record<string, { positionSeconds: number; durationSeconds: number }> = {};
    for (const ep of activeEpisodes) {
      const prog = data.progress[ep.id];
      if (prog) {
        map[ep.id] = {
          positionSeconds: prog.positionSeconds,
          durationSeconds: prog.durationSeconds,
        };
      }
    }
    if (media) {
      const mainProg = data.progress[media.id];
      if (mainProg) {
        map[media.id] = {
          positionSeconds: mainProg.positionSeconds,
          durationSeconds: mainProg.durationSeconds,
        };
      }
    }
    return map;
  }, [activeEpisodes, media, data.progress]);

  const {
    player,
    videoRef,
    videoProps,
    eventHandlers,
    replace: replaceVideoSource,
  } = useRNVPlayer({
    progressUpdateIntervalMs: 250,
    playInBackground: data.settings.backgroundPlayback,
  });

  // auto-resume provider (online) playback from the saved
  // Continue Watching position. details.tsx passes `positionSeconds` on the
  // Resume action; otherwise fall back to the stored Continue Watching entry.
  // The seek is applied once per episode when the video reports readyToPlay.
  const resumeAppliedRef = useRef(false);
  const providerResumeRef = useRef(0);
  providerResumeRef.current = (() => {
    if (!isProviderMode) return 0;
    const hasPositionParam =
      params.positionSeconds !== undefined &&
      params.positionSeconds !== null &&
      Number.isFinite(Number(params.positionSeconds));
    const fromParam = hasPositionParam ? Number(params.positionSeconds) : undefined;
    const existing = continueWatchingId
      ? data.continueWatching.find((entry) => entry.id === continueWatchingId)
      : undefined;
    // An explicit positionSeconds (including 0 = "start from beginning") always
    // wins; only fall back to the stored Continue Watching entry when the caller
    // did not provide one. This keeps the details "Play" button starting fresh
    // while the "Resume" card still seeks to the saved position.
    const saved = fromParam !== undefined ? fromParam : existing?.positionSeconds ?? 0;
    const dur = existing?.durationSeconds ?? player.duration ?? 0;
    if (!Number.isFinite(saved) || saved <= 5) return 0;
    if (isWatched(saved, dur)) return 0;
    return saved;
  })();
  useEffect(() => {
    resumeAppliedRef.current = false;
  }, [continueWatchingId]);
  useEffect(() => {
    if (!isProviderMode) return undefined;
    const sub = player.addListener('statusChange', (payload: any) => {
      if (payload?.status !== 'readyToPlay') return;
      if (resumeAppliedRef.current) return;
      const target = providerResumeRef.current;
      if (target > 5 && player.currentTime < 5) {
        player.currentTime = target;
        setCurrentTime(target);
        resumeAppliedRef.current = true;
      }
    });
    return () => sub.remove();
  }, [player, isProviderMode]);

  // Pinch-to-zoom. RNV's `videoZoom` prop zooms the video content
  // on Android; on iOS a CSS transform is used instead. 1 = fit to screen.
  const zoomScale = useSharedValue(1);
  const zoomStartScale = useSharedValue(1);
  const videoZoomProps = useAnimatedProps(() => ({
    videoZoom: zoomScale.value,
  }));
  const videoZoomAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: Platform.OS === 'android' ? 1 : zoomScale.value }],
  }));

  if (data.settings.backgroundPlayback) {
    player.staysActiveInBackground = true;
    player.showNowPlayingNotification = true;
  }

  // Update video range when player's video track changes
  useEffect(() => {
    const updateVideoRange = (payload?: { videoTrack: { videoRange?: string } | null }) => {
      const track = payload?.videoTrack ?? player.videoTrack;
      if (track) {
        setVideoRange((track.videoRange as 'sdr' | 'hlg' | 'pq') ?? 'sdr');
      }
    };
    updateVideoRange();
    const sub = player.addListener('videoTrackChange', updateVideoRange);
    return () => sub?.remove();
  }, [player]);

  // Track buffering state from video player status changes 
  useEffect(() => {
    const sub = player.addListener('statusChange', ({ status }) => {
      setIsBuffering(status === 'loading');
    });
    return () => sub?.remove();
  }, [player]);

  const revealControls = useCallback(() => {
    setShowControls(true);
    setControlsVisibleAt(Date.now());
  }, []);

  const playEpisodeById = useCallback(
    (ep: PlayerEpisodeItem) => {
      setAutoNextVisible(false);
      setEpisodesSidebarVisible(false);
      setSavedPositionPrompt(null);
      setCurrentTime(0);
      setDuration(0);
      if (isProviderMode && ep.link) {
        navigation.setParams({
          link: ep.link,
          episodeLink: ep.link,
          episodeTitle: ep.title,
          image: ep.thumbnailUri || backdrop || '',
        });
      } else if (media && ep.source) {
        navigation.setParams({ id: media.id, episodeId: ep.id });
      }
    },
    [isProviderMode, media, navigation, backdrop],
  );

  const playNextEpisodeNow = useCallback(() => {
    if (nextEpisode) {
      playEpisodeById(nextEpisode);
    }
  }, [nextEpisode, playEpisodeById]);

  // Provider episode fetching
  useEffect(() => {
    if (!isProviderMode) {
      return undefined;
    }

    const controller = new AbortController();
    void (async () => {
      if (params.episodesMeta) {
        try {
          const parsed = JSON.parse(params.episodesMeta) as EpisodeLink[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setProviderEpisodes(
              parsed.map((ep, idx) => ({
                id: ep.link || `prov_ep_${idx}`,
                title: ep.title || `Episode ${idx + 1}`,
                description: ep.description,
                thumbnailUri: ep.image,
                episodeNumber: idx + 1,
                seasonNumber: 1,
                link: ep.link,
                skip: ep.skip,
              })),
            );
            return;
          }
        } catch {
          // fallback to fetching
        }
      }

      if (!params.sourceLink && !providerLink && streamType !== 'episode') {
        return;
      }

      // Providers without an episodes module (e.g. YouTube) have no episode list.
      if (!providerManager.supportsEpisodes(providerValue)) {
        return;
      }

      try {
        const eps = await providerManager.getEpisodes({
          url: params.sourceLink?.trim() || providerLink,
          providerValue,
          signal: controller.signal,
        });
        if (!controller.signal.aborted && eps.length > 0) {
          setProviderEpisodes(
            eps.map((ep, idx) => ({
              id: ep.link || `prov_ep_${idx}`,
              title: ep.title || `Episode ${idx + 1}`,
              description: ep.description,
              thumbnailUri: ep.image,
              episodeNumber: idx + 1,
              seasonNumber: 1,
              link: ep.link,
              skip: ep.skip,
            })),
          );
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          console.warn('Failed to fetch provider episodes in player:', err);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [
    isProviderMode,
    params.sourceLink,
    params.episodesMeta,
    providerLink,
    providerValue,
    streamType,
    reloadKey,
  ]);

  // stream resolution: non-blocking, processedStreamUrl set immediately
  useEffect(() => {
    if (!isProviderMode) return undefined;
    const controller = new AbortController();

    void (async () => {
      setProcessedStreamUrl('');
      setStreamError(null);
      setIsResolvingStream(true);

      try {
        throwIfProviderAborted(controller.signal);
        const resolved = await providerManager.getStream({
          link: params.link?.trim() || providerLink,
          type: streamType,
          providerValue,
          signal: controller.signal,
        });
        throwIfProviderAborted(controller.signal);
        if (resolved.length > 0) {
          setStreams(resolved);
          setSelectedStreamIndex(0);
          // set processedStreamUrl immediately so video can start
          const firstLink = resolved[0]?.link;
          setProcessedStreamUrl(firstLink || '');
        } else {
          throw new Error('No playable streams returned by provider.');
        }
      } catch {
        if (!controller.signal.aborted) {
          if (playbackRetryRef.current === 0) {
            playbackRetryRef.current += 1;
            ToastAndroid.show('Playback interrupted, retrying', ToastAndroid.SHORT);
            setTimeout(() => setReloadKey((k) => k + 1), 600);
          } else {
            ToastAndroid.show(
              'Video could not be played, try again later',
              ToastAndroid.SHORT,
            );
            setStreamError('Failed to load stream. Please try again.');
            setIsResolvingStream(false);
          }
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsResolvingStream(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [
    isProviderMode,
    params.link,
    providerLink,
    providerValue,
    streamType,
    reloadKey,
  ]);

  // Material 3 Expressive loading animation
  useEffect(() => {
    const isLoading = isResolvingStream || !processedStreamUrl;
    loadingOpacity.value = withTiming(isLoading ? 1 : 0, { duration: 250 });
    loadingScale.value = withTiming(isLoading ? 1 : 0.92, { duration: 250 });
  }, [isResolvingStream, processedStreamUrl, loadingOpacity, loadingScale]);

  const loadingContainerStyle = useAnimatedStyle(() => ({
    opacity: loadingOpacity.value,
    transform: [{ scale: loadingScale.value }],
  }));

  const activeSkipIntervals = useMemo<SkipInterval[]>(() => {
    if (isProviderMode && activeStream?.skip && activeStream.skip.length > 0) {
      return activeStream.skip;
    }
    return (
      episode?.skip ??
      media?.episodes?.find((e) => e.id === params.episodeId)?.skip ??
      []
    );
  }, [isProviderMode, activeStream, episode, media, params.episodeId]);

  // video renders as soon as directSourceUri exists, no blocking
  useEffect(() => {
    const rawSource: {
      uri: string;
      headers?: Record<string, string>;
      type?: string;
      metadata?: { title?: string; subtitle?: string; artist?: string };
    } | null = directSourceUri
        ? {
          uri: directSourceUri,
          headers:
            isProviderMode && activeStream?.headers && typeof activeStream.headers === 'object'
              ? activeStream.headers
              : undefined,
          // react-native-video forces the source content type from
          // this string by doing Util.inferContentType("." + type) on the native
          // side. Only real file extensions are recognized: ".m3u8" => HLS,
          // ".mpd" => DASH; ".hls"/".dash" would be treated as progressive.
          // The provider gives us the true type ('m3u8'/'mpd'), so prefer that
          // over guessing from the URL — YouTube HLS links have no extension.
          type: (() => {
            if (isProviderMode && activeStream?.type) {
              const t = activeStream.type.trim().toLowerCase();
              if (t === 'm3u8' || t === 'hls') return 'm3u8';
              if (t === 'mpd' || t === 'dash') return 'mpd';
            }
            return guessRnvSourceType(directSourceUri);
          })(),
        }
        : null;

    if (!rawSource) return undefined;
    let active = true;

    const sidecarTracks =
      isProviderMode && activeStream?.subtitles && activeStream.subtitles.length > 0
        ? activeStream.subtitles
        : undefined;

    void (async () => {
      setIsBuffering(true);
      setCurrentTime(0);
      setDuration(0);
      setBufferedPosition(0);
      setSavedPositionPrompt(null);
      setAutoNextVisible(false);

      try {
        replaceVideoSource(rawSource);
        if (!active) return;
        player.playbackRate = playbackRateRef.current;
        player.volume = 1;
        player.play();
        setIsBuffering(false);

        if (sidecarTracks && sidecarTracks.length > 0) {
          const parsed: ParsedExternalSubtitle[] = [];
          for (const st of sidecarTracks) {
            if (!st.uri || !/^https?:\/\//i.test(st.uri)) continue;
            try {
              const res = await fetch(st.uri, {
                headers:
                  activeStream?.headers && typeof activeStream.headers === 'object'
                    ? activeStream.headers
                    : undefined,
              });
              if (res.ok) {
                const text = await res.text();
                const sub = parseSubtitleContent(text, st.title, st.uri);
                if (sub) {
                  parsed.push({ ...sub, language: st.language ?? 'und' });
                }
              }
            } catch {
              // ignore sidecar fetch failure
            }
          }
          if (active && parsed.length > 0) {
            setExternalSubtitles(parsed);
            setActiveExternalSubtitleId(parsed[0].id);
            player.subtitleTrack = null;
            setSelectedSubtitleTrack(null);
          }
        }

        if (
          !isProviderMode &&
          media &&
          params.id &&
          !episode &&
          !isWatched(data.progress[media.id]?.positionSeconds ?? 0, player.duration)
        ) {
          const saved = data.progress[media.id]?.positionSeconds ?? 0;
          if (saved > 12 && saved < player.duration - 15) {
            setSavedPositionPrompt(saved);
          }
        }
      } catch (err) {
        if (active) {
          console.warn('Player load error:', err);
          setStreamError('Failed to load stream. Please try again.');
          setIsBuffering(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [
    directSourceUri,
    isProviderMode,
    activeStream?.link,
    processedStreamUrl,
    player,
    replaceVideoSource,
  ]);

  useEffect(() => {
    const sub = player.addListener('playingChange', ({ isPlaying: playing }) => {
      setIsPlaying(playing);
      if (playing) {
        setIsBuffering(false);
      }
    });
    const statusSub = player.addListener('statusChange', ({ status, error }) => {
      if (status === 'readyToPlay') {
        setDuration(player.duration);
        setIsBuffering(false);
        playbackRetryRef.current = 0;
        setStreamError(null);
        setSubtitleTracks(player.availableSubtitleTracks ?? []);
        setSelectedSubtitleTrack(player.subtitleTrack);
      } else if (status === 'loading') {
        setIsBuffering(true);
      } else if (status === 'error') {
        setIsBuffering(false);
        if (playbackRetryRef.current === 0) {
          playbackRetryRef.current += 1;
          ToastAndroid.show('Playback interrupted, retrying', ToastAndroid.SHORT);
          setTimeout(() => setReloadKey((k) => k + 1), 600);
        } else {
          ToastAndroid.show(
            'Video could not be played, try again later',
            ToastAndroid.SHORT,
          );
          setStreamError('Failed to load stream. Please try again.');
        }
      }
    });
    const rateSub = player.addListener('playbackRateChange', ({ playbackRate: rate }) => {
      // react-native-video emits playbackRate 0 while paused/buffering. Treat
      // that as "no change" so pausing doesn't reset the speed state (and so
      // the source-loading effect, which no longer depends on rate, can't be
      // re-triggered into resuming playback).
      if (!boostSpeedRef.current && typeof rate === 'number' && rate > 0) {
        setPlaybackRate(rate);
      }
    });
    const volSub = player.addListener('volumeChange', ({ volume: v }) => {
      setVolume(v);
    });
    const playToEndSub = player.addListener('playToEnd', () => {
      saveProgress(player.currentTime, player.duration);
      if (shouldStopAtEpisodeEnd(sleepTimer)) {
        player.pause();
        setSleepTimer(SLEEP_TIMER_OFF);
        setSleepMinutesLeft(null);
        return;
      }
      if (nextEpisode) {
        if (autoplayNext) {
          setAutoNextVisible(true);
        }
      }
    });
    const timeSub = player.addListener('timeUpdate', ({ currentTime: time, duration: eventDuration }) => {
      const now = Date.now();
      if (now - lastTimeStateRef.current >= 1000) {
        lastTimeStateRef.current = now;
        setCurrentTime(time);
        setBufferedPosition(player.bufferedPosition);
        // Keep the seek bar's total time in sync. onLoad may report 0 for
        // progressive streams; onProgress later carries the real duration.
        if (typeof eventDuration === 'number' && eventDuration > 0) {
          setDuration((prev) => (eventDuration > prev ? eventDuration : prev));
        }
      }
      if (
        player.playing &&
        player.duration > 0 &&
        Math.floor(time) % 5 === 0
      ) {
        saveProgress(time, player.duration);
      }
    });

    return () => {
      sub.remove();
      statusSub.remove();
      rateSub.remove();
      volSub.remove();
      playToEndSub.remove();
      timeSub.remove();
    };
  }, [
    player,
    saveProgress,
    sleepTimer,
    nextEpisode,
    autoplayNext,
  ]);

  useEffect(() => {
    if (screenLocked || !directSourceUri) {
      return undefined;
    }
    if (!showControls) return undefined;
    const timeoutSec = data.settings.controlTimeout > 0 ? data.settings.controlTimeout : 5;
    const timer = setTimeout(() => {
      setShowControls(false);
    }, timeoutSec * 1000);
    return () => clearTimeout(timer);
  }, [
    showControls,
    controlsVisibleAt,
    screenLocked,
    directSourceUri,
    data.settings.controlTimeout,
  ]);

  useEffect(() => {
    if (sleepTimer.option === 'off') {
      const resetTimer = setTimeout(() => setSleepMinutesLeft(null), 0);
      return () => clearTimeout(resetTimer);
    }
    const tick = () => {
      if (isSleepDeadlineReached(sleepTimer)) {
        player.pause();
        setSleepTimer(SLEEP_TIMER_OFF);
        setSleepMinutesLeft(null);
        setSleepToast('Sleep timer: playback paused');
        setTimeout(() => setSleepToast(null), 3000);
      } else {
        setSleepMinutesLeft(getSleepMinutesLeft(sleepTimer));
      }
    };
    tick();
    const interval = setInterval(tick, 15_000);
    return () => clearInterval(interval);
  }, [sleepTimer, player]);

  useEffect(() => {
    if (episodesSidebarVisible) {
      Animated.timing(sidebarSlideAnim, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(sidebarSlideAnim, {
        toValue: 340,
        duration: 180,
        useNativeDriver: true,
      }).start();
    }
  }, [episodesSidebarVisible, sidebarSlideAnim]);

  useEffect(() => {
    // Vega parity ("Auto-rotate"): when enabled, let the device rotate the player
    // freely; otherwise lock to landscape as before.
    if (data.settings.playerAutoRotate) {
      Orientation.unlockAllOrientations();
    } else {
      Orientation.lockToLandscape();
    }
    void KeepAwake.activateKeepAwakeAsync().catch(() => { });
    if (Platform.OS === 'android') {
      StatusBar.setHidden(true, 'slide');
      SystemBars.setHidden(true);
      NavigationBar.setVisibilityAsync('hidden').catch(() => { });
    }
    return () => {
      saveProgress(player.currentTime, player.duration);
      Orientation.lockToPortrait();
      KeepAwake.deactivateKeepAwake().catch(() => { });
      if (Platform.OS === 'android') {
        StatusBar.setHidden(false, 'slide');
        SystemBars.setHidden(false);
        NavigationBar.setVisibilityAsync('visible').catch(() => { });
      }
    };
  }, [player, saveProgress]);

  const isFullScreenRef = useRef(true);
  useEffect(() => {
    isFullScreenRef.current = true;
  }, []);

  const applyPlayerSystemBars = useCallback(() => {
    if (Platform.OS !== 'android') return;
    StatusBar.setHidden(true, 'slide');
    SystemBars.setHidden(true);
    NavigationBar.setVisibilityAsync('hidden').catch(() => { });
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        applyPlayerSystemBars();
      }
    });
    return () => subscription.remove();
  }, [applyPlayerSystemBars]);

  const [controlsOpacityAnim] = useState(() => new Animated.Value(1));

  useEffect(() => {
    let anim: Animated.CompositeAnimation;
    if (showControls && !screenLocked) {
      anim = Animated.timing(controlsOpacityAnim, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      });
    } else {
      anim = Animated.timing(controlsOpacityAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      });
    }
    anim.start();
    return () => anim.stop();
  }, [showControls, screenLocked, controlsOpacityAnim]);

  const seekTo = useCallback(
    (targetTime: number) => {
      if (!Number.isFinite(targetTime)) return;
      const maxT = player.duration > 0 ? player.duration : targetTime;
      const clamped = Math.max(0, Math.min(maxT, targetTime));
      player.currentTime = clamped;
      setCurrentTime(clamped);
      revealControls();
    },
    [player, revealControls],
  );

  const seekRelative = useCallback(
    (deltaSeconds: number) => {
      const target = player.currentTime + deltaSeconds;
      seekTo(target);
      revealControls();
    },
    [player, seekTo, revealControls],
  );

  const togglePlayPause = useCallback(() => {
    if (player.playing) {
      player.pause();
    } else {
      player.play();
    }
    revealControls();
  }, [player, revealControls]);

  // TV remote control integration for D-pad navigation (rewind, forward, play/pause)
  const videoPositionRef = useRef<{ position: number; duration: number }>({
    position: 0,
    duration: 0,
  });
  useEffect(() => {
    videoPositionRef.current = { position: currentTime, duration: duration || 0 };
  }, [currentTime, duration]);

  const playerRefForTV = useRef<{ seek?: (t: number) => void; play?: () => void; pause?: () => void; currentTime?: number; duration?: number }>(player);

  const {
    isTVControlsVisible: _isTVControlsVisible,
    tvFocusedControl: _tvFocusedControl,
    showTVControls: _showTVControls,
    handleTVSeekForward: _handleTVSeekForward,
    handleTVSeekBackward: _handleTVSeekBackward,
    performTVSeek: _performTVSeek,
    scrubPosition: _scrubPosition,
    confirmScrub: _confirmScrub,
    cancelScrub: _cancelScrub,
    hideTVControls: _hideTVControls,
    getTVFocusProps: _getTVFocusProps,
  } = usePlayerTVControls({
    playerRef: playerRefForTV,
    videoPositionRef,
    showControls,
    setShowControls,
    showSettings: settingsVisible,
    setShowSettings: setSettingsVisible,
    showEpisodeSidebar: episodesSidebarVisible,
    setShowEpisodeSidebar: setEpisodesSidebarVisible,
    onTogglePlayPause: togglePlayPause,
    onSeekNotification: (text) => {
      ToastAndroid.show(text, ToastAndroid.SHORT);
    },
    remoteSuspended: screenLocked,
  });

  const activeSkipInterval = useMemo(() => {
    if (currentTime < 1 || activeSkipIntervals.length === 0) return null;
    const match = activeSkipIntervals.find(
      (interval) => currentTime >= interval.from && currentTime <= interval.to,
    );
    return match || null;
  }, [currentTime, activeSkipIntervals]);

  const skipIntroLabel = useMemo(() => {
    if (!activeSkipInterval) return null;
    const t = activeSkipInterval.title?.trim();
    if (!t) return 'Skip Intro';
    return t.toLowerCase().startsWith('skip') ? t : `Skip ${t}`;
  }, [activeSkipInterval]);

  const handleSelectSleepOption = useCallback((option: SleepTimerOption) => {
    setSleepTimer(startSleepTimer(option));
  }, []);

  const handleAdjustSleep = useCallback((deltaMinutes: number) => {
    setSleepTimer((prev) => adjustSleepTimer(prev, deltaMinutes));
  }, []);

  const handleSpeedBoostChange = useCallback(
    (rate: number | null) => {
      boostSpeedRef.current = rate;
      setBoostingSpeed(rate !== null);
      player.playbackRate = rate ?? playbackRate;
    },
    [player, playbackRate],
  );

  const handlePlaybackRateChange = useCallback(
    (rate: number) => {
      setPlaybackRate(rate);
      if (!boostSpeedRef.current) {
        player.playbackRate = rate;
      }
    },
    [player],
  );

  const handleVolumeChange = useCallback(
    (nextVol: number) => {
      // the device (system) volume stays capped at 100%; gain above
      // that is applied to the player only (volumeBoost). The gesture passes the
      // raw level (0..maxVolume); split it into system + boost.
      const { level, system, boost } = getPlayerVolumeLevels(nextVol, maxVolume);
      player.volume = boost;
      player.muted = level === 0;
      setVolume(level);
      // Drive the real device volume too. Ignore failures (e.g. permissions).
      if (system !== lastSystemVolumeRef.current) {
        lastSystemVolumeRef.current = system;
        VolumeManager.setVolume(system).catch(() => { });
      }
    },
    [player, maxVolume],
  );

  const handleBrightnessChange = useCallback((nextBrightness: number) => {
    const clamped = Math.max(0, Math.min(1, nextBrightness));
    setScreenBrightness(clamped);
    // Actually change the screen brightness.
    Brightness.setBrightnessAsync(clamped).catch(() => { });
  }, []);

  // Load the device's current volume + brightness when the player opens and
  // keep the UI in sync with hardware volume changes 
  // VolumeManager listeners / Brightness.getBrightnessAsync).
  useEffect(() => {
    let mounted = true;
    VolumeManager.getVolume()
      .then((res) => {
        if (!mounted) return;
        const v = Math.max(0, Math.min(1, res?.volume ?? 1));
        lastSystemVolumeRef.current = v;
        setVolume(v);
      })
      .catch(() => { });
    Brightness.getBrightnessAsync()
      .then((b) => {
        if (mounted) setScreenBrightness(Math.max(0, Math.min(1, b)));
      })
      .catch(() => { });
    const sub = VolumeManager.addVolumeListener((res) => {
      const v = Math.max(0, Math.min(1, res?.volume ?? 1));
      // Ignore echoes of our own writes.
      if (v === lastSystemVolumeRef.current) return;
      lastSystemVolumeRef.current = v;
      setVolume(v);
    });
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  const handleContentFitChange = useCallback(
    (fit: 'none' | 'cover' | 'stretch' | 'contain') => {
      // Per-playback override only. The saved default (Settings → Player) is
      // intentionally left untouched, matching Vega: changing Fit/Cover/Stretch
      // in the player must not rewrite the default for the next playback.
      setContentFit(fit);
    },
    [],
  );

  const handleToggleTimeRemaining = useCallback(() => {
    setShowTimeRemaining((prev) => {
      updateSettings({ showTimeRemaining: !prev });
      return !prev;
    });
  }, [updateSettings]);

  const handleToggleDoubleTapSeek = useCallback((enabled: boolean) => {
    setDoubleTapSeekEnabled(enabled);
    updateSettings({ doubleTapSeek: enabled });
  }, [updateSettings]);

  const handleSkipSecondsChange = useCallback(
    (forward: number, backward: number) => {
      updateSettings({ skipForwardSeconds: forward, skipBackwardSeconds: backward });
    },
    [updateSettings],
  );

  const handleToggleAutoplayNext = useCallback((enabled: boolean) => {
    setAutoplayNext(enabled);
    updateSettings({ autoplayNext: enabled });
  }, [updateSettings]);

  const handleSubtitleDelayChange = useCallback((ms: number) => {
    setSubtitleDelayMs(ms);
    updateSettings({ subtitleDelayMs: ms });
  }, [updateSettings]);

  const handleAudioDelayChange = useCallback((ms: number) => {
    setAudioDelayMs(ms);
    updateSettings({ audioDelayMs: ms });
  }, [updateSettings]);

  const handleSubtitleQuickStyleChange = useCallback((style: SubtitleQuickStyle) => {
    setSubtitleQuickStyle(style);
    updateSettings({ subtitleQuickStyle: style });
  }, [updateSettings]);

  const handleControlLayoutChange = useCallback(
    (layout: PlayerControlLayout) => {
      const normalized = normalizePlayerControlLayout(layout, topControlLimit);
      setControlLayout(normalized);
      updateSettings({ playerControlLayout: normalized });
    },
    [topControlLimit, setControlLayout, updateSettings],
  );

  const handlePickExternalSubtitle = useCallback(async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['*/*'],
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        if (!asset.uri) return;
        const content = await new FileSystem.File(asset.uri).text();
        const parsed = parseSubtitleContent(content, asset.name ?? 'Imported Subtitle', asset.uri);
        if (parsed) {
          player.subtitleTrack = null;
          setSelectedSubtitleTrack(null);
          setExternalSubtitles((prev) => [...prev, parsed]);
          setActiveExternalSubtitleId(parsed.id);
          setSettingsVisible(false);
          revealControls();
        }
      }
    } catch (err) {
      console.warn('Failed to load external subtitle:', err);
    }
  }, [player, revealControls]);

  const togglePip = useCallback(async () => {
    try {
      if (videoRef.current) {
        videoRef.current.enterPictureInPicture();
      }
    } catch {
      // ignore
    }
  }, []);

  // Cast integration with graceful degradation for Expo Go
  const { RNGCDiscoveryManager: CastNativeModule } = NativeModules;
  const castAvailable = Boolean(CastNativeModule);

  const [castSession, setCastSession] = useState<any>(null);
  const [remoteMediaClient, setRemoteMediaClient] = useState<any>(null);
  const [castSheetVisible, setCastSheetVisible] = useState(false);
  const [connectedCastDeviceName, setConnectedCastDeviceName] = useState<string | null>(null);

  const isCasting = Boolean(castSession && remoteMediaClient);

  useEffect(() => {
    if (!castAvailable) return;
    const sm = GoogleCast.getSessionManager();
    let startedSub: any;
    let endedSub: any;

    (async () => {
      try {
        const s = await sm.getCurrentCastSession();
        if (s) {
          setCastSession(s);
          setRemoteMediaClient(s.getClient());
        }
      } catch { }
    })();

    try { startedSub = sm.onSessionStarted?.((session: any) => { setCastSession(session); setRemoteMediaClient(session.getClient()); setCastSheetVisible(false); try { const dev = session.getCastDevice?.(); if (dev?.friendlyName) setConnectedCastDeviceName(dev.friendlyName); } catch { } }); } catch { }
    try { endedSub = sm.onSessionEnded?.(() => { setCastSession(null); setRemoteMediaClient(null); setConnectedCastDeviceName(null); }); } catch { }

    return () => {
      try { startedSub?.remove?.(); } catch { }
      try { endedSub?.remove?.(); } catch { }
    };
  }, [castAvailable]);

  useEffect(() => {
    if (!isCasting || !directSourceUri || !remoteMediaClient) return;
    let active = true;
    (async () => {
      try {
        await remoteMediaClient.loadMedia({
          mediaInfo: {
            contentUrl: directSourceUri,
            contentType: guessContentType(directSourceUri),
            metadata: {
              type: 'generic',
              title: displayTitle,
              subtitle: displaySubtitle,
              images: backdrop ? [{ url: backdrop }] : undefined,
            },
          },
          startTime: currentTime,
          autoplay: isPlaying,
        });
        if (active && isPlaying) await remoteMediaClient.play();
        else if (active) await remoteMediaClient.pause();
      } catch { }
    })();
    return () => { active = false; };
  }, [isCasting, directSourceUri, currentTime, isPlaying, remoteMediaClient, displayTitle, displaySubtitle, backdrop]);

  useEffect(() => {
    if (!isCasting || !remoteMediaClient) return;
    void (async () => {
      try {
        if (isPlaying) await remoteMediaClient.play();
        else await remoteMediaClient.pause();
      } catch { }
    })();
  }, [isCasting, isPlaying, remoteMediaClient]);

  useEffect(() => {
    if (!isCasting || !remoteMediaClient) return;
    void (async () => {
      try {
        await remoteMediaClient.seek({ position: currentTime });
      } catch { }
    })();
  }, [isCasting, currentTime, remoteMediaClient]);

  const stopCasting = useCallback(async () => {
    try {
      const sm = GoogleCast.getSessionManager();
      await sm.endCurrentSession?.();
    } catch { }
    setConnectedCastDeviceName(null);
    setCastSheetVisible(false);
  }, []);

  const handleCastPress = useCallback(() => {
    if (!castAvailable) {
      return;
    }
    if (isCasting) {
      void stopCasting();
      return;
    }
    setCastSheetVisible(true);
  }, [castAvailable, isCasting, stopCasting]);

  const startCastSession = useCallback(
    async (deviceId: string): Promise<boolean> => {
      try {
        const sm = GoogleCast.getSessionManager();
        return await sm.startSession(deviceId);
      } catch {
        return false;
      }
    },
    [],
  );

  const changeVideoDecoder = useCallback(() => {
    if (decoderSwitchBusyRef.current) return;
    if (!NativeModules.VideoDecoder) {
      setDecoderToast('Decoder module unavailable. Rebuild the app.');
      setTimeout(() => setDecoderToast(null), 2500);
      return;
    }
    const tag = videoRef.current ? resolveVideoTag(videoRef.current) : null;
    if (!tag) {
      setDecoderToast('Video is not ready yet.');
      setTimeout(() => setDecoderToast(null), 2500);
      return;
    }
    void Haptics.selectionAsync().catch(() => { });
    decoderSwitchBusyRef.current = true;
    decoderRestartRef.current = true;
    const current = decoderModeRef.current;
    const next = current === 'hardware' ? 'software' : 'hardware';
    manualDecoderModeRef.current = next;
    setDecoderMode(next);
    setDecoderToast(`Switching to ${next === 'software' ? 'SW' : 'HW'} decoder`);
    setTimeout(() => setDecoderToast(null), 1500);
    void (async () => {
      try {
        const actual = await setVideoDecoderMode(videoRef.current, next);
        if (!actual) {
          decoderModeRef.current = current;
          setDecoderMode(current);
          setDecoderToast('Could not change the video decoder');
          setTimeout(() => setDecoderToast(null), 2500);
          return;
        }
        if (actual.restarting) {
          // Player restarted with the new decoder
        } else {
          decoderRestartRef.current = false;
          if (actual.mode !== next) {
            setDecoderToast('Selected decoder unavailable. Keeping the current decoder.');
            setTimeout(() => setDecoderToast(null), 2500);
            manualDecoderModeRef.current = null;
          }
        }
        setDecoderMode(actual.mode);
        decoderModeRef.current = actual.mode;
      } catch (error) {
        manualDecoderModeRef.current = null;
        decoderRestartRef.current = false;
        setDecoderToast(error instanceof Error ? error.message : 'Could not change the video decoder');
        setTimeout(() => setDecoderToast(null), 2500);
      } finally {
        decoderSwitchBusyRef.current = false;
      }
    })();
  }, []);

  const handleControlPress = useCallback(
    (id: PlayerControlId) => {
      revealControls();
      switch (id) {
        case 'sleep':
          setSheetType('sleep');
          setSettingsVisible(true);
          break;
        case 'lock':
          // Vega parity: locking hides all controls; the unlock button only appears
          // after tapping the screen (handled by the locked tap-catcher).
          setScreenLocked(true);
          setShowUnlockButton(false);
          setShowControls(false);
          setLockToast('Player Locked');
          setTimeout(() => setLockToast(null), 2000);
          break;
        case 'cast':
          handleCastPress();
          break;
        case 'audio':
          setSheetType('audio');
          setSettingsVisible(true);
          break;
        case 'subtitle':
          setSheetType('subtitles');
          setSettingsVisible(true);
          break;
        case 'speed':
          setSheetType('speed');
          setSettingsVisible(true);
          break;
        case 'settings':
          setSheetType('playback');
          setSettingsVisible(true);
          break;
        case 'pip':
          void togglePip();
          break;
        case 'server':
          setSheetType('server');
          setSettingsVisible(true);
          break;
        case 'decoder':
          changeVideoDecoder();
          break;
        case 'resize': {
          const modes: ('none' | 'cover' | 'stretch' | 'contain')[] = ['none', 'cover', 'stretch', 'contain'];
          const nextFit = modes[(modes.indexOf(contentFit) + 1) % modes.length];
          handleContentFitChange(nextFit);
          break;
        }
        case 'episodes':
          setSheetType('episodes');
          setSettingsVisible(true);
          break;
        case 'next':
          if (nextEpisode) {
            playNextEpisodeNow();
          } else {
            ToastAndroid.show('No more episodes', ToastAndroid.SHORT);
          }
          break;
        default:
          break;
      }
    },
    [
      revealControls,
      togglePip,
      contentFit,
      handleContentFitChange,
      activeEpisodes.length,
      nextEpisode,
      playNextEpisodeNow,
      handleCastPress,
    ],
  );

  const { topControls, bottomControls } = useMemo(() => {
    const top: PlayerControlId[] = controlLayout.top.slice(0, topControlLimit);
    let bottom: PlayerControlId[] = [...controlLayout.bottom];
    if (controlLayout.top.length > topControlLimit) {
      bottom.unshift(...controlLayout.top.slice(topControlLimit));
    }
    // Filter out decoder on non-Android (matches Vega: decoder only on Android)
    if (Platform.OS !== 'android') {
      bottom = bottom.filter((id) => id !== 'decoder');
    }
    // Filter out episodes/next when not applicable
    if (activeEpisodes.length <= 1) {
      bottom = bottom.filter((id) => id !== 'episodes' && id !== 'next');
    }
    if (activeEpisodes.length > 0) {
      if (!bottom.includes('episodes')) {
        const epIdx = bottom.indexOf('server');
        if (epIdx >= 0) bottom.splice(epIdx, 0, 'episodes');
        else bottom.push('episodes');
      }
    }
    if (activeEpisodes.length > 1 && !bottom.includes('next')) {
      const nextIdx = bottom.indexOf('episodes');
      if (nextIdx >= 0) bottom.splice(nextIdx + 1, 0, 'next');
      else bottom.push('next');
    }
    if (controlLayout.more.length > 0) {
      bottom.push(...controlLayout.more);
    }
    return { topControls: top, bottomControls: bottom };
  }, [controlLayout, topControlLimit, activeEpisodes.length, nextEpisode]);

  const renderTopControl = (id: PlayerControlId) => {
    const meta = PLAYER_CONTROL_META[id];
    let active = false;
    let iconText: string | null = null;
    let isMaterial = false;
    let iconName: string = id === 'cast' ? 'cast' : meta.icon;

    if (id === 'decoder') {
      iconName = 'memory';
      iconText = decoderMode === 'hardware' ? 'HW' : 'SW';
    } else if (id === 'server') {
      isMaterial = true;
      const q = getPlaybackQuality(
        player.availableVideoTracks ?? [],
        player.videoTrack?.size ?? null,
      );
      const h = q.height;
      iconName = h
        ? h >= 2160
          ? '4k'
          : h >= 1440
            ? '2k'
            : h >= 720
              ? 'hd'
              : 'sd'
        : 'video-settings';
    } else if (id === 'sleep') {
      active = sleepTimer.option !== 'off';
      iconName = 'power-sleep';
    } else if (id === 'cast') {
      active = isCasting;
    } else if (id === 'lock') {
      iconName = screenLocked ? 'lock-outline' : 'lock-open-outline';
      active = screenLocked;
    } else if (id === 'pip') {
      iconName = 'picture-in-picture-bottom-right-outline';
    } else if (id === 'episodes') {
      iconName = 'playlist-play';
      active = episodesSidebarVisible;
    } else if (id === 'next') {
      iconName = 'skip-next-outline';
    } else if (id === 'settings') {
      iconName = 'cog-outline';
    }

    return (
      <TVFocusable
        key={id}
        accessibilityLabel={screenLocked && id === 'lock' ? 'Unlock screen' : meta.title}
        onPress={() => handleControlPress(id)}
        borderRadius={20}
        style={[
          localStyles.topPillBtn,
          active && { backgroundColor: 'rgba(255,255,255,0.2)' },
        ]}>
        {iconText ? (
          <View style={localStyles.iconTextBox}>
            <Text style={localStyles.iconTextLabel} numberOfLines={1}>
              {iconText}
            </Text>
          </View>
        ) : isMaterial ? (
          <MaterialIcons
            name={iconName as keyof typeof MaterialIcons.glyphMap}
            size={22}
            color={active ? '#FFFFFF' : BOTTOM_CONTROL_ICON_COLOR}
          />
        ) : (
          <MaterialCommunityIcons
            name={iconName as keyof typeof MaterialCommunityIcons.glyphMap}
            size={22}
            color={active ? '#FFFFFF' : BOTTOM_CONTROL_ICON_COLOR}
          />
        )}
      </TVFocusable>
    );
  };

  const renderBottomControl = (id: PlayerControlId) => {
    const meta = PLAYER_CONTROL_META[id];
    let label = meta.shortLabel;
    let active = false;
    let iconText: string | null = null;
    let isMaterial = false;
    let iconName: string = meta.icon;

    if (id === 'decoder') {
      iconName = 'memory';
      iconText = decoderMode === 'hardware' ? 'HW' : 'SW';
      label = 'Decoder';
    } else if (id === 'server') {
      isMaterial = true;
      const q = getPlaybackQuality(
        player.availableVideoTracks ?? [],
        player.videoTrack?.size ?? null,
      );
      const h = q.height;
      iconName = h
        ? h >= 2160
          ? '4k'
          : h >= 1440
            ? '2k'
            : h >= 720
              ? 'hd'
              : 'sd'
        : 'video-settings';
      label = q.label;
    } else if (id === 'sleep') {
      active = sleepTimer.option !== 'off';
      label = sleepTimer.option === 'off' ? 'Off' : sleepMinutesLeft !== null ? `${sleepMinutesLeft}m left` : getSleepOptionLabel(sleepTimer.option);
      iconName = 'timer-outline';
    } else if (id === 'cast') {
      active = isCasting;
      label = 'Cast';
    } else if (id === 'audio') {
      const track = player.audioTrack || (player.availableAudioTracks?.[0] ?? null);
      label = languageLabel(track?.language, 'Auto');
      iconName = 'waveform';
      active = false;
    } else if (id === 'subtitle') {
      const track = player.subtitleTrack;
      const activeExternalSub = activeExternalSubtitleId && externalSubtitles.length > 0
        ? externalSubtitles.find((s) => s.id === activeExternalSubtitleId)
        : null;
      label = track
        ? languageLabel(track.language, track.label || 'Sub')
        : activeExternalSub
          ? 'External'
          : 'None';
      active = false;
      iconName = 'subtitles-outline';
    } else if (id === 'pip') {
      iconName = 'picture-in-picture-bottom-right-outline';
      label = 'PIP';
    } else if (id === 'episodes') {
      iconName = 'playlist-play';
      label = 'Episodes';
      active = episodesSidebarVisible;
    } else if (id === 'next') {
      iconName = 'skip-next-outline';
      label = 'Next';
    } else if (id === 'settings') {
      iconName = 'cog-outline';
      label = 'Settings';
    } else if (id === 'resize') {
      iconName = 'fit-to-screen-outline';
      label = contentFit === 'none' ? 'Fit' : contentFit === 'cover' ? 'Cover' : contentFit === 'stretch' ? 'Stretch' : 'Contain';
    }

    const resolvedIconColor = active ? accent.color : BOTTOM_CONTROL_ICON_COLOR;

    return (
      <TVFocusable
        key={id}
        accessibilityLabel={`${meta.title}, ${label}`}
        onPress={() => handleControlPress(id)}
        borderRadius={12}
        style={localStyles.bottomControlBtn}>
        {iconText ? (
          <View style={[localStyles.iconTextBox, { backgroundColor: resolvedIconColor }]}>
            <Text style={localStyles.iconTextLabel} numberOfLines={1}>
              {iconText}
            </Text>
          </View>
        ) : isMaterial || iconName.startsWith('cast') ? (
          <MaterialIcons
            name={iconName as keyof typeof MaterialIcons.glyphMap}
            size={22}
            color={resolvedIconColor}
          />
        ) : (
          <MaterialCommunityIcons
            name={iconName as keyof typeof MaterialCommunityIcons.glyphMap}
            size={22}
            color={resolvedIconColor}
          />
        )}
        <Text
          numberOfLines={1}
          style={[localStyles.bottomControlLabel, { color: resolvedIconColor }]}>
          {label}
        </Text>
      </TVFocusable>
    );
  };

  // Vega parity: keep ALL hooks above the conditional early returns below so the
  // hook order stays stable across renders (avoids "Rendered more hooks" crash).
  const videoResizeMode: 'none' | 'cover' | 'stretch' | 'contain' =
    contentFit === 'cover' ? 'cover' : contentFit === 'stretch' ? 'stretch' : 'contain';

  // Reset zoom to fit when the resize mode changes (Vega parity).
  useEffect(() => {
    zoomStartScale.value = 1;
    zoomScale.value = withTiming(1, { duration: 180 });
  }, [videoResizeMode, zoomScale, zoomStartScale]);

  // Vega pattern: stream resolution loading - full screen overlay
  if (isResolvingStream) {
    return (
      <View style={[localStyles.playerScreen, { alignItems: 'center', justifyContent: 'center' }]}>
        <ReanimatedAnimated.View style={[loadingContainerStyle]}>
          <AnimatedHourglass size={104} sandColor="#E4E4E4" frameColor="#E4E4E4" />
        </ReanimatedAnimated.View>
        <Text style={[localStyles.statusTitle, { marginTop: 12, color: '#E4E4E4' }]}>
          Loading stream…
        </Text>
      </View>
    );
  }

  // Vega pattern: full-screen error overlay (red "Failed to load stream" + Go back button)
  if (streamError) {
    return (
      <View style={[localStyles.playerScreen, { backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }]}>
        <StatusBar hidden={true} />
        <Text style={{ color: '#DC2626', fontSize: 18, textAlign: 'center', marginBottom: 16 }}>
          Failed to load stream. Please try again.
        </Text>
        <TVFocusable
          hasTVPreferredFocus={true}
          focusScale={1.08}
          borderRadius={12}
          style={{
            backgroundColor: '#DC2626',
            paddingHorizontal: 24,
            paddingVertical: 12,
            borderRadius: 12,
          }}
          onPress={() => {
            playbackRetryRef.current = 0;
            navigation.goBack();
          }}>
          <Text style={{ color: '#ffffff', fontWeight: 'bold', fontSize: 16 }}>
            Go Back
          </Text>
        </TVFocusable>
      </View>
    );
  }

  // Vega pattern: no URL yet - show AnimatedHourglass + Change server button
  if (!processedStreamUrl) {
    const serverStream = streams[selectedStreamIndex];
    return (
      <View style={[localStyles.playerScreen, { alignItems: 'center', justifyContent: 'center' }]}>
        <ReanimatedAnimated.View style={[loadingContainerStyle]}>
          <AnimatedHourglass size={104} sandColor="#E4E4E4" frameColor="#E4E4E4" />
        </ReanimatedAnimated.View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change server"
          onPress={() => {
            setSheetType('video');
            setSettingsVisible(true);
          }}
          style={[
            localStyles.statusButtonRow,
            { marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' },
          ]}>
          <MaterialCommunityIcons name="server" size={20} color="#FFFFFF" />
          <Text style={[localStyles.statusButtonText, { color: '#FFFFFF' }]}>
            {serverStream?.server || 'Change server'}
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[localStyles.playerScreen, { backgroundColor: '#000' }]}>
      {/* CastButton must be rendered (off-screen) so MediaRouter discovery starts on Android */}
      <CastButton style={{ position: 'absolute', left: -9999, top: -9999, width: 1, height: 1 }} pointerEvents="none" />

      {/* Vega pattern: render video only when directSourceUri exists */}
      {directSourceUri ? (
        <ReanimatedAnimated.View
          style={[localStyles.playerVideo, videoZoomAnimatedStyle]}>
          <AnimatedVideo
            ref={videoRef}
            {...videoProps}
            {...eventHandlers}
            // Android zooms via the native videoZoom prop; iOS uses the wrapper
            // transform above. Passing undefined on iOS keeps the transform path.
            animatedProps={Platform.OS === 'android' ? videoZoomProps : undefined}
            resizeMode={videoResizeMode}
            subtitleDelayMs={subtitleDelayMs}
            audioDelayMs={audioDelayMs}
            subtitleStyle={{
              fontSize: subtitleQuickStyle.fontSize,
              paddingBottom: subtitleQuickStyle.paddingBottom,
            }}
            style={[localStyles.playerVideo]}
          />
        </ReanimatedAnimated.View>
      ) : null}

      {!screenLocked ? (
        <PlayerGestures
          enabled={data.settings.swipeGestures !== false}
          showControls={showControls && !isBuffering && !episodesSidebarVisible}
          doubleTapSeekEnabled={doubleTapSeekEnabled}
          skipForwardSeconds={data.settings.skipForwardSeconds}
          skipBackwardSeconds={data.settings.skipBackwardSeconds}
          volume={volume}
          maxVolume={maxVolume}
          brightness={screenBrightness}
          playbackRate={boostingSpeed ? 2 : playbackRate}
          zoomScale={zoomScale}
          zoomStartScale={zoomStartScale}
          onSeekRelative={seekRelative}
          onVolumeChange={handleVolumeChange}
          onBrightnessChange={handleBrightnessChange}
          onSpeedBoostChange={handleSpeedBoostChange}
          onTapToggleControls={() => {
            if (episodesSidebarVisible) {
              setEpisodesSidebarVisible(false);
              return;
            }
            if (showControls) {
              setShowControls(false);
            } else {
              revealControls();
            }
          }}
          onDoubleTapCenter={() => {
            if (!episodesSidebarVisible) {
              togglePlayPause();
            }
          }}
        />
      ) : null}

      <View pointerEvents="none" style={localStyles.subtitleOverlayLayer}>
        {activeExternalSubtitleId && externalSubtitles.length > 0 ? (
          <PlayerSubtitleOverlay
            currentTime={currentTime}
            subtitleDelayMs={subtitleDelayMs}
            subtitleStyle={subtitleQuickStyle}
            externalSubtitle={
              externalSubtitles.find((s) => s.id === activeExternalSubtitleId) ?? null
            }
          />
        ) : null}
      </View>

      <Animated.View
        pointerEvents="box-none"
        style={[localStyles.controlsOverlay, { opacity: controlsOpacityAnim } as any]}>
        {!screenLocked && (
          <LinearGradient
            colors={['rgba(0,0,0,0.35)', 'rgba(0,0,0,0.12)', 'rgba(0,0,0,0.55)']}
            locations={[0, 0.5, 1]}
            style={localStyles.controlsScrim}
            pointerEvents="none"
          />
        )}
        <View
          pointerEvents={showControls || screenLocked ? 'box-none' : 'none'}
          style={[localStyles.topHeader, { paddingTop: 10 }]}>
          <View style={localStyles.topHeaderRow}>
            {screenLocked ? null : (
              <>
                <TVFocusable
                  accessibilityLabel="Go back"
                  onPress={() => navigation.goBack()}
                  borderRadius={20}
                  style={localStyles.backBtn}>
                  <MaterialIcons
                    name="arrow-back-ios-new"
                    size={20}
                    color="rgba(255,255,255,0.92)"
                  />
                </TVFocusable>

                <View style={localStyles.titleCol}>
                  <Text numberOfLines={1} style={localStyles.mainTitle}>
                    {displayTitle}
                  </Text>
                  {displaySubtitle ? (
                    <Text numberOfLines={1} style={localStyles.subTitle}>
                      {displaySubtitle}
                    </Text>
                  ) : null}
                </View>

                {/* Vega-style HDR badge */}
                {videoRange !== 'sdr' ? (
                  <View style={localStyles.hdrBadge}>
                    <Text style={localStyles.hdrBadgeText}>{videoRange === 'hlg' ? 'HLG' : 'HDR'}</Text>
                  </View>
                ) : null}

                <View style={localStyles.topPillContainer}>
                  <View style={localStyles.topActionsRow}>
                    {topControls.map(renderTopControl)}
                  </View>
                </View>
              </>
            )}
          </View>
        </View>

        {showControls &&
          !screenLocked &&
          !episodesSidebarVisible ? (
          <Animated.View
            pointerEvents="box-none"
            style={[localStyles.centerControls, { opacity: controlsOpacityAnim } as any]}>
            <TVFocusPressable
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
              onPress={togglePlayPause}
              hasTVPreferredFocus={showControls}
              style={[
                localStyles.centerMainBtn,
                {
                  width: 72 * controlScale,
                  height: 72 * controlScale,
                  borderRadius: 40 * controlScale,
                  shadowColor: 'transparent',
                  shadowOpacity: 0,
                  elevation: 0,
                  borderColor: 'transparent',
                },
              ]}>
              {isBuffering ? (
                <LoadingIndicator size={58} color="#FFFFFF" />
              ) : (
                <MaterialIcons
                  name={isPlaying ? 'pause' : 'play-arrow'}
                  size={44 * controlScale}
                  color="#FFFFFF"
                />
              )}
            </TVFocusPressable>
          </Animated.View>
        ) : null}

        {activeSkipInterval && skipIntroLabel ? (<Animated.View
          pointerEvents="auto"
          style={[
            {
              ...localStyles.skipIntroPill,
              position: 'absolute',
              bottom: 95,
              right: 28,
              zIndex: 65,
            },
            { opacity: controlsOpacityAnim } as any,
          ]}>
          <TVFocusable
            accessibilityLabel={skipIntroLabel}
            onFocus={() => setSkipPillFocused(true)}
            onBlur={() => setSkipPillFocused(false)}
            onPress={() => {
              seekTo(activeSkipInterval.to);
              setShowControls(false);
            }}
            borderRadius={24}
            hasTVPreferredFocus={showControls}
            style={[
              localStyles.skipPillInner,
              skipPillFocused && localStyles.skipPillFocused,
            ]}>
            <Text numberOfLines={1} style={localStyles.skipIntroText}>
              {skipIntroLabel}
            </Text>
            <MaterialCommunityIcons
              name="chevron-right"
              size={18}
              color="rgba(255,255,255,0.95)"
            />
          </TVFocusable>
        </Animated.View>
        ) : null}

        {/* Vega pattern: seek bar hidden when locked */}
        {!screenLocked && (
          <View pointerEvents={showControls ? 'auto' : 'none'} style={localStyles.seekBarArea}>
            <PlayerSeekBar
              currentTime={currentTime}
              duration={duration}
              bufferedPosition={bufferedPosition}
              accentColor={accent.color}
              player={player}
              skips={activeSkipIntervals}
              showTimeRemaining={showTimeRemaining}
              controlScale={1}
              seekbarScale={1}
              onToggleTimeRemaining={handleToggleTimeRemaining}
              onSeekStart={() => {
              }}
              onSeekChange={(preview) => {
                setCurrentTime(preview);
              }}
              onSeekComplete={seekTo}
            />
          </View>
        )}

        <Animated.View
          pointerEvents={showControls || screenLocked ? 'box-none' : 'none'}
          style={[localStyles.bottomControlsArea, { opacity: controlsOpacityAnim } as any]}>
          {!screenLocked && bottomControls.length > 0 ? (
            <View pointerEvents="auto" style={localStyles.bottomControlsRow}>
              {bottomControls.map(renderBottomControl)}
            </View>
          ) : null}
        </Animated.View>
      </Animated.View>

      {/* Vega parity: when locked, all controls are hidden. A transparent full-screen
          tap-catcher reveals the unlock button on tap (auto-hides after 10s). */}
      {screenLocked && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Show unlock button"
          onPress={() => {
            if (showUnlockButton) {
              setShowUnlockButton(false);
              return;
            }
            setShowUnlockButton(true);
            if (unlockButtonTimerRef.current) clearTimeout(unlockButtonTimerRef.current);
            unlockButtonTimerRef.current = setTimeout(() => setShowUnlockButton(false), 10000);
          }}
          style={localStyles.lockedTapCatcher}
        />
      )}
      {screenLocked && showUnlockButton && (
        <ReanimatedAnimated.View
          pointerEvents="box-none"
          style={[localStyles.lockBtnTop, { zIndex: 50 }, lockButtonStyle]}>
          <TVFocusable
            accessibilityLabel="Unlock screen"
            onPress={() => {
              setScreenLocked(false);
              setShowUnlockButton(false);
              revealControls();
              setLockToast('Player Unlocked');
              setTimeout(() => setLockToast(null), 2000);
            }}
            borderRadius={20}
            style={localStyles.unlockBtn}>
            <MaterialCommunityIcons
              name="lock-outline"
              size={24}
              color={BOTTOM_CONTROL_ICON_COLOR}
            />
          </TVFocusable>
        </ReanimatedAnimated.View>
      )}

      {sleepToast ? (
        <View style={localStyles.toastPill}>
          <MaterialCommunityIcons name="timer-off-outline" size={16} color={accent.color} />
          <Text style={localStyles.toastText}>{sleepToast}</Text>
        </View>
      ) : null}

      {decoderToast ? (
        <View style={localStyles.toastPill}>
          <Text style={localStyles.toastText}>{decoderToast}</Text>
        </View>
      ) : null}

      {lockToast ? (
        <View style={localStyles.toastPill}>
          <Text style={localStyles.toastText}>{lockToast}</Text>
        </View>
      ) : null}

      {autoNextVisible && nextEpisode ? (
        <View pointerEvents="box-none" style={localStyles.autoNextContainer}>
          <AutoNextOverlay
            seconds={10}
            accentColor={accent.color}
            nextTitle={nextEpisode.title}
            onPlayNow={playNextEpisodeNow}
            onCancel={() => setAutoNextVisible(false)}
          />
        </View>
      ) : null}

      {savedPositionPrompt !== null ? (
        <View pointerEvents="box-none" style={localStyles.resumeContainer}>
          <PlayerResumeOverlay
            visible
            savedPosition={savedPositionPrompt}
            duration={duration || player.duration}
            accentColor={accent.color}
            onResume={() => {
              seekTo(savedPositionPrompt);
              setSavedPositionPrompt(null);
            }}
            onStartOver={() => {
              seekTo(0);
              setSavedPositionPrompt(null);
            }}
          />
        </View>
      ) : null}

      <PlayerEpisodeSidebar
        visible={episodesSidebarVisible}
        slideAnim={sidebarSlideAnim}
        episodes={activeEpisodes}
        currentEpisodeId={currentEpisodeId}
        progressMap={episodesProgressMap}
        accentColor={accent.color}
        onClose={() => {
          setEpisodesSidebarVisible(false);
          revealControls();
        }}
        onSelectEpisode={playEpisodeById}
      />

      <PlayerSettingsSheet
        visible={settingsVisible}
        sheetType={sheetType}
        onClose={() => {
          setSettingsVisible(false);
          revealControls();
        }}
        player={player}
        accentColor={accent.color}
        streams={streams}
        selectedStreamIndex={selectedStreamIndex}
        onSelectStream={(index) => {
          const newStream = streams[index];
          if (newStream?.link) {
            setProcessedStreamUrl(newStream.link);
          }
          setSelectedStreamIndex(index);
        }}
        videoTracks={player.availableVideoTracks ?? []}
        selectedQualityHeight={player.maxResolution?.height ?? null}
        onSelectQuality={(track) => {
          player.maxResolution = track ? track.size : null;
          setVideoRange(track?.videoRange ?? 'sdr');
        }}
        activeEpisodes={activeEpisodes}
        onSelectVideoTrack={(track) => {
          player.maxResolution = track ? track.size : null;
          setVideoRange(track?.videoRange ?? 'sdr');
        }}
        onSelectAudioTrack={(track) => {
          player.audioTrack = track;
        }}
        onSelectSubtitleTrack={(track) => {
          player.subtitleTrack = track;
          setSelectedSubtitleTrack(track);
          if (track) setActiveExternalSubtitleId(null);
        }}
        externalSubtitles={externalSubtitles}
        activeExternalSubtitleId={activeExternalSubtitleId}
        subtitleTracks={subtitleTracks}
        selectedSubtitleTrack={selectedSubtitleTrack}
        onSelectExternalSubtitle={(sub) => {
          setActiveExternalSubtitleId(sub?.id ?? null);
          if (sub) {
            player.subtitleTrack = null;
            setSelectedSubtitleTrack(null);
          }
        }}
        onPickExternalSubtitleFile={() => void handlePickExternalSubtitle()}
        onAddExternalSubtitle={async (sub) => {
          try {
            const res = await fetch(sub.uri);
            if (!res.ok) throw new Error('Failed to download subtitle');
            const content = await res.text();
            const parsed = parseSubtitleContent(content, sub.title || 'Search Subtitle', sub.uri);
            if (parsed) {
              player.subtitleTrack = null;
              setExternalSubtitles((prev) => [...prev, parsed]);
              setActiveExternalSubtitleId(parsed.id);
              setSettingsVisible(false);
              revealControls();
            }
          } catch (err) {
            console.warn('Failed to add search subtitle:', err);
            ToastAndroid.show(
              'Could not load an external subtitle. Try adding it again.',
              ToastAndroid.LONG,
            );
          }
        }}
        searchQuery={subtitleSearchQuery}
        setSearchQuery={setSubtitleSearchQuery}
        subtitleDelayMs={subtitleDelayMs}
        onSubtitleDelayChange={handleSubtitleDelayChange}
        audioDelayMs={audioDelayMs}
        onAudioDelayChange={handleAudioDelayChange}
        subtitleQuickStyle={subtitleQuickStyle}
        onSubtitleQuickStyleChange={handleSubtitleQuickStyleChange}
        playbackRate={playbackRate}
        onPlaybackRateChange={handlePlaybackRateChange}
        sleepTimer={sleepTimer}
        sleepMinutesLeft={sleepMinutesLeft}
        onSleepTimerSelect={handleSelectSleepOption}
        onSleepTimerAdjust={handleAdjustSleep}
        showTimeRemaining={showTimeRemaining}
        onToggleTimeRemaining={handleToggleTimeRemaining}
        doubleTapSeekEnabled={doubleTapSeekEnabled}
        onToggleDoubleTapSeek={handleToggleDoubleTapSeek}
        skipForwardSeconds={data.settings.skipForwardSeconds}
        skipBackwardSeconds={data.settings.skipBackwardSeconds}
        onSkipSecondsChange={handleSkipSecondsChange}
        autoplayNext={autoplayNext}
        onToggleAutoplayNext={handleToggleAutoplayNext}
        contentFit={contentFit}
        onContentFitChange={handleContentFitChange}
        controlLayout={controlLayout}
        onControlLayoutChange={handleControlLayoutChange}
      />

      <PlayerMoreMenu
        visible={moreMenuVisible}
        controls={[
          'sleep',
          'lock',
          'cast',
          'audio',
          'subtitle',
          'speed',
          'pip',
          'server',
          'resize',
          'episodes',
          'next',
          'decoder',
        ].filter((id) => !topControls.includes(id as PlayerControlId) && !bottomControls.includes(id as PlayerControlId)) as PlayerControlId[]}
        accentColor={accent.color}
        speedLabel={`${playbackRate.toFixed(2)}x`}
        sleepLabel={
          sleepTimer.option === 'off'
            ? 'Off'
            : sleepMinutesLeft !== null
              ? `${sleepMinutesLeft}m left`
              : getSleepOptionLabel(sleepTimer.option)
        }
        resizeLabel={contentFit === 'none' ? 'Fit' : contentFit === 'cover' ? 'Cover' : contentFit === 'stretch' ? 'Stretch' : 'Contain'}
        decoderLabel={decoderMode === 'hardware' ? 'HW' : 'SW'}
        onClose={() => {
          setMoreMenuVisible(false);
          revealControls();
        }}
        onControlPress={handleControlPress}
      />

      {isCasting ? (
        <View style={localStyles.castStatusPill} pointerEvents="none">
          <MaterialIcons name="cast" size={16} color="#4CAF50" />
          <Text style={localStyles.castStatusText}>
            Casting to {connectedCastDeviceName ?? 'device'}
          </Text>
        </View>
      ) : null}

      <CastDeviceSheet
        visible={castSheetVisible}
        onClose={() => setCastSheetVisible(false)}
        isCasting={isCasting}
        connectedDeviceName={connectedCastDeviceName}
        onConnect={startCastSession}
        onStopCasting={stopCasting}
      />

    </View>
  );
}

const absoluteFill = {
  position: 'absolute' as const,
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
};

const localStyles = StyleSheet.create({
  playerScreen: {
    flex: 1,
    backgroundColor: '#000000',
  },
  playerVideo: {
    ...absoluteFill,
    backgroundColor: '#000000',
    zIndex: 1,
  },
  subtitleOverlayLayer: {
    ...absoluteFill,
    zIndex: 5,
  },
  controlsOverlay: {
    ...absoluteFill,
    backgroundColor: 'transparent',
    zIndex: 30,
  },
  lockedTapCatcher: {
    ...absoluteFill,
    zIndex: 40,
  },
  controlsScrim: {
    ...absoluteFill,
    zIndex: 1,
  },
  topHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingBottom: 18,
    zIndex: 32,
  },
  topHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCol: {
    flex: 1,
    minHeight: 37,
    justifyContent: 'center',
  },
  mainTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
    includeFontPadding: false,
  },
  subTitle: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
  },
  hdrBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(16,185,129,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.4)',
    marginLeft: 6,
  },
  hdrBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  clockText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 4,
  },
  clockBatteryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.38)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 14,
    marginRight: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  batteryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  topActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topPillContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.48)',
    borderRadius: 22,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 4,
    alignSelf: 'center',
  },
  topPillBtn: {
    width: 40,
    height: 40,
    padding: 8,
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  lockBtnTop: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
  unlockBtn: {
    width: 'auto',
    minWidth: 44,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 8,
    backgroundColor: 'transparent',
  },
  iconTextBox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    backgroundColor: BOTTOM_CONTROL_ICON_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconTextLabel: {
    color: '#000000',
    fontSize: 8,
    fontWeight: '800',
    includeFontPadding: false,
    textAlign: 'center',
  },
  centerControls: {
    ...absoluteFill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 32,
  },
  centerMainBtn: {
    width: 72,
    height: 72,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 65,
  },
  centerSideBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderWidth: 3,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipIntroPill: {
    position: 'absolute',
    bottom: 95,
    right: 28,
    zIndex: 65,
  },
  skipPillInner: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(20,20,20,0.55)',
    borderColor: 'rgba(255,255,255,0.28)',
    borderWidth: 1,
    borderRadius: 24,
    paddingVertical: 8,
    paddingHorizontal: 16,
    gap: 6,
  },
  skipPillFocused: {
    backgroundColor: '#22D3EE',
    borderColor: '#FFFFFF',
    borderWidth: 2,
  },
  skipIntroText: {
    color: 'rgba(255,255,255,0.95)',
    fontWeight: '700',
    fontSize: 13,
    letterSpacing: 0.2,
  },
  bottomControlsArea: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 10,
    zIndex: 33,
  },
  seekBarArea: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 55,
    zIndex: 32,
  },
  bottomControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 46,
    minHeight: 44,
  },
  bottomControlBtn: {
    minHeight: 44,
    minWidth: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  bottomControlLabel: {
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 0,
  },
  toastPill: {
    position: 'absolute',
    top: 60,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
    zIndex: 55,
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  bufferingText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  centerFeedback: {
    ...absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingIconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statusCard: {
    minWidth: 260,
    maxWidth: 420,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 22,
    borderRadius: 24,
    backgroundColor: 'rgba(8,8,12,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    zIndex: 40,
  },
  statusTitle: {
    marginTop: 12,
    color: '#FFFFFF',
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '700',
    textAlign: 'center',
  },
  statusSubtitle: {
    marginTop: 6,
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  statusButtonRow: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  statusButton: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  statusButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  autoNextContainer: {
    ...absoluteFill,
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginBottom: 110,
    marginRight: spacing.xl,
    zIndex: 48,
  },
  resumeContainer: {
    ...absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 48,
  },
  backPill: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  castPickerBackdrop: {
    ...absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  castPickerCard: {
    width: 280,
    maxWidth: '85%',
    backgroundColor: 'rgba(20,20,25,0.95)',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  castPickerTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 14,
  },
  castPickerList: {
    maxHeight: 200,
    marginBottom: 16,
  },
  castPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  castPickerRowSelected: {
    backgroundColor: 'rgba(59,130,246,0.15)',
  },
  castPickerRowText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  castPickerCancel: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  castPickerCancelText: {
    color: '#9CA3AF',
    fontSize: 14,
    fontWeight: '600',
  },
  castStatusPill: {
    position: 'absolute',
    top: 60,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(16,185,129,0.2)',
    borderColor: 'rgba(16,185,129,0.4)',
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
    zIndex: 55,
  },
  castStatusText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
});
