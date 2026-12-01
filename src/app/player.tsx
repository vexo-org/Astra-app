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
import { SystemBars } from 'react-native-edge-to-edge';
import Video from 'react-native-video';

import { useLocalSearchParams, useRouter } from '../lib/navigation/navShim';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import {
  Animated,
  NativeModules,
  Platform,
  Pressable,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Text,
  View,
  findNodeHandle,
  StatusBar,
  AppState,
  AppStateStatus,
  ToastAndroid,
  useWindowDimensions,
} from 'react-native';
import { DeviceEventEmitter } from 'react-native';
import ReanimatedAnimated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedProps,
  withTiming,
} from 'react-native-reanimated';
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
import { usePlayerTVControls } from '../lib/tv/usePlayerTVControls';
import { isTV } from '../lib/tv/constants';
import { CastDeviceSheet } from '../components/player/CastDeviceSheet';
import {dlnaService, type DlnaDevice} from '../lib/remote/dlnaService';
import { TVFocusable, TVFocusPressable } from '../components/tv';
import { useApp, useTheme } from '../context/AppContext';

// TVFocusPressable renders a focus-border View that shows a D-pad-style select
// box on touch devices.
const CenterPlayButton = isTV ? TVFocusPressable : TouchableOpacity;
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
import { getVideoDecoderMode, resolveVideoTag, setVideoDecoderMode, useRNVPlayer, type RNVPlayerTextTrack, type RNVPlayerVideoTrack } from '../lib/player/useRNVPlayer';
import { throwIfProviderAborted } from '../lib/sandbox/abort';
import {
  decidePlaybackError,
  isContainerParsingError,
  markPlaybackLoaded,
  NO_PLAYBACK_RETRY,
  type PlaybackRetryState,
} from '../lib/player/playbackErrorRetry';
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

