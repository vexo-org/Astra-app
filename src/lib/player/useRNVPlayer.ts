/**
 * react-native-video compat layer.
 *
 * Astra's player screen, seek bar and settings sheet were all written against
 * expo-video's imperative `VideoPlayer` object (player.currentTime,
 * player.playbackRate, player.audioTrack, player.addListener(...), ...).
 *
 * react-native-video is declarative (props + events on <Video>). To avoid
 * rewriting ~40 call sites and 4 child components, this hook exposes a
 * `player` facade with the *same shape* expo-video uses, backed by
 * react-native-video under the hood. Child components keep importing
 * `VideoPlayer` types from expo-video — the facade is structurally compatible.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { findNodeHandle, NativeModules } from 'react-native';
import type {
  ReactVideoProps,
  ReactVideoSource,
  VideoRef,
} from 'react-native-video';

export interface RNVPlayerTrackSize {
  width: number;
  height: number;
}

export interface RNVPlayerVideoTrack {
  id: string;
  url?: string | null;
  bitrate: number | null;
  averageBitrate?: number | null;
  peakBitrate?: number | null;
  frameRate?: number | null;
  mimeType?: string | null;
  isSupported?: boolean;
  codecs?: string;
  size: RNVPlayerTrackSize;
  videoRange: 'sdr' | 'hlg' | 'pq';
  index: number;
  selected: boolean;
}

export interface RNVPlayerAudioTrack {
  id?: string;
  label: string;
  name?: string;
  language: string;
  mimeType?: string;
  isDefault?: boolean;
  autoSelect?: boolean;
  bitrate?: number;
  index: number;
}

export interface RNVPlayerTextTrack {
  id?: string;
  label: string;
  name?: string;
  language: string;
  mimeType?: string;
  isDefault?: boolean;
  autoSelect?: boolean;
  index: number;
}

/**
 * Type aliases matching the names child components historically imported from
 * expo-video. Child components import these from here instead of 'expo-video'
 * so the player facade is structurally compatible end-to-end.
 */
export type VideoPlayer = RNVPlayerFacade;
export type VideoTrack = RNVPlayerVideoTrack;
export type AudioTrack = RNVPlayerAudioTrack;
export type SubtitleTrack = RNVPlayerTextTrack;

/** expo-video exposes a VideoThumbnail type for the seek bar preview. */
export type VideoThumbnail = {
  timestampMs: number;
  uri: string;
};

interface Listener {
  (...args: any[]): void;
}

type ListenerMap = Map<string, Set<Listener>>;

export interface RNVPlayerFacade {
  // playback control
  play: () => void;
  pause: () => void;
  get playing(): boolean;
  // time
  get currentTime(): number;
  set currentTime(v: number);
  get duration(): number;
  get bufferedPosition(): number;
  // rate / volume
  get playbackRate(): number;
  set playbackRate(v: number);
  get volume(): number;
  set volume(v: number);
  get muted(): boolean;
  set muted(v: boolean);
  // config (write-only, applied on next render)
  loop: boolean;
  timeUpdateEventInterval: number;
  preservesPitch: boolean;
  staysActiveInBackground: boolean;
  showNowPlayingNotification: boolean;
  // tracks
  get availableVideoTracks(): RNVPlayerVideoTrack[];
  get videoTrack(): RNVPlayerVideoTrack | null;
  get availableAudioTracks(): RNVPlayerAudioTrack[];
  get audioTrack(): RNVPlayerAudioTrack | null;
  set audioTrack(v: RNVPlayerAudioTrack | null);
  get availableSubtitleTracks(): RNVPlayerTextTrack[];
  get subtitleTrack(): RNVPlayerTextTrack | null;
  set subtitleTrack(v: RNVPlayerTextTrack | null);
  get maxResolution(): RNVPlayerTrackSize | null;
  set maxResolution(v: RNVPlayerTrackSize | null);
  /**
   * expo-video exposes seek-bar thumbnail generation. react-native-video has
   * no native thumbnail API, so this is a no-op stub that resolves to [] —
   * the seek bar gracefully shows no preview thumbnails.
   */
  generateThumbnailsAsync(
    times: number | number[],
    options?: { maxWidth?: number; maxHeight?: number },
  ): Promise<RNVPlayerThumbnail[]>;
  // events (expo-video style)
  addListener(event: string, cb: Listener): { remove: () => void };
  removeAllListeners(event: string): void;
}

