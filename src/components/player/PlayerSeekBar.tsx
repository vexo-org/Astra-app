import { Image } from 'expo-image';
import type { VideoPlayer, VideoThumbnail } from '../../lib/player/useRNVPlayer';
import * as Haptics from 'expo-haptics';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { formatTime } from '../../lib/player/subtitles';
import LoadingIndicator from '../ui/LoadingIndicator';
import type { SkipInterval } from '../../types';

interface PlayerSeekBarProps {
  currentTime: number;
  duration: number;
  bufferedPosition?: number;
  accentColor: string;
  player?: VideoPlayer;
  skips?: SkipInterval[];
  showTimeRemaining?: boolean;
  showTimestamps?: boolean;
  controlScale?: number;
  seekbarScale?: number;
  onToggleTimeRemaining?: () => void;
  onSeekStart?: () => void;
  onSeekChange?: (time: number) => void;
  onSeekComplete: (time: number) => void;
}

const PREVIEW_WIDTH = 160;
const PREVIEW_HEIGHT = 90;
const SNAP_ENTER_DISTANCE = 12;
const SNAP_EXIT_DISTANCE = 24;

export const PlayerSeekBar = memo(
  function PlayerSeekBar({
    currentTime,
    duration,
    bufferedPosition = 0,
    accentColor,
    player,
    skips,
    showTimeRemaining = false,
    showTimestamps = true,
    controlScale = 1,
    seekbarScale = 1,
    onToggleTimeRemaining,
    onSeekStart,
    onSeekChange,
    onSeekComplete,
  }: PlayerSeekBarProps) {
    const size = controlScale * seekbarScale;
    const [trackWidth, setTrackWidth] = useState(0);
    const [seeking, setSeeking] = useState(false);
    const [previewTime, setPreviewTime] = useState(0);
    const [snapPosition, setSnapPosition] = useState<number | null>(null);
    const [thumbnail, setThumbnail] = useState<VideoThumbnail | null>(null);
    const [thumbnailLoading, setThumbnailLoading] = useState(false);

    const trackWidthRef = useRef(0);
    const durationRef = useRef(duration);
    const currentTimeRef = useRef(currentTime);
    const onSeekChangeRef = useRef(onSeekChange);
    const onSeekCompleteRef = useRef(onSeekComplete);
    const onSeekStartRef = useRef(onSeekStart);
    const seekOriginRef = useRef(currentTime);
    const thumbnailCacheRef = useRef(new Map<string, VideoThumbnail>());
    const thumbnailRequestIdRef = useRef(0);

    const seekStartPositionRef = useRef(0);
    const dragStartPositionRef = useRef(0);
    const seekTrackPageOffsetRef = useRef(0);
    const latestSeekerPositionRef = useRef(0);
    const hasLeftStartPointRef = useRef(false);
    const isSnappedToStartRef = useRef(false);

    useEffect(() => {
      durationRef.current = duration;
      currentTimeRef.current = currentTime;
      onSeekChangeRef.current = onSeekChange;
      onSeekCompleteRef.current = onSeekComplete;
      onSeekStartRef.current = onSeekStart;
      if (!seeking) {
        seekOriginRef.current = currentTime;
        if (durationRef.current > 0) {
          latestSeekerPositionRef.current = currentTime;
        }
      }
    }, [duration, currentTime, onSeekChange, onSeekComplete, onSeekStart, seeking]);

    const seekThumbnailTimestampMs = useMemo(() => {
      if (duration <= 0 || !seeking) return 0;
      const bucketSeconds = duration >= 3600 ? 15 : duration >= 1200 ? 10 : 5;
      const bucketStart =
        Math.floor(Math.max(0, previewTime) / bucketSeconds) * bucketSeconds;
      const representativeTime = Math.min(
        duration,
        bucketStart + bucketSeconds / 2,
      );
      return Math.round(representativeTime * 1000);
    }, [duration, seeking, previewTime]);

    useEffect(() => {
      const requestId = ++thumbnailRequestIdRef.current;

      if (!seeking || !player || duration <= 0) {
        setThumbnail(null);
        setThumbnailLoading(false);
        return undefined;
      }

      const cacheKey = `${player.duration}:${seekThumbnailTimestampMs}`;
      const cached = thumbnailCacheRef.current.get(cacheKey);
      if (cached) {
        thumbnailCacheRef.current.delete(cacheKey);
        thumbnailCacheRef.current.set(cacheKey, cached);
        setThumbnail(cached);
        setThumbnailLoading(false);
        return undefined;
      }

      setThumbnail(null);
      setThumbnailLoading(true);

      const debounce = setTimeout(() => {
        player
          .generateThumbnailsAsync(seekThumbnailTimestampMs / 1000, {
            maxWidth: 320,
            maxHeight: 180,
          })
          .then((results) => {
            const first = results && results.length > 0 ? results[0] : null;
            if (first) {
              thumbnailCacheRef.current.set(cacheKey, first);
              if (thumbnailCacheRef.current.size > 48) {
                const oldestKey = thumbnailCacheRef.current.keys().next().value;
                if (oldestKey) {
                  thumbnailCacheRef.current.delete(oldestKey);
                }
              }
              if (thumbnailRequestIdRef.current === requestId) {
                setThumbnail(first);
                setThumbnailLoading(false);
              }
            } else if (thumbnailRequestIdRef.current === requestId) {
              setThumbnail(null);
              setThumbnailLoading(false);
            }
          })
          .catch(() => {
            if (thumbnailRequestIdRef.current === requestId) {
              setThumbnail(null);
              setThumbnailLoading(false);
            }
          });
      }, 160);

      return () => clearTimeout(debounce);
    }, [seeking, player, duration, seekThumbnailTimestampMs]);

    useEffect(() => {
      if (!player) {
        thumbnailCacheRef.current.clear();
      }
    }, [player]);

    const respondersRef = useRef<{
      seekPanResponder: ReturnType<typeof PanResponder.create>;
    } | null>(null);

    if (!respondersRef.current) {
      const seekPanResponder = PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_evt, gestureState) =>
          durationRef.current > 0 && Math.abs(gestureState.dx) > 10,
        onPanResponderGrant: (_evt, gestureState) => {
          if (durationRef.current <= 0 || trackWidthRef.current <= 0) return;
          setSeeking(true);
          onSeekStartRef.current?.();

          const localPointer = Number.isFinite(gestureState.x0)
            ? gestureState.x0
            : (_evt.nativeEvent.locationX ?? 0);
          const pagePointer = _evt.nativeEvent.pageX ?? localPointer;
          seekTrackPageOffsetRef.current = pagePointer - localPointer;

          const width = trackWidthRef.current;
          const position = Math.max(0, Math.min(width, localPointer));
          const playbackPosition = Math.max(
            0,
            Math.min(width, latestSeekerPositionRef.current),
          );

          seekStartPositionRef.current = playbackPosition;
          dragStartPositionRef.current = position;
          hasLeftStartPointRef.current = false;
          isSnappedToStartRef.current = false;

          setSnapPosition(playbackPosition);
          latestSeekerPositionRef.current = position;
          setPreviewTime((position / width) * durationRef.current);
          onSeekChangeRef.current?.((position / width) * durationRef.current);
        },
        onPanResponderMove: (_evt, gestureState) => {
          if (durationRef.current <= 0 || trackWidthRef.current <= 0) return;
          const width = trackWidthRef.current;
          const pointerPosition =
            gestureState.moveX - seekTrackPageOffsetRef.current;
          const fallbackDiff = gestureState.dx;
          const fallbackPosition =
            dragStartPositionRef.current + fallbackDiff;
          const rawPosition = Number.isFinite(pointerPosition)
            ? pointerPosition
            : fallbackPosition;

          const distanceFromStart = Math.abs(
            rawPosition - seekStartPositionRef.current,
          );

          if (
            !hasLeftStartPointRef.current &&
            distanceFromStart >= SNAP_EXIT_DISTANCE
          ) {
            hasLeftStartPointRef.current = true;
          }

          let position = rawPosition;
          if (hasLeftStartPointRef.current) {
            if (isSnappedToStartRef.current) {
              if (distanceFromStart <= SNAP_EXIT_DISTANCE) {
                position = seekStartPositionRef.current;
              } else {
                isSnappedToStartRef.current = false;
              }
            } else if (distanceFromStart <= SNAP_ENTER_DISTANCE) {
              isSnappedToStartRef.current = true;
              position = seekStartPositionRef.current;
              void Haptics.selectionAsync().catch(() => {});
            }
          }

          const clamped = Math.max(0, Math.min(width, position));
          latestSeekerPositionRef.current = clamped;
          setPreviewTime((clamped / width) * durationRef.current);
          onSeekChangeRef.current?.((clamped / width) * durationRef.current);
        },
        onPanResponderRelease: (_evt, gestureState) => {
          const width = trackWidthRef.current;
          const dur = durationRef.current;
          let constrainedPosition = Math.max(
            0,
            Math.min(width, latestSeekerPositionRef.current),
          );
          if (gestureState.dx !== 0 || gestureState.dy !== 0) {
            const pointerPosition =
              gestureState.moveX - seekTrackPageOffsetRef.current;
            if (Number.isFinite(pointerPosition)) {
              constrainedPosition = Math.max(
                0,
                Math.min(width, pointerPosition),
              );
            }
          }
          const percent = width > 0 ? constrainedPosition / width : 0;
          const time = dur * percent;

          setSeeking(false);
          setSnapPosition(null);
          onSeekCompleteRef.current?.(time);
        },
        onPanResponderTerminate: () => {
          const width = trackWidthRef.current;
          const dur = durationRef.current;
          const constrainedPosition = Math.max(
            0,
            Math.min(width, latestSeekerPositionRef.current),
          );
          const percent = width > 0 ? constrainedPosition / width : 0;
          const time = dur * percent;

          setSeeking(false);
          setSnapPosition(null);
          onSeekCompleteRef.current?.(time);
        },
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
      });

      respondersRef.current = { seekPanResponder };
    }

    const handleLayout = (e: LayoutChangeEvent) => {
      const w = e.nativeEvent.layout.width;
      if (w > 0 && Math.abs(w - trackWidth) > 1) {
        trackWidthRef.current = w;
        setTrackWidth(w);
      }
    };

    const displayTime = seeking ? previewTime : currentTime;
    const canSeek = duration > 0 && trackWidth > 0;
    const playedRatio =
      duration > 0 ? Math.min(1, Math.max(0, displayTime / duration)) : 0;
    const bufferedRatio =
      duration > 0 && bufferedPosition > 0
        ? Math.min(1, Math.max(0, bufferedPosition / duration))
        : playedRatio;

    const seekerFillWidth =
      duration > 0 && trackWidth > 0
        ? Math.max(0, Math.min(trackWidth, playedRatio * trackWidth))
        : 0;
    const cachedPositionWidth =
      duration > 0 && trackWidth > 0
        ? Math.max(
            0,
            Math.min(
              trackWidth,
              Math.max(bufferedRatio, playedRatio) * trackWidth,
            ),
          )
        : 0;

    const previewLeft = useMemo(
      () =>
        Math.max(
          0,
          Math.min(
            Math.max(0, trackWidth - PREVIEW_WIDTH),
            seekerFillWidth - PREVIEW_WIDTH / 2,
          ),
        ),
      [seekerFillWidth, trackWidth],
    );

    const diffSecs = Math.round(previewTime - seekOriginRef.current);
    const diffLabel =
      seeking && Math.abs(diffSecs) >= 1
        ? ` (${diffSecs > 0 ? '+' : '-'}${formatTime(Math.abs(diffSecs))})`
        : '';

    const dynamicStyles: Record<string, any> = {
      container: {
        width: '100%',
        marginBottom: 4,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 35,
        elevation: 35,
      },
      timestampText: {
        color: 'hsl(0, 0%, 70%)',
        fontSize: 12 * controlScale,
        lineHeight: 16 * controlScale,
        includeFontPadding: false,
        fontWeight: '300' as const,
        letterSpacing: 0.2,
      },
      trackWrapper: {
        width: '100%',
        height: 20 * size,
        alignSelf: 'center',
        flexShrink: 1,
        minWidth: 0,
      },
      trackWrapperWithTimestamps: {
        width: '80%',
        marginLeft: 16 * controlScale,
        marginRight: 16 * controlScale,
      },
      track: {
        backgroundColor: '#333333',
        height: 2 * size,
        position: 'relative',
        top: 9 * size,
        width: '100%',
        borderRadius: size,
      },
      cachedBar: {
        height: 2 * size,
        position: 'absolute',
        top: 0,
        left: 0,
        borderRadius: size,
        backgroundColor: '#DEDEDE',
      },
      fill: {
        height: 2 * size,
        width: '100%',
        borderRadius: size,
      },
      skipMark: {
        position: 'absolute',
        top: 0,
        width: 3 * size,
        height: 2 * size,
        backgroundColor: '#000000',
        zIndex: 3,
      },
      snapMarker: {
        position: 'absolute',
        top: 4 * size,
        width: 2 * size,
        height: 12 * size,
        borderRadius: size,
        backgroundColor: 'rgba(255,255,255,0.72)',
        zIndex: 4,
      },
      handle: {
        position: 'absolute',
        marginLeft: -12 * size,
        top: 0,
        height: 24 * size,
        width: 24 * size,
      },
      circle: {
        borderRadius: 4 * size,
        position: 'relative',
        top: 6 * size,
        left: 8 * size,
        height: 8 * size,
        width: 8 * size,
      },
    };

    return (
      <View style={[dynamicStyles.container, showTimestamps && styles.containerWithTimestamps]}>
        {showTimestamps ? (
          <Pressable
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={
              showTimeRemaining ? 'Show total duration' : 'Show remaining time'
            }
            onPress={onToggleTimeRemaining}>
            <Text style={dynamicStyles.timestampText}>
              {formatTime(displayTime)}
            </Text>
          </Pressable>
        ) : null}

        <View
          style={[
            dynamicStyles.trackWrapper,
            showTimestamps && dynamicStyles.trackWrapperWithTimestamps,
            { opacity: canSeek ? 1 : 0.35 },
          ]}
          onLayout={handleLayout}
          collapsable={false}
          {...(canSeek ? respondersRef.current!.seekPanResponder.panHandlers : {})}>
          {seeking && trackWidth > 0 ? (
            <View
              pointerEvents="none"
              style={[
                styles.preview,
                { left: previewLeft, bottom: 30 * size },
              ]}>
              {thumbnail ? (
                <Image
                  key={`${seekThumbnailTimestampMs}`}
                  source={thumbnail}
                  style={styles.previewImage}
                  contentFit="cover"
                />
              ) : (
                <View style={styles.previewPlaceholder} />
              )}
              {thumbnailLoading ? (
                <View style={styles.previewLoading}>
                  <LoadingIndicator size={20} color="#FFFFFF" />
                </View>
              ) : null}
              <View style={styles.previewTimestampContainer}>
                <Text style={styles.previewTimestamp}>
                  {`${formatTime(previewTime)}${diffLabel}`}
                </Text>
              </View>
            </View>
          ) : null}

          <View style={dynamicStyles.track}>
            <View
              style={[
                dynamicStyles.cachedBar,
                { width: cachedPositionWidth },
              ]}
              pointerEvents="none"
            />
            <View
              style={[
                dynamicStyles.fill,
                {
                  width: seekerFillWidth,
                  backgroundColor: '#FFFFFF',
                },
              ]}
              pointerEvents="none"
            />

            {duration > 0 && trackWidth > 0 && skips && skips.length > 0
              ? skips.map((skip, idx) => {
                  const gaps = [];
                  if (skip.from > 0 && skip.from < duration) {
                    const leftPos = (skip.from / duration) * trackWidth;
                    gaps.push(
                      <View
                        key={`skip-from-${idx}-${skip.from}`}
                        pointerEvents="none"
                        style={[
                          dynamicStyles.skipMark,
                          { left: Math.max(0, leftPos - 1.5) },
                        ]}
                      />,
                    );
                  }
                  if (skip.to > 0 && skip.to < duration) {
                    const leftPos = (skip.to / duration) * trackWidth;
                    gaps.push(
                      <View
                        key={`skip-to-${idx}-${skip.to}`}
                        pointerEvents="none"
                        style={[
                          dynamicStyles.skipMark,
                          { left: Math.max(0, leftPos - 1.5) },
                        ]}
                      />,
                    );
                  }
                  return gaps;
                })
              : null}
          </View>

          {seeking && snapPosition !== null ? (
            <View
              pointerEvents="none"
              style={[
                dynamicStyles.snapMarker,
                { left: snapPosition - 1 },
              ]}
            />
          ) : null}

          <View
            pointerEvents="none"
            style={[
              dynamicStyles.handle,
              { left: seekerFillWidth },
            ]}>
            <View
              style={[
                dynamicStyles.circle,
                {
                  backgroundColor: '#FFFFFF',
                  transform: [{ scale: seeking ? 1.25 : 1 }],
                },
              ]}
            />
          </View>
        </View>

        {showTimestamps ? (
          <Pressable
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={
              showTimeRemaining ? 'Show total duration' : 'Show remaining time'
            }
            onPress={onToggleTimeRemaining}>
            <Text style={dynamicStyles.timestampText}>
              {showTimeRemaining
                ? `-${formatTime(Math.max(0, duration - displayTime))}`
                : formatTime(duration)}
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  containerWithTimestamps: {
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  preview: {
    position: 'absolute',
    bottom: 30,
    width: PREVIEW_WIDTH,
    height: PREVIEW_HEIGHT,
    overflow: 'hidden',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(12,12,12,0.96)',
    zIndex: 20,
    elevation: 20,
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  previewPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(28,28,28,0.96)',
  },
  previewLoading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  previewTimestampContainer: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  previewTimestamp: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
});