export default function PlayerScreen() {
  const params = useLocalSearchParams<{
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
    positionSeconds?: string;
  }>();
  const router = useRouter();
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
  // Refs so the (stable) player status listener reads the current server without
  // re-subscribing on every switch (avoids a stale-closure wrong-server switch).
  const streamsRef = useRef(streams);
  streamsRef.current = streams;
  const selectedStreamIndexRef = useRef(selectedStreamIndex);
  selectedStreamIndexRef.current = selectedStreamIndex;
  // Player ref (assigned once the player exists below) so selectStream can read
  // the live position without a use-before-declaration of `player`.
  const playerRef = useRef<{ currentTime: number } | null>(null);
  // until the new stream resolves (directSourceUri falls back to the new
  // activeStream.link). Without this the player kept the old stream with no
  // loading indicator.
  const selectStream = useCallback((index: number) => {
    // (that is the full-screen initial-load hourglass). Streams are already
    // resolved, so we set processedStreamUrl to the chosen server's direct link;
    // the video swaps in place while the small in-player buffering indicator shows.
    const next = streamsRef.current[index];
    // Carry the live position so a server change continues where it was, not
    const live = playerRef.current?.currentTime ?? 0;
    carriedPositionRef.current =
      Number.isFinite(live) && live > 5 ? live : carriedPositionRef.current;
    setStreamError(null);
    setIsResolvingStream(false);
    setIsBuffering(true);
    playbackRetryRef.current = NO_PLAYBACK_RETRY;
    setSelectedStreamIndex(index);
    setProcessedStreamUrl(next?.link || '');
  }, []);
  const [processedStreamUrl, setProcessedStreamUrl] = useState<string>('');
  const [isResolvingStream, setIsResolvingStream] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // Material 3 Expressive loading animation
  const loadingOpacity = useSharedValue(0);
  const loadingScale = useSharedValue(0);

  const lockButtonTranslateY = useSharedValue(-150);
  const lockButtonOpacity = useSharedValue(0);
  const lockButtonStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: lockButtonTranslateY.value }],
    opacity: lockButtonOpacity.value,
  }));

  const [showControls, setShowControls] = useState(true);
  const [controlsVisibleAt, setControlsVisibleAt] = useState(() => Date.now());
  const [screenLocked, setScreenLocked] = useState(false);
  // the screen shows it for a few seconds (handleLockedScreenTap).
  const [showUnlockButton, setShowUnlockButton] = useState(false);
  const unlockButtonTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const togglePlayerLock = useCallback(() => {
    setScreenLocked((prev) => {
      const next = !prev;
      setShowUnlockButton(false);
      if (unlockButtonTimerRef.current) {
        clearTimeout(unlockButtonTimerRef.current);
        unlockButtonTimerRef.current = null;
      }
      if (!next) setShowControls(true);
      return next;
    });
  }, []);
  const handleLockedScreenTap = useCallback(() => {
    if (showUnlockButton) {
      setShowUnlockButton(false);
      return;
    }
    setShowUnlockButton(true);
    if (unlockButtonTimerRef.current) clearTimeout(unlockButtonTimerRef.current);
    unlockButtonTimerRef.current = setTimeout(() => setShowUnlockButton(false), 10000);
  }, [showUnlockButton]);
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
  const playbackRetryRef = useRef<PlaybackRetryState>(NO_PLAYBACK_RETRY);
  // Retry counter for the initial provider getStream() resolution (separate
  // from per-stream playback retries).
  const resolveRetryRef = useRef(0);
  // Stream whose links were last refreshed after its reload failed, so we only
  const linkRefreshRef = useRef<unknown>(null);
  // Live position carried across a server switch so playback continues where it
  const carriedPositionRef = useRef<number | null>(null);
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
  const decoderModeRef = useRef<'hardware' | 'software'>('hardware');
  const decoderRestartRef = useRef(false);
  const decoderSwitchBusyRef = useRef(false);
  const manualDecoderModeRef = useRef<'hardware' | 'software' | null>(null);

  useEffect(() => { decoderModeRef.current = decoderMode; }, [decoderMode]);
  // Reset the manual-switch guard whenever the stream changes.
  useEffect(() => { manualDecoderModeRef.current = null; }, [selectedStreamIndex]);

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
  // captured once per stream into a ref and applied a single time when the
  // stream is ready (duration known). No "Resume?" card, no re-seek loop.
  const initialResumeRef = useRef<number>(0);
  const pendingSeekRef = useRef<number | null>(null);
  const [autoNextVisible, setAutoNextVisible] = useState(false);
  const [providerEpisodes, setProviderEpisodes] = useState<PlayerEpisodeItem[]>([]);

  const media = isProviderMode
    ? undefined
    : data.media.find((item) => item.id === params.id);

  const [subtitleSearchQuery, setSubtitleSearchQuery] = useState<string>(params.title || media?.title || '');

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
  // Refs so the stable player status listener reads current values without
  // re-subscribing (avoids stale-closure wrong-server decisions).
  const activeStreamRef = useRef(activeStream);
  activeStreamRef.current = activeStream;
  // Last source object handed to the native player, so a transient error can
  // reload the SAME stream at a position without re-fetching from the provider.
  const currentSourceRef = useRef<{
    uri: string;
    headers?: Record<string, string>;
    type?: string;
    metadata?: { title?: string; subtitle?: string; artist?: string };
  } | null>(null);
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

  const currentEpisodeId = isProviderMode
    ? (params.episodeLink?.trim() || providerLink)
    : (episode?.id ?? params.episodeId);
  const nextEpisode = useMemo(
    () => getNextEpisode(activeEpisodes, currentEpisodeId),
    [activeEpisodes, currentEpisodeId],
  );

  // Key the entry by the CONTENT page (sourceLink), not the episode link, so a
  // series has one entry whose infoUrl always resolves to full details.
  const contentLink = params.sourceLink?.trim() || providerLink;
  const continueWatchingId = isProviderMode && contentLink
    ? `${providerValue}:${contentLink}`
    : '';

  useEffect(() => {
    if (!isProviderMode || !continueWatchingId || !directSourceUri) return;
    console.log('[CWWRITE]', JSON.stringify({
      contentLink: contentLink?.slice(0, 70),
      link: providerLink?.slice(0, 70),
      sourceLink: params.sourceLink?.slice(0, 70),
      epLink: params.episodeLink?.slice(0, 70),
    }));
    upsertContinueWatching({
      id: continueWatchingId,
      title: params.title || 'Now Playing',
      episodeTitle: params.episodeTitle,
      seasonTitle: params.seasonTitle,
      type: streamType,
      poster: params.image,
      background: params.image,
      providerValue,
      infoUrl: contentLink,
      link: providerLink,
      positionSeconds: 0,
      durationSeconds: 0,
      updatedAt: Date.now(),
    });
  }, [
    isProviderMode,
    continueWatchingId,
    directSourceUri,
    params.title,
    params.episodeTitle,
    params.seasonTitle,
    params.image,
    streamType,
    providerValue,
    contentLink,
    providerLink,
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
  playerRef.current = player;

  // decoder after a failure. Reflect it and tell the user (only if a manual
  // switch was in flight).
  useEffect(() => {
    const listener = DeviceEventEmitter.addListener(
      'AstraVideoDecoderFallback',
      (event: { viewTags?: number[] }) => {
        const tag = videoRef.current ? resolveVideoTag(videoRef.current) : null;
        if (tag != null && event.viewTags?.includes(tag)) {
          decoderRestartRef.current = true;
          if (manualDecoderModeRef.current) {
            setDecoderToast('Decoder failed. Using the fallback decoder.');
            setTimeout(() => setDecoderToast(null), 2500);
            manualDecoderModeRef.current = null;
          }
        }
      },
    );
    return () => listener.remove();
  }, [videoRef]);

  // warn if the requested one could not be applied.
  const refreshDecoderStatus = useCallback(() => {
    void getVideoDecoderMode(videoRef.current).then((mode) => {
      if (mode === 'software' || mode === 'hardware') {
        decoderModeRef.current = mode;
        setDecoderMode(mode);
        if (manualDecoderModeRef.current && mode !== manualDecoderModeRef.current) {
          setDecoderToast('Selected decoder unavailable. Using the fallback decoder.');
          setTimeout(() => setDecoderToast(null), 2500);
          manualDecoderModeRef.current = null;
        }
      }
    });
  }, [videoRef]);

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
      setCurrentTime(0);
      setDuration(0);
      if (isProviderMode && ep.link) {
        router.setParams({
          link: ep.link,
          episodeLink: ep.link,
          episodeTitle: ep.title,
          image: ep.thumbnailUri || backdrop || '',
          sourceLink: params.sourceLink?.trim() || providerLink,
        });
      } else if (media && ep.source) {
        router.setParams({ id: media.id, episodeId: ep.id });
      }
    },
    [isProviderMode, media, router, backdrop, params.sourceLink, providerLink],
  );

  const playNextEpisodeNow = useCallback(() => {
    if (nextEpisode) {
      playEpisodeById(nextEpisode);
    }
  }, [nextEpisode, playEpisodeById]);

  // Refs so the stable player status listener reads current values without
  // re-subscribing on every sleep-timer / episode / autoplay change.
  const sleepTimerRef = useRef(sleepTimer);
  sleepTimerRef.current = sleepTimer;
  const nextEpisodeRef = useRef(nextEpisode);
  nextEpisodeRef.current = nextEpisode;
  const autoplayNextRef = useRef(autoplayNext);
  autoplayNextRef.current = autoplayNext;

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
          const firstLink = resolved[0]?.link;
          setProcessedStreamUrl(firstLink || '');
        } else {
          throw new Error('No playable streams returned by provider.');
        }
      } catch {
        if (!controller.signal.aborted) {
          if (resolveRetryRef.current === 0) {
            resolveRetryRef.current += 1;
            ToastAndroid.show('Playback interrupted, retrying', ToastAndroid.SHORT);
            setTimeout(() => setReloadKey((k) => k + 1), 600);
          } else {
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
    // Remember the exact source so a transient playback error can reload the
    // same stream at a position without re-fetching from the provider.
    currentSourceRef.current = rawSource;

    const sidecarTracks =
      isProviderMode && activeStream?.subtitles && activeStream.subtitles.length > 0
        ? activeStream.subtitles
        : undefined;

    void (async () => {
      setIsBuffering(true);
      setCurrentTime(0);
      setDuration(0);
      setBufferedPosition(0);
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

        // Capture the resume target once (duration unknown at this point). It is
        // applied in readyToPlay when the real duration is known.
        // A carried position (server switch) takes precedence over the saved
        if (carriedPositionRef.current != null) {
          initialResumeRef.current = carriedPositionRef.current;
          carriedPositionRef.current = null;
        } else if (!isProviderMode && media && params.id && !episode) {
          const saved = data.progress[media.id]?.positionSeconds ?? 0;
          if (saved > 5) initialResumeRef.current = saved;
        } else if (isProviderMode && continueWatchingId && !episode) {
          // Provider mode (Continue Watching): resume ONLY when the details
          // Resume card passed a position. A direct play (dropdown/episode card)
          const paramRaw = params.positionSeconds;
          if (paramRaw !== undefined) {
            const saved = Number(paramRaw) || 0;
            if (saved > 5) initialResumeRef.current = saved;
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
    continueWatchingId,
  ]);

  // Reload the CURRENT stream at `position` without re-fetching the provider
  // sees a change and reloads; readyToPlay applies pendingSeekRef.
  const reloadCurrentAt = useCallback(
    (position: number) => {
      const src = currentSourceRef.current;
      if (!src) return;
      pendingSeekRef.current = Number.isFinite(position)
        ? Math.max(0, position)
        : 0;
      setIsBuffering(true);
      replaceVideoSource({ ...src });
      player.playbackRate = playbackRateRef.current;
      player.play();
    },
    [player, replaceVideoSource],
  );

  // Resolves the new stream list, or null on failure.
  const refreshLinks = useCallback(async (): Promise<Stream[] | null> => {
    if (!isProviderMode) return null;
    const controller = new AbortController();
    try {
      const resolved = await providerManager.getStream({
        link: params.link?.trim() || providerLink,
        type: streamType,
        providerValue,
        signal: controller.signal,
      });
      return resolved.length > 0 ? resolved : null;
    } catch {
      return null;
    }
  }, [isProviderMode, params.link, providerLink, streamType, providerValue]);

  // Move to the next already-resolved server. Returns false when none is left.
  const switchToNextServer = useCallback((): boolean => {
    const idx = selectedStreamIndexRef.current;
    if (isProviderMode && idx < streamsRef.current.length - 1) {
      ToastAndroid.show(
        'Video could not be played, Trying next server',
        ToastAndroid.SHORT,
      );
      selectStream(idx + 1);
      return true;
    }
    return false;
  }, [isProviderMode, selectStream]);

  // or give up. Driven by decidePlaybackError (permanent vs transient errors).
  const handleVideoError = useCallback(
    (e: unknown) => {
      const stream = activeStreamRef.current;
      const position = player.currentTime;
      const { action, state } = decidePlaybackError(
        playbackRetryRef.current,
        stream,
        e,
        Date.now(),
      );
      playbackRetryRef.current = state;

      if (action === 'retry') {
        ToastAndroid.show('Playback interrupted, retrying', ToastAndroid.SHORT);
        reloadCurrentAt(position);
        return;
      }

      // The reload failed too (or the error is permanent). Ask the provider for
      // new links once for this stream, keeping the same server.
      if (
        isProviderMode &&
        !isContainerParsingError(e) &&
        state.retried &&
        linkRefreshRef.current !== stream
      ) {
        linkRefreshRef.current = stream;
        ToastAndroid.show('Getting a new link', ToastAndroid.SHORT);
        void refreshLinks().then((resolved) => {
          if (resolved && resolved.length > 0) {
            const keep = Math.min(
              selectedStreamIndexRef.current,
              resolved.length - 1,
            );
            carriedPositionRef.current =
              Number.isFinite(position) && position > 5 ? position : null;
            playbackRetryRef.current = NO_PLAYBACK_RETRY;
            setStreams(resolved);
            setSelectedStreamIndex(keep);
            setProcessedStreamUrl(resolved[keep]?.link || '');
            setIsBuffering(true);
            return;
          }
          if (!switchToNextServer()) {
            ToastAndroid.show(
              'Video could not be played, try again later',
              ToastAndroid.SHORT,
            );
            router.back();
          }
        });
        return;
      }

      if (!switchToNextServer()) {
        ToastAndroid.show(
          'Video could not be played, try again later',
          ToastAndroid.SHORT,
        );
        router.back();
      }
    },
    [
      player,
      isProviderMode,
      refreshLinks,
      reloadCurrentAt,
      router,
      selectStream,
      switchToNextServer,
    ],
  );
  const handleVideoErrorRef = useRef(handleVideoError);
  handleVideoErrorRef.current = handleVideoError;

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
        playbackRetryRef.current = markPlaybackLoaded(
          playbackRetryRef.current,
          activeStreamRef.current,
          Date.now(),
        );
        setStreamError(null);
        setSubtitleTracks(player.availableSubtitleTracks ?? []);
        setSelectedSubtitleTrack(player.subtitleTrack);
        // player (native restored position + play state) — skip re-applying
        // resume — and always sync the label to the decoder actually in use.
        const decoderRestart = decoderRestartRef.current;
        decoderRestartRef.current = false;
        refreshDecoderStatus();
        // getStartPosition applied at stream-ready). pendingSeekRef covers a
        // manual seek requested before load; initialResumeRef is the saved
        // resume point captured at load.
        if (!decoderRestart && player.duration > 0) {
          let target: number | null = null;
          if (pendingSeekRef.current != null) {
            target = pendingSeekRef.current;
            pendingSeekRef.current = null;
          } else if (
            initialResumeRef.current > 5 &&
            !isWatched(initialResumeRef.current, player.duration) &&
            initialResumeRef.current < player.duration - 15
          ) {
            target = initialResumeRef.current;
          }
          initialResumeRef.current = 0;
          if (target != null) {
            const clamped = Math.max(0, Math.min(player.duration, target));
            player.currentTime = clamped;
            setCurrentTime(clamped);
          }
        }
      } else if (status === 'loading') {
        setIsBuffering(true);
      } else if (status === 'error') {
        setIsBuffering(false);
        handleVideoErrorRef.current(error);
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
      if (!isProviderMode && params.id) {
        updateProgress(params.id, player.currentTime, player.duration);
      }
      if (isProviderMode && continueWatchingId) {
        updateContinueWatchingProgress(continueWatchingId, player.duration, player.duration);
      }
      if (shouldStopAtEpisodeEnd(sleepTimerRef.current)) {
        player.pause();
        setSleepTimer(SLEEP_TIMER_OFF);
        setSleepMinutesLeft(null);
        return;
      }
      if (nextEpisodeRef.current) {
        if (autoplayNextRef.current) {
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
        !isProviderMode &&
        params.id &&
        player.playing &&
        player.duration > 0 &&
        Math.floor(time) % 5 === 0
      ) {
        updateProgress(params.id, time, player.duration);
      }
      if (
        isProviderMode &&
        continueWatchingId &&
        player.playing &&
        player.duration > 0 &&
        Math.floor(time) % 5 === 0
      ) {
        updateContinueWatchingProgress(continueWatchingId, time, player.duration);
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
    isProviderMode,
    params.id,
    updateProgress,
    continueWatchingId,
    updateContinueWatchingProgress,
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
        setSleepToast('Sleep timer finished — playback paused');
        setTimeout(() => setSleepToast(null), 3500);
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
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    void KeepAwake.activateKeepAwakeAsync().catch(() => {});
    if (Platform.OS === 'android') {
      StatusBar.setHidden(true, 'slide');
      SystemBars.setHidden(true);
      NavigationBar.setVisibilityAsync('hidden').catch(() => {});
    }
    return () => {
      if (!isProviderMode && params.id) {
        updateProgress(params.id, player.currentTime, player.duration);
      }
      if (isProviderMode && continueWatchingId) {
        updateContinueWatchingProgress(continueWatchingId, player.currentTime, player.duration);
      }
      ScreenOrientation.unlockAsync().catch(() => {});
      KeepAwake.deactivateKeepAwake().catch(() => {});
    if (Platform.OS === 'android') {
      StatusBar.setHidden(false, 'slide');
      SystemBars.setHidden(false);
      NavigationBar.setVisibilityAsync('visible').catch(() => {});
    }
    };
  }, [isProviderMode, params.id, player, updateProgress, continueWatchingId, updateContinueWatchingProgress]);

  const isFullScreenRef = useRef(true);
  useEffect(() => {
    isFullScreenRef.current = true;
  }, []);

  const applyPlayerSystemBars = useCallback(() => {
    if (Platform.OS !== 'android') return;
    StatusBar.setHidden(true, 'slide');
    SystemBars.setHidden(true);
    NavigationBar.setVisibilityAsync('hidden').catch(() => {});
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

  useEffect(() => {
    const shouldShow =
      (screenLocked && showUnlockButton) || (!screenLocked && showControls);
    lockButtonTranslateY.value = withTiming(shouldShow ? 0 : -150, { duration: 250 });
    lockButtonOpacity.value = withTiming(shouldShow ? 1 : 0, { duration: 250 });
  }, [screenLocked, showUnlockButton, showControls, lockButtonTranslateY, lockButtonOpacity]);

  const seekTo = useCallback(
    (targetTime: number) => {
      if (!Number.isFinite(targetTime)) return;
      // Stream not ready yet (duration 0): stash and apply on load.
      if (!(player.duration > 0) || player.duration === 0) {
        pendingSeekRef.current = targetTime;
        return;
      }
      const maxT = player.duration > 0 ? player.duration : targetTime;
      const clamped = Math.max(0, Math.min(maxT, targetTime));
      player.currentTime = clamped;
      setCurrentTime(clamped);
      revealControls();
    },
    [player, revealControls],
  );

  // is applied once in readyToPlay via initialResumeRef; nothing to do here.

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

  // TV (Android TV / tvOS) D-pad remote controls: play/pause, seek, controls
  // visibility. No-op on mobile (isTV false).
  const videoPositionRef = useRef({ position: 0, duration: 0 });
  videoPositionRef.current = { position: currentTime, duration };
  const tvControls = usePlayerTVControls({
    playerRef: videoRef as React.RefObject<any>,
    videoPositionRef,
    showControls,
    setShowControls,
    onTogglePlayPause: togglePlayPause,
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
      // that is applied to the player only (volumeBoost). The gesture passes the
      // raw level (0..maxVolume); split it into system + boost.
      const { level, system, boost } = getPlayerVolumeLevels(nextVol, maxVolume);
      player.volume = boost;
      player.muted = level === 0;
      setVolume(level);
      // Drive the real device volume too. Ignore failures (e.g. permissions).
      if (system !== lastSystemVolumeRef.current) {
        lastSystemVolumeRef.current = system;
        VolumeManager.setVolume(system).catch(() => {});
      }
    },
    [player, maxVolume],
  );

  const handleBrightnessChange = useCallback((nextBrightness: number) => {
    const clamped = Math.max(0, Math.min(1, nextBrightness));
    setScreenBrightness(clamped);
    Brightness.setBrightnessAsync(clamped).catch(() => {});
  }, []);

  // Load the device's current volume + brightness when the player opens and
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
      .catch(() => {});
    Brightness.getBrightnessAsync()
      .then((b) => {
        if (mounted) setScreenBrightness(Math.max(0, Math.min(1, b)));
      })
      .catch(() => {});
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
      setContentFit(fit);
      updateSettings({ playerContentFit: fit });
    },
    [updateSettings],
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
  const [connectedDlnaDevice, setConnectedDlnaDevice] = useState<DlnaDevice | null>(null);

  const isCasting = Boolean(castSession && remoteMediaClient);
  const isDlnaCasting = Boolean(connectedDlnaDevice);
  const isRemoteCasting = isCasting || isDlnaCasting;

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
      } catch {}
    })();

    try { startedSub = sm.onSessionStarted?.((session: any) => { setCastSession(session); setRemoteMediaClient(session.getClient()); setCastSheetVisible(false); try { const dev = session.getCastDevice?.(); if (dev?.friendlyName) setConnectedCastDeviceName(dev.friendlyName); } catch {} }); } catch {}
    try { endedSub = sm.onSessionEnded?.(() => { setCastSession(null); setRemoteMediaClient(null); setConnectedCastDeviceName(null); }); } catch {}

    return () => {
      try { startedSub?.remove?.(); } catch {}
      try { endedSub?.remove?.(); } catch {}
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
      } catch {}
    })();
    return () => { active = false; };
  }, [isCasting, directSourceUri, currentTime, isPlaying, remoteMediaClient, displayTitle, displaySubtitle, backdrop]);

  useEffect(() => {
    if (!isCasting || !remoteMediaClient) return;
    void (async () => {
      try {
        if (isPlaying) await remoteMediaClient.play();
        else await remoteMediaClient.pause();
      } catch {}
    })();
  }, [isCasting, isPlaying, remoteMediaClient]);

  useEffect(() => {
    if (!isDlnaCasting || !connectedDlnaDevice) return;
    void (async () => {
      try {
        if (isPlaying) await dlnaService.play(connectedDlnaDevice);
        else await dlnaService.pause(connectedDlnaDevice);
      } catch {}
    })();
  }, [isDlnaCasting, isPlaying, connectedDlnaDevice]);

  useEffect(() => {
    if (!isCasting || !remoteMediaClient) return;
    void (async () => {
      try {
        await remoteMediaClient.seek({ position: currentTime });
      } catch {}
    })();
  }, [isCasting, currentTime, remoteMediaClient]);

  useEffect(() => {
    if (!isDlnaCasting || !connectedDlnaDevice) return;
    void (async () => {
      try {
        await dlnaService.seek(connectedDlnaDevice, currentTime);
      } catch {}
    })();
  }, [isDlnaCasting, currentTime, connectedDlnaDevice]);

  const stopCasting = useCallback(async () => {
    if (isDlnaCasting && connectedDlnaDevice) {
      try {
        await dlnaService.stop(connectedDlnaDevice);
      } catch {}
    } else {
      try {
        const sm = GoogleCast.getSessionManager();
        await sm.endCurrentSession?.();
      } catch {}
    }
    setConnectedCastDeviceName(null);
    setConnectedDlnaDevice(null);
    setCastSheetVisible(false);
  }, [connectedDlnaDevice, isDlnaCasting]);

  const handleCastPress = useCallback(() => {
    if (!castAvailable) {
      return;
    }
    if (isRemoteCasting) {
      void stopCasting();
      return;
    }
    setCastSheetVisible(true);
  }, [castAvailable, isRemoteCasting, stopCasting]);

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

  const handleSelectDlna = useCallback(
    async (device: DlnaDevice) => {
      if (!directSourceUri) return;
      try {
        setConnectedDlnaDevice(device);
        await dlnaService.loadMedia(
          device,
          directSourceUri,
          displayTitle,
          undefined,
          0,
          0,
        );
        setCastSheetVisible(false);
      } catch (error: any) {
        setConnectedDlnaDevice(null);
        ToastAndroid.show(error?.message || 'DLNA playback failed', ToastAndroid.SHORT);
      }
    },
    [directSourceUri, displayTitle],
  );

  const changeVideoDecoder = useCallback(async () => {
    if (decoderSwitchBusyRef.current) return;
    if (!videoRef.current || !NativeModules.VideoDecoder) return;
    decoderSwitchBusyRef.current = true;
    decoderRestartRef.current = true;
    void Haptics.selectionAsync().catch(() => {});
    revealControls();
    try {
      const next = decoderModeRef.current === 'hardware' ? 'software' : 'hardware';
      manualDecoderModeRef.current = next;
      setDecoderToast(`Switching to ${next === 'software' ? 'SW' : 'HW'} decoder`);
      setTimeout(() => setDecoderToast(null), 1500);
      const status = await setVideoDecoderMode(videoRef.current, next);
      if (!status?.restarting) {
        decoderRestartRef.current = false;
        if (status?.mode !== next) {
          setDecoderToast('Selected decoder unavailable. Keeping the current decoder');
          setTimeout(() => setDecoderToast(null), 2500);
        }
        manualDecoderModeRef.current = null;
      }
      decoderModeRef.current = status?.mode === 'software' ? 'software' : 'hardware';
      setDecoderMode(decoderModeRef.current);
    } catch (error) {
      manualDecoderModeRef.current = null;
      decoderRestartRef.current = false;
      setDecoderToast(error instanceof Error ? error.message : 'Could not change the video decoder');
      setTimeout(() => setDecoderToast(null), 2500);
    } finally {
      decoderSwitchBusyRef.current = false;
    }
  }, [revealControls, videoRef]);

  const handleControlPress = useCallback(
    (id: PlayerControlId) => {
      revealControls();
      switch (id) {
        case 'sleep':
          setSheetType('sleep');
          setSettingsVisible(true);
          break;
        case 'lock':
          togglePlayerLock();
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
      // the native "default"/track name).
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

  // indicator (rendered as an overlay below), NOT a full-screen hourglass.
  // The video view stays mounted so switching servers swaps the source in place.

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
            playbackRetryRef.current = NO_PLAYBACK_RETRY;
            router.back();
          }}>
          <Text style={{ color: '#ffffff', fontWeight: 'bold', fontSize: 16 }}>
            Go Back
          </Text>
        </TVFocusable>
      </View>
    );
  }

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
            setSheetType('server');
            setSettingsVisible(true);
          }}
          style={[
            localStyles.statusButtonRow,
            { marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' },
          ]}>
          <MaterialCommunityIcons name="server" size={20} color={accent.color} />
          <Text style={[localStyles.statusButtonText, { color: accent.color }]}>
            {serverStream?.server || 'Change server'}
          </Text>
        </Pressable>
      </View>
    );
  }

  const videoResizeMode: 'none' | 'cover' | 'stretch' | 'contain' =
    contentFit === 'cover' ? 'cover' : contentFit === 'stretch' ? 'stretch' : 'contain';

  return (
    <View style={[localStyles.playerScreen, { backgroundColor: '#000' }]}>
      {/* CastButton must be rendered (off-screen) so MediaRouter discovery starts on Android */}
      <CastButton style={{ position: 'absolute', left: -9999, top: -9999, width: 1, height: 1 }} pointerEvents="none" />

      {/* Always render the video so the AnimatedVideo hook count stays stable
          across renders. When there's no source, pass undefined and hide it. */}
      <AnimatedVideo
        ref={videoRef}
        {...videoProps}
        {...eventHandlers}
        // Android zooms via the native videoZoom prop; iOS uses the wrapper
        // transform below (scale: 1 on Android = no-op, videoZoom prop does the work).
        animatedProps={Platform.OS === 'android' ? videoZoomProps : undefined}
        resizeMode={videoResizeMode}
        subtitleDelayMs={subtitleDelayMs}
        audioDelayMs={audioDelayMs}
        subtitleStyle={{
          fontSize: subtitleQuickStyle.fontSize,
          paddingBottom: subtitleQuickStyle.paddingBottom,
        }}
        style={[
          localStyles.playerVideo,
          videoZoomAnimatedStyle,
        ]}
        source={directSourceUri ? videoProps.source : undefined}
      />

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
        <LinearGradient
          colors={['rgba(0,0,0,0.35)', 'rgba(0,0,0,0.12)', 'rgba(0,0,0,0.55)']}
          locations={[0, 0.5, 1]}
          style={localStyles.controlsScrim}
          pointerEvents="none"
        />
        <View
          pointerEvents={showControls || screenLocked ? 'box-none' : 'none'}
          style={[localStyles.topHeader, { paddingTop: 10 }]}>
          <View style={localStyles.topHeaderRow}>
            {screenLocked ? null : (
              <>
                <TVFocusable
                  accessibilityLabel="Go back"
                  onPress={() => router.back()}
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
            <CenterPlayButton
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
                <LoadingIndicator size={58} color={accent.color} />
              ) : (
                <MaterialIcons
                  name={isPlaying ? 'pause' : 'play-arrow'}
                  size={44 * controlScale}
                  color="#FFFFFF"
                />
              )}
            </CenterPlayButton>
          </Animated.View>
        ) : null}

        {activeSkipInterval && skipIntroLabel ? (          <Animated.View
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

      {screenLocked && (
        <Pressable
          accessibilityLabel="Locked screen"
          style={localStyles.lockTapCatcher}
          onPress={handleLockedScreenTap}
        />
      )}
      {screenLocked && (
        <ReanimatedAnimated.View
          pointerEvents={showUnlockButton ? 'auto' : 'none'}
          style={[
            localStyles.lockBtnTop,
            localStyles.unlockBtn,
            lockButtonStyle,
            { zIndex: 50 },
          ]}>
          <TVFocusable
            accessibilityLabel="Unlock screen"
            onPress={() => {
              setScreenLocked(false);
              setShowUnlockButton(false);
              revealControls();
            }}
            borderRadius={22}>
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
    onSelectStream={selectStream}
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
            ToastAndroid.show('Could not add subtitle', ToastAndroid.SHORT);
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

      {isRemoteCasting ? (
        <View style={localStyles.castStatusPill} pointerEvents="none">
          <MaterialIcons name="cast" size={16} color="#4CAF50" />
          <Text style={localStyles.castStatusText}>
            Casting to {connectedDlnaDevice?.name ?? connectedCastDeviceName ?? 'device'}
          </Text>
        </View>
      ) : null}

      <CastDeviceSheet
        visible={castSheetVisible}
        onClose={() => setCastSheetVisible(false)}
        isCasting={isCasting}
        connectedDeviceName={connectedCastDeviceName}
        connectedDlnaDeviceId={connectedDlnaDevice?.id ?? null}
        onConnect={startCastSession}
        onSelectDlna={handleSelectDlna}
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
  lockTapCatcher: {
    ...StyleSheet.absoluteFill,
    zIndex: 40,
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