export interface RNVPlayerThumbnail {
  timestampMs: number;
  uri: string;
}

export interface UseRNVPlayerResult {
  player: RNVPlayerFacade;
  videoRef: React.MutableRefObject<VideoRef | null>;
  /** Props to spread onto <Video> (source, paused, rate, ...). */
  videoProps: Pick<
    ReactVideoProps,
    | 'source'
    | 'paused'
    | 'rate'
    | 'volume'
    | 'muted'
    | 'resizeMode'
    | 'repeat'
    | 'selectedAudioTrack'
    | 'selectedTextTrack'
    | 'selectedVideoTrack'
    | 'progressUpdateInterval'
    | 'playInBackground'
    | 'preventsDisplaySleepDuringVideoPlayback'
  >;
  /** Event handlers to spread onto <Video> (onLoad, onProgress, ...). */
  eventHandlers: Pick<
    ReactVideoProps,
    | 'onLoad'
    | 'onProgress'
    | 'onBuffer'
    | 'onPlaybackStateChanged'
    | 'onPlaybackRateChange'
    | 'onVolumeChange'
    | 'onEnd'
    | 'onError'
    | 'onVideoTracks'
    | 'onAudioTracks'
    | 'onTextTracks'
  >;
  /** Replace the current source (imperative, like expo-video replaceAsync). */
  replace: (source: ReactVideoSource | null) => void;
}

const toSize = (w?: number, h?: number): RNVPlayerTrackSize => ({
  width: w ?? 0,
  height: h ?? 0,
});

export function useRNVPlayer(options?: {
  progressUpdateIntervalMs?: number;
  playInBackground?: boolean;
}): UseRNVPlayerResult {
  const progressUpdateIntervalMs = options?.progressUpdateIntervalMs ?? 250;
  const playInBackground = options?.playInBackground ?? false;

  const videoRef = useRef<VideoRef | null>(null);

  // --- reactive state mirrored from native events ---
  const [paused, setPaused] = useState(true);
  const [rate, setRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedPosition, setBufferedPosition] = useState(0);
  const [videoTracks, setVideoTracks] = useState<RNVPlayerVideoTrack[]>([]);
  const [audioTracks, setAudioTracks] = useState<RNVPlayerAudioTrack[]>([]);
  const [textTracks, setTextTracks] = useState<RNVPlayerTextTrack[]>([]);

  // selected track indices (react-native-video selects by index / id)
  const [selectedVideoIndex, setSelectedVideoIndex] = useState<number | null>(null);
  const [selectedAudioIndex, setSelectedAudioIndex] = useState<number | null>(null);
  const [selectedTextIndex, setSelectedTextIndex] = useState<number | null>(null);
  const [maxResolution, setMaxResolution] = useState<RNVPlayerTrackSize | null>(null);

  // source is controlled via replace() (imperative, like expo-video replaceAsync)
  const [source, setSource] = useState<ReactVideoSource | undefined>(undefined);

  // live mirrors so getters don't go stale
  const live = useRef({
    paused: true,
    rate: 1,
    volume: 1,
    muted: false,
    currentTime: 0,
    duration: 0,
    bufferedPosition: 0,
    videoTracks: [] as RNVPlayerVideoTrack[],
    audioTracks: [] as RNVPlayerAudioTrack[],
    textTracks: [] as RNVPlayerTextTrack[],
    selectedAudioIndex: null as number | null,
    selectedTextIndex: null as number | null,
    maxResolution: null as RNVPlayerTrackSize | null,
  });

  // Throttle onProgress state writes to ~1Hz (refs stay live every tick).
  const lastProgressStateRef = useRef(0);

  useEffect(() => {
    live.current.paused = paused;
    live.current.rate = rate;
    live.current.volume = volume;
    live.current.muted = muted;
    live.current.currentTime = currentTime;
    live.current.duration = duration;
    live.current.bufferedPosition = bufferedPosition;
    live.current.videoTracks = videoTracks;
    live.current.audioTracks = audioTracks;
    live.current.textTracks = textTracks;
    live.current.selectedAudioIndex = selectedAudioIndex;
    live.current.selectedTextIndex = selectedTextIndex;
    live.current.maxResolution = maxResolution;
  });

  // event listeners (expo-video style)
  const listeners = useRef<ListenerMap>(new Map());

  const emit = useCallback((event: string, ...args: any[]) => {
    const set = listeners.current.get(event);
    if (!set) return;
    for (const cb of set) {
      try {
        cb(...args);
      } catch {
        // swallow listener errors, like expo-video
      }
    }
  }, []);

  const addListener = useCallback((event: string, cb: Listener) => {
    let set = listeners.current.get(event);
    if (!set) {
      set = new Set();
      listeners.current.set(event, set);
    }
    set.add(cb);
    return {
      remove: () => {
        set?.delete(cb);
      },
    };
  }, []);

  const removeAllListeners = useCallback((event: string) => {
    listeners.current.delete(event);
  }, []);

  // --- imperative controls ---
  const play = useCallback(() => {
    live.current.paused = false;
    setPaused(false);
    emit('playingChange', { isPlaying: true });
  }, [emit]);

  const pause = useCallback(() => {
    live.current.paused = true;
    setPaused(true);
    emit('playingChange', { isPlaying: false });
  }, [emit]);

  const seek = useCallback(
    (time: number) => {
      const clamped = Math.max(0, time);
      setCurrentTime(clamped);
      live.current.currentTime = clamped;
      videoRef.current?.seek(clamped);
      emit('timeUpdate', { currentTime: clamped });
    },
    [emit],
  );

  const replace = useCallback((next: ReactVideoSource | null) => {
    // Bump source to force react-native-video to reload. undefined unmounts.
    setSource(next ?? undefined);
    setCurrentTime(0);
    setDuration(0);
    setBufferedPosition(0);
    setVideoTracks([]);
    setAudioTracks([]);
    setTextTracks([]);
    setSelectedVideoIndex(null);
    setSelectedAudioIndex(null);
    setSelectedTextIndex(null);
  }, []);

  // --- native event handlers -> facade state + expo-style events ---
  const onLoad = useCallback(
    (e: any) => {
      const dur = e?.duration ?? 0;
      setDuration(dur);
      live.current.duration = dur;
      setCurrentTime(e?.currentTime ?? 0);
      const vt: RNVPlayerVideoTrack[] = (e?.videoTracks ?? []).map(
        (t: any, idx: number) => ({
          id: t.trackId ?? String(t.index ?? idx),
          bitrate: t.bitrate ?? 0,
          codecs: t.codecs,
          size: toSize(t.width, t.height),
          videoRange: 'sdr',
          index: t.index ?? idx,
          selected: !!t.selected,
        }),
      );
      const at: RNVPlayerAudioTrack[] = (e?.audioTracks ?? []).map(
        (t: any, idx: number) => ({
          id: String(t.index ?? idx),
          label: t.title ?? t.language ?? `Track ${idx + 1}`,
          name: t.title ?? '',
          language: t.language ?? '',
          bitrate: t.bitrate,
          index: t.index ?? idx,
        }),
      );
      const tt: RNVPlayerTextTrack[] = (e?.textTracks ?? []).map(
        (t: any, idx: number) => ({
          id: String(t.index ?? idx),
          label: t.title ?? t.language ?? `Subtitle ${idx + 1}`,
          language: t.language ?? '',
          index: t.index ?? idx,
        }),
      );
      setVideoTracks(vt);
      setAudioTracks(at);
      setTextTracks(tt);
      emit('statusChange', { status: 'readyToPlay' });
      emit('videoTrackChange', { videoTrack: vt[0] ?? null });
    },
    [emit],
  );

  const onProgress = useCallback(
    (e: any) => {
      const t = e?.currentTime ?? 0;
      // Keep the live mirror fresh every tick so player.currentTime getters are
      // accurate, but THROTTLE the React state writes to ~1Hz. onProgress fires
      // at progressUpdateIntervalMs (250ms = 4Hz); pushing that into state
      // re-rendered the entire ~3000-line player screen 4x/second, which starved
      // the JS thread and made every button press feel laggy. Vega does the same
      // (refs are live, setState only when the displayed value changes).
      live.current.currentTime = t;
      const now = Date.now();
      if (now - lastProgressStateRef.current >= 1000) {
        lastProgressStateRef.current = now;
        setCurrentTime(t);
        const seekable = e?.seekableDuration ?? 0;
        const playable = e?.playableDuration ?? 0;
        // Progressive streams (e.g. an MKV served over R2) often report duration
        // as 0 in onLoad because the container header isn't read yet, but the
        // real total becomes known as playback progresses via seekableDuration.
        // Vega does the same (liveTimeline.playbackTimeline uses seekableDuration).
        // Keep the largest known duration so the seek bar can show total time.
        const known = Number.isFinite(seekable) && seekable > 0
          ? seekable
          : Number.isFinite(playable) && playable > 0
            ? playable
            : 0;
        if (known > live.current.duration) {
          live.current.duration = known;
          setDuration(known);
        }
        const bp = playable > 0 ? playable : seekable;
        setBufferedPosition(bp);
        live.current.bufferedPosition = bp;
      } else {
        // Still keep the duration/buffered mirrors current without re-rendering.
        const seekable = e?.seekableDuration ?? 0;
        const playable = e?.playableDuration ?? 0;
        const known = Number.isFinite(seekable) && seekable > 0
          ? seekable
          : Number.isFinite(playable) && playable > 0
            ? playable
            : 0;
        if (known > live.current.duration) live.current.duration = known;
        live.current.bufferedPosition = playable > 0 ? playable : seekable;
      }
      // Carry duration along so the player screen's local duration state (which
      // is only set once from onLoad's statusChange) stays in sync.
      emit('timeUpdate', { currentTime: t, duration: live.current.duration });
    },
    [emit],
  );

  const onBuffer = useCallback(
    (e: any) => {
      emit('statusChange', { status: e?.isBuffering ? 'loading' : 'readyToPlay' });
    },
    [emit],
  );

  const onPlaybackStateChanged = useCallback(
    (e: any) => {
      const isPlaying = Boolean(e?.isPlaying);
      // Keep the facade's paused mirror in sync with the native truth so
      // player.playing always reflects reality (fixes pause/play toggling).
      live.current.paused = !isPlaying;
      emit('playingChange', { isPlaying });
    },
    [emit],
  );

  const onPlaybackRateChange = useCallback(
    (e: any) => {
      emit('playbackRateChange', { playbackRate: e?.playbackRate ?? 1 });
    },
    [emit],
  );

  const onVolumeChange = useCallback(
    (e: any) => {
      emit('volumeChange', { volume: e?.volume ?? 1 });
    },
    [emit],
  );

  const onEnd = useCallback(() => {
    emit('playToEnd', undefined);
  }, [emit]);

  const onError = useCallback(
    (e: any) => {
      emit('statusChange', { status: 'error', error: e?.error ?? null });
    },
    [emit],
  );

  const onVideoTracks = useCallback((e: any) => {
    const vt: RNVPlayerVideoTrack[] = (e?.videoTracks ?? []).map(
      (t: any, idx: number) => ({
        id: t.trackId ?? String(t.index ?? idx),
        bitrate: t.bitrate ?? 0,
        codecs: t.codecs,
        size: toSize(t.width, t.height),
        videoRange: 'sdr',
        index: t.index ?? idx,
        selected: !!t.selected,
      }),
    );
    setVideoTracks(vt);
  }, []);

  const onAudioTracks = useCallback((e: any) => {
    const at: RNVPlayerAudioTrack[] = (e?.audioTracks ?? []).map(
      (t: any, idx: number) => ({
        id: String(t.index ?? idx),
        label: t.title ?? t.language ?? `Track ${idx + 1}`,
        name: t.title ?? '',
        language: t.language ?? '',
        bitrate: t.bitrate,
        index: t.index ?? idx,
      }),
    );
    setAudioTracks(at);
  }, []);

  const onTextTracks = useCallback((e: any) => {
    const tt: RNVPlayerTextTrack[] = (e?.textTracks ?? []).map(
      (t: any, idx: number) => ({
        id: String(t.index ?? idx),
        label: t.title ?? t.language ?? `Subtitle ${idx + 1}`,
        language: t.language ?? '',
        index: t.index ?? idx,
      }),
    );
    setTextTracks(tt);
  }, []);

  // --- facade object (stable identity) ---
  const player = useMemo<RNVPlayerFacade>(() => {
    const self: RNVPlayerFacade = {
      play,
      pause,
      get playing() {
        return !live.current.paused;
      },
      get currentTime() {
        return live.current.currentTime;
      },
      set currentTime(v: number) {
        seek(v);
      },
      get duration() {
        return live.current.duration;
      },
      get bufferedPosition() {
        return live.current.bufferedPosition;
      },
      get playbackRate() {
        return live.current.rate;
      },
      set playbackRate(v: number) {
        setRate(v);
        live.current.rate = v;
        emit('playbackRateChange', { playbackRate: v });
      },
      get volume() {
        return live.current.volume;
      },
      set volume(v: number) {
        setVolume(v);
        live.current.volume = v;
        emit('volumeChange', { volume: v });
      },
      get muted() {
        return live.current.muted;
      },
      set muted(v: boolean) {
        setMuted(v);
        live.current.muted = v;
      },
      loop: false,
      timeUpdateEventInterval: progressUpdateIntervalMs / 1000,
      preservesPitch: true,
      staysActiveInBackground: playInBackground,
      showNowPlayingNotification: false,
      get availableVideoTracks() {
        return live.current.videoTracks;
      },
      get videoTrack() {
        // Prefer the track the decoder is actually rendering (RNV sets `selected`
        // on the active format, even in Auto). Fall back to the user's fixed
        // maxResolution choice, then the first track.
        const selected = live.current.videoTracks.find((t) => t.selected);
        if (selected) return selected;
        const mr = live.current.maxResolution;
        if (mr) {
          const match = live.current.videoTracks.find(
            (t) => t.size.width === mr.width && t.size.height === mr.height,
          );
          if (match) return match;
        }
        return live.current.videoTracks[0] ?? null;
      },
      get availableAudioTracks() {
        return live.current.audioTracks;
      },
      get audioTrack() {
        const idx = live.current.selectedAudioIndex;
        if (idx === null) return live.current.audioTracks[0] ?? null;
        return (
          live.current.audioTracks.find((t) => t.index === idx) ??
          live.current.audioTracks[idx] ??
          null
        );
      },
      set audioTrack(v: RNVPlayerAudioTrack | null) {
        setSelectedAudioIndex(v ? v.index : null);
        live.current.selectedAudioIndex = v ? v.index : null;
      },
      get availableSubtitleTracks() {
        return live.current.textTracks;
      },
      get subtitleTrack() {
        const idx = live.current.selectedTextIndex;
        if (idx === null) return null;
        return (
          live.current.textTracks.find((t) => t.index === idx) ??
          live.current.textTracks[idx] ??
          null
        );
      },
      set subtitleTrack(v: RNVPlayerTextTrack | null) {
        setSelectedTextIndex(v ? v.index : null);
        live.current.selectedTextIndex = v ? v.index : null;
      },
      get maxResolution() {
        return live.current.maxResolution;
      },
      set maxResolution(v: RNVPlayerTrackSize | null) {
        setMaxResolution(v);
        live.current.maxResolution = v;
        if (v) {
          const match = live.current.videoTracks.find(
            (t) => t.size.width === v.width && t.size.height === v.height,
          );
          // Select by the track's real RNV index (format index within the video
          // group), not the array position. They usually coincide, but using the
          // reported index keeps selection correct if the list is ever reordered
          // or filtered. Passing -1/null clears to Auto.
          setSelectedVideoIndex(match ? match.index : null);
        } else {
          setSelectedVideoIndex(null);
        }
      },
      generateThumbnailsAsync: async () => [],
      addListener,
      removeAllListeners,
    };
    return self;
  }, [
    play,
    pause,
    seek,
    addListener,
    removeAllListeners,
    emit,
    progressUpdateIntervalMs,
    playInBackground,
  ]);

  // --- selected track props for <Video> ---
  // react-native-video reads these natively via ReadableMap.getString("value"),
  // which throws/returns null for non-strings. The value MUST be a string.
  const selectedAudioTrack = useMemo(
    () =>
      selectedAudioIndex === null
        ? undefined
        : ({ type: 'index', value: String(selectedAudioIndex) } as const),
    [selectedAudioIndex],
  );

  const selectedTextTrack = useMemo(
    () =>
      selectedTextIndex === null
        ? undefined
        : ({ type: 'index', value: String(selectedTextIndex) } as const),
    [selectedTextIndex],
  );

  const selectedVideoTrack = useMemo(
    () =>
      selectedVideoIndex === null
        ? ({ type: 'auto', value: '' } as const)
        : ({ type: 'index', value: String(selectedVideoIndex) } as const),
    [selectedVideoIndex],
  );

  const resizeMode = 'contain' as const;

  const videoProps = useMemo(
    () => ({
      source,
      paused,
      rate,
      volume,
      muted,
      resizeMode,
      repeat: player.loop,
      selectedAudioTrack,
      selectedTextTrack,
      selectedVideoTrack,
      progressUpdateInterval: progressUpdateIntervalMs,
      playInBackground,
      preventsDisplaySleepDuringVideoPlayback: true,
    }),
    [
      source,
      paused,
      rate,
      volume,
      muted,
      resizeMode,
      player,
      selectedAudioTrack,
      selectedTextTrack,
      selectedVideoTrack,
      progressUpdateIntervalMs,
      playInBackground,
    ],
  );

  const eventHandlers = useMemo(
    () => ({
      onLoad,
      onProgress,
      onBuffer,
      onPlaybackStateChanged,
      onPlaybackRateChange,
      onVolumeChange,
      onEnd,
      onError,
      onVideoTracks,
      onAudioTracks,
      onTextTracks,
    }),
    [
      onLoad,
      onProgress,
      onBuffer,
      onPlaybackStateChanged,
      onPlaybackRateChange,
      onVolumeChange,
      onEnd,
      onError,
      onVideoTracks,
      onAudioTracks,
      onTextTracks,
    ],
  );

  // cleanup listeners on unmount
  useEffect(() => {
    const map = listeners.current;
    return () => {
      map.clear();
    };
  }, []);

  return {
    player,
    videoRef,
    videoProps: videoProps as UseRNVPlayerResult['videoProps'],
    eventHandlers: eventHandlers as UseRNVPlayerResult['eventHandlers'],
    replace,
  };
}

export interface VideoDecoderStatus {
  mode: 'hardware' | 'software';
  /** True when a new decoder was actually brought up (player restarted). */
  restarting: boolean;
}

export function resolveVideoTag(videoRef: VideoRef): number | null | undefined {
  try {
    const handle = videoRef as unknown as { getAnimatableRef?: () => unknown };
    const nativeRef =
      typeof handle.getAnimatableRef === 'function'
        ? handle.getAnimatableRef()
        : null;
    return nativeRef
      ? findNodeHandle(nativeRef as object)
      : findNodeHandle(videoRef as unknown as object);
  } catch {
    return null;
  }
}

/**
 * react-native-video decoder switching via the native VideoDecoder module
 * (NativeModules.VideoDecoder.setMode / getStatus), exactly like Vega.
 *
 * Returns the actual mode + whether the player restarted, or null if the switch
 * could not happen (e.g. no video loaded yet).
 */
export async function setVideoDecoderMode(
  videoRef: VideoRef | null,
  mode: 'hardware' | 'software',
): Promise<VideoDecoderStatus | null> {
  if (!videoRef) return null;
  const tag = resolveVideoTag(videoRef);
  if (tag == null) return null;
  const mod = NativeModules.VideoDecoder;
  if (!mod?.setMode) return null;
  try {
    const status = await mod.setMode(tag, mode);
    if (!status) return null;
    return {
      mode: status.mode === 'software' ? 'software' : 'hardware',
      restarting: !!status.restarting,
    };
  } catch {
    return null;
  }
}

/** Read the decoder the view is actually using (Vega refreshDecoderStatus). */
export async function getVideoDecoderMode(
  videoRef: VideoRef | null,
): Promise<'hardware' | 'software' | null> {
  if (!videoRef) return null;
  const tag = resolveVideoTag(videoRef);
  if (tag == null) return null;
  const mod = NativeModules.VideoDecoder;
  if (!mod?.getStatus) return null;
  try {
    const status = await mod.getStatus(tag);
    if (!status) return null;
    return status.mode === 'software' ? 'software' : 'hardware';
  } catch {
    return null;
  }
}