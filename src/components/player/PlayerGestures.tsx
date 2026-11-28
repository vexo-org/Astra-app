import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { TVFocusable } from '../tv/TVFocusable';

export interface GestureHudState {
  type: 'volume' | 'brightness' | 'speed' | null;
  value: number;
  maxValue: number;
  displayText: string;
}

export interface SkipFeedbackState {
  side: 'left' | 'right';
  totalSeconds: number;
}

interface PlayerGesturesProps {
  enabled: boolean;
  doubleTapSeekEnabled: boolean;
  skipForwardSeconds: number;
  skipBackwardSeconds: number;
  volume: number;
  maxVolume?: number;
  brightness: number;
  playbackRate: number;
  showControls: boolean;
  onSeekRelative: (deltaSeconds: number) => void;
  onVolumeChange: (volume: number) => void;
  onBrightnessChange: (brightness: number) => void;
  onSpeedBoostChange: (rate: number | null) => void;
  onTapToggleControls: () => void;
  onDoubleTapCenter: () => void;
  onSeekFeedbackChange?: (side: 'left' | 'right', totalSeconds: number) => void;
  /** Pinch-to-zoom shared values (Vega parity). 1 = fit to screen. */
  zoomScale?: SharedValue<number>;
  zoomStartScale?: SharedValue<number>;
}

const INDICATOR_FADE_IN = 120;
const INDICATOR_FADE_OUT = 220;
const SWIPE_RANGE = 370;
const RIPPLE_FADE_DURATION = 400;

const SeekArcIcon = memo(
  function SeekArcIcon({
    size,
    color,
    isForward,
  }: {
    size: number;
    color: string;
    isForward: boolean;
  }) {
    const ringSize = size * 0.78;
    const strokeWidth = size * 0.048;
    const chevronSize = size * 0.18;

    return (
      <View
        style={[
          styles.seekArcIconContainer,
          {
            width: size,
            height: (size * 68) / 64,
            transform: isForward ? undefined : [{ scaleX: -1 }],
          },
        ]}>
        <View
          style={[
            styles.seekArcRing,
            {
              width: ringSize,
              height: ringSize,
              borderRadius: ringSize / 2,
              borderWidth: strokeWidth,
              borderColor: color,
              borderTopColor: 'transparent',
              borderRightColor: 'transparent',
              transform: [{ rotate: '25deg' }],
            },
          ]}
        />
        <View
          style={[
            styles.seekArcChevrons,
            {
              top: size * 0.09,
              right: size * 0.22,
              gap: size * 0.015,
            },
          ]}>
          <View
            style={[
              styles.seekChevronStroke,
              {
                width: chevronSize,
                height: chevronSize,
                borderTopWidth: strokeWidth,
                borderRightWidth: strokeWidth,
                borderColor: color,
                transform: [{ rotate: '35deg' }],
              },
            ]}
          />
          <View
            style={[
              styles.seekChevronStroke,
              {
                width: chevronSize,
                height: chevronSize,
                borderTopWidth: strokeWidth,
                borderRightWidth: strokeWidth,
                borderColor: color,
                transform: [{ rotate: '35deg' }],
              },
            ]}
          />
        </View>
      </View>
    );
  },
);

const SeekButton = memo(
  function SeekButton({
    visible,
    direction,
    totalSeconds,
    baseSeconds,
    onPress,
    size = 54,
  }: {
    visible: boolean;
    direction: 'backward' | 'forward';
    totalSeconds: number;
    baseSeconds: number;
    onPress: () => void;
    size?: number;
  }) {
    const isForward = direction === 'forward';
    const prevSkipRef = useRef(0);
    const [displaySkip, setDisplaySkip] = useState(0);
    const settleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const [pressSkip, setPressSkip] = useState(0);
    const pressSkipRef = useRef(0);
    const pressResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const activeSkip = totalSeconds > 0 ? totalSeconds : pressSkip;

    const opacityAnim = useRef(new Animated.Value(visible ? 1 : 0)).current;
    const rotationAnim = useRef(new Animated.Value(0)).current;
    const iconScaleAnim = useRef(new Animated.Value(1)).current;
    const labelScaleAnim = useRef(new Animated.Value(1)).current;
    const labelTravelAnim = useRef(new Animated.Value(0)).current;

    const travelDistance = size * 0.68 * (isForward ? 1 : -1);
    const RETURN_DURATION = 340;

    const returnHome = useCallback(() => {
      Animated.timing(labelTravelAnim, {
        toValue: 0,
        duration: RETURN_DURATION,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }, [labelTravelAnim]);

    const kick = useCallback(() => {
      rotationAnim.stopAnimation();
      iconScaleAnim.stopAnimation();
      labelScaleAnim.stopAnimation();
      labelTravelAnim.stopAnimation();

      Animated.sequence([
        Animated.timing(rotationAnim, {
          toValue: isForward ? 32 : -32,
          duration: 110,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.spring(rotationAnim, {
          toValue: 0,
          damping: 12,
          stiffness: 200,
          mass: 0.8,
          useNativeDriver: true,
        }),
      ]).start();

      Animated.sequence([
        Animated.timing(iconScaleAnim, {
          toValue: 0.9,
          duration: 70,
          useNativeDriver: true,
        }),
        Animated.spring(iconScaleAnim, {
          toValue: 1,
          damping: 10,
          stiffness: 260,
          mass: 0.7,
          useNativeDriver: true,
        }),
      ]).start();

      Animated.sequence([
        Animated.timing(labelScaleAnim, {
          toValue: 1.24,
          duration: 90,
          useNativeDriver: true,
        }),
        Animated.spring(labelScaleAnim, {
          toValue: 1,
          damping: 11,
          stiffness: 220,
          mass: 0.7,
          useNativeDriver: true,
        }),
      ]).start();

      Animated.timing(labelTravelAnim, {
        toValue: travelDistance,
        duration: 150,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }, [
      isForward,
      rotationAnim,
      iconScaleAnim,
      labelScaleAnim,
      labelTravelAnim,
      travelDistance,
    ]);

    useEffect(() => {
      if (settleTimeoutRef.current) {
        clearTimeout(settleTimeoutRef.current);
        settleTimeoutRef.current = null;
      }

      if (activeSkip > 0) {
        setDisplaySkip(activeSkip);
        if (activeSkip !== prevSkipRef.current) {
          kick();
        }
      } else if (prevSkipRef.current > 0) {
        returnHome();
        settleTimeoutRef.current = setTimeout(() => {
          setDisplaySkip(0);
        }, RETURN_DURATION);
      }
      prevSkipRef.current = activeSkip;
    }, [activeSkip, kick, returnHome]);

    useEffect(() => {
      if (visible) {
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 110,
          useNativeDriver: true,
        }).start();
      } else {
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 240,
          useNativeDriver: true,
        }).start();
      }
    }, [visible, opacityAnim]);

    useEffect(
      () => () => {
        if (settleTimeoutRef.current) clearTimeout(settleTimeoutRef.current);
        if (pressResetRef.current) clearTimeout(pressResetRef.current);
      },
      [],
    );

    const handlePress = useCallback(() => {
      pressSkipRef.current += baseSeconds;
      setPressSkip(pressSkipRef.current);

      if (pressResetRef.current) {
        clearTimeout(pressResetRef.current);
      }
      pressResetRef.current = setTimeout(() => {
        pressSkipRef.current = 0;
        setPressSkip(0);
        pressResetRef.current = null;
      }, 700);

      onPress();
    }, [baseSeconds, onPress]);

    const spin = rotationAnim.interpolate({
      inputRange: [-32, 32],
      outputRange: ['-32deg', '32deg'],
    });

    const isActive = displaySkip > 0;
    const color = '#FFFFFF';
    const label = isActive
      ? `${isForward ? '+' : '-'}${Math.floor(displaySkip)}`
      : `${baseSeconds}`;

    return (
      <Animated.View
        pointerEvents={visible ? 'auto' : 'none'}
        style={[styles.seekButtonContainer, { opacity: opacityAnim }]}>
        <TVFocusable
          accessibilityRole="button"
          accessibilityLabel={`${isForward ? 'Forward' : 'Rewind'} ${baseSeconds} seconds`}
          onPress={handlePress}
          borderRadius={size / 2}
          style={[styles.seekButtonTouchable, { width: size, height: size }]}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.seekIconAnimWrapper,
              {
                transform: [
                  { rotate: spin },
                  { scale: iconScaleAnim },
                ],
              },
            ]}>
            <SeekArcIcon size={size} color={color} isForward={isForward} />
          </Animated.View>

          <Animated.View
            pointerEvents="none"
            style={[
              styles.seekLabelWrapper,
              {
                transform: [
                  { translateX: labelTravelAnim },
                  { scale: labelScaleAnim },
                ],
              },
            ]}>
            <Text
              numberOfLines={1}
              style={[
                styles.seekLabelText,
                {
                  color,
                  fontSize: size * 0.29,
                },
              ]}>
              {label}
            </Text>
          </Animated.View>
        </TVFocusable>
      </Animated.View>
    );
  },
);

const ControlOverlay = memo(
  function ControlOverlay({
    visible,
    type,
    ratio,
    label,
  }: {
    visible: boolean;
    type: 'brightness' | 'volume';
    ratio: number;
    label: string;
  }) {
    const opacityAnim = useRef(new Animated.Value(0)).current;
    const [mounted, setMounted] = useState(visible);
    const unmountRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
      if (unmountRef.current) {
        clearTimeout(unmountRef.current);
        unmountRef.current = null;
      }
      if (visible) {
        setMounted(true);
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: INDICATOR_FADE_IN,
          useNativeDriver: true,
        }).start();
      } else {
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: INDICATOR_FADE_OUT,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) {
            setMounted(false);
          }
        });
      }
    }, [visible, opacityAnim]);

    useEffect(
      () => () => {
        if (unmountRef.current) clearTimeout(unmountRef.current);
      },
      [],
    );

    if (!mounted) return null;

    const clamped = Math.max(0, Math.min(1, ratio));
    const isVolume = type === 'volume';
    const iconName = isVolume
      ? clamped === 0
        ? 'volume-mute'
        : clamped < 0.3
          ? 'volume-low'
          : 'volume-high'
      : 'weather-sunny';

    return (
      <Animated.View
        pointerEvents="none"
        style={[
          styles.controlOverlay,
          isVolume ? styles.overlayLeft : styles.overlayRight,
          { opacity: opacityAnim },
        ]}>
        <Text style={styles.overlayText}>{label}</Text>
        <View style={styles.overlayTrack}>
          <View
            style={[
              styles.overlayFill,
              {
                height: `${clamped * 100}%`,
                backgroundColor:
                  isVolume && ratio > 1 ? '#FFB74D' : '#FFFFFF',
              },
            ]}
          />
        </View>
        <View style={styles.overlayIcon}>
          <MaterialCommunityIcons name={iconName} size={22} color="#FFFFFF" />
        </View>
      </Animated.View>
    );
  },
);

const Ripple = memo(
  function Ripple({
    visible,
    isLeft,
    totalSeconds,
  }: {
    visible: boolean;
    isLeft: boolean;
    totalSeconds: number;
  }) {
    const scaleAnim = useRef(new Animated.Value(0)).current;
    const opacityAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
      if (visible) {
        scaleAnim.setValue(0.9);
        opacityAnim.setValue(0);
        Animated.parallel([
          Animated.timing(scaleAnim, {
            toValue: 1,
            duration: 180,
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.timing(opacityAnim, {
              toValue: 0.28,
              duration: 100,
              useNativeDriver: true,
            }),
            Animated.delay(120),
            Animated.timing(opacityAnim, {
              toValue: 0,
              duration: 180,
              useNativeDriver: true,
            }),
          ]),
        ]).start();
      } else {
        scaleAnim.setValue(0.9);
        opacityAnim.setValue(0);
      }
    }, [visible, totalSeconds, scaleAnim, opacityAnim]);

    if (!visible) return null;

    return (
      <View pointerEvents="none" style={styles.rippleContainer}>
        <Animated.View
          style={[
            styles.rippleCircle,
            isLeft ? styles.rippleLeft : styles.rippleRight,
            {
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.rippleContent,
            isLeft ? styles.rippleContentLeft : styles.rippleContentRight,
            {
              opacity: opacityAnim.interpolate({
                inputRange: [0, 0.28, 1],
                outputRange: [0, 0.9, 0],
              }),
              transform: [{ scale: scaleAnim }],
            },
          ]}>
          {isLeft ? (
            <MaterialCommunityIcons name="chevron-triple-left" size={22} color="#FFFFFF" />
          ) : null}
          <Text style={styles.rippleText}>
            {`${isLeft ? '-' : '+'}${Math.floor(totalSeconds)}`}
          </Text>
          {!isLeft ? (
            <MaterialCommunityIcons name="chevron-triple-right" size={22} color="#FFFFFF" />
          ) : null}
        </Animated.View>
      </View>
    );
  },
);

export const PlayerGestures = memo(
  function PlayerGestures({
    enabled,
    doubleTapSeekEnabled,
    skipForwardSeconds,
    skipBackwardSeconds,
    volume,
    maxVolume = 1,
    brightness,
    playbackRate,
    showControls,
    onSeekRelative,
    onVolumeChange,
    onBrightnessChange,
    onSpeedBoostChange,
    onTapToggleControls,
    onDoubleTapCenter,
    onSeekFeedbackChange,
    zoomScale,
    zoomStartScale,
  }: PlayerGesturesProps) {
    const widthRef = useRef(0);

    const [rippleVisible, setRippleVisible] = useState(false);
    const [isLeftRipple, setIsLeftRipple] = useState(false);
    const [totalSkipTime, setTotalSkipTime] = useState(0);
    const [skipFeedbackLeft, setSkipFeedbackLeft] = useState(0);
    const [skipFeedbackRight, setSkipFeedbackRight] = useState(0);

    const [displayVolume, setDisplayVolume] = useState(volume);
    const [displayBrightness, setDisplayBrightness] = useState(brightness);
    const [isVolumeVisible, setIsVolumeVisible] = useState(false);
    const [isBrightnessVisible, setIsBrightnessVisible] = useState(false);
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    const initialTapPositionRef = useRef({ x: 0, y: 0 });
    const initialPageOffsetRef = useRef(0);
    const isDoubleTapRef = useRef(false);
    const currentSideRef = useRef<'left' | 'right' | null>(null);
    const tapCountRef = useRef(0);
    const lastTapTimeRef = useRef(0);
    const skipTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const rippleHideRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const tapActionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const longPressTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);
    const is2xActiveRef = useRef(false);
    const isPanActiveRef = useRef(false);
    // Pinch-to-zoom state (Vega parity). Tracked via multi-touch in PanResponder.
    const isPinchingRef = useRef(false);
    const pinchStartDistanceRef = useRef(0);

    const volumeRef = useRef(volume);
    const brightnessRef = useRef(brightness);
    const playbackRateRef = useRef(playbackRate);
    const toastOpacity = useRef(new Animated.Value(0)).current;

    useEffect(() => {
      volumeRef.current = volume;
      brightnessRef.current = brightness;
      playbackRateRef.current = playbackRate;
    }, [volume, brightness, playbackRate]);

    const show2xToast = useCallback(() => {
      setToastMessage('2× speed');
      Animated.timing(toastOpacity, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }).start();
    }, [toastOpacity]);

    const hideToast = useCallback(() => {
      Animated.timing(toastOpacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          setToastMessage(null);
        }
      });
    }, [toastOpacity]);

    const start2x = useCallback(() => {
      if (!enabled || showControls || isPanActiveRef.current) return;
      if (longPressTimeoutRef.current) {
        clearTimeout(longPressTimeoutRef.current);
        longPressTimeoutRef.current = null;
      }
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      is2xActiveRef.current = true;
      onSpeedBoostChange(2);
      show2xToast();
    }, [enabled, showControls, onSpeedBoostChange, show2xToast]);

    const cancel2x = useCallback(() => {
      if (longPressTimeoutRef.current) {
        clearTimeout(longPressTimeoutRef.current);
        longPressTimeoutRef.current = null;
      }
      touchStartPosRef.current = null;
      if (is2xActiveRef.current) {
        is2xActiveRef.current = false;
        onSpeedBoostChange(null);
        hideToast();
      }
    }, [onSpeedBoostChange, hideToast]);

    const resetTapState = useCallback(() => {
      isDoubleTapRef.current = false;
      currentSideRef.current = null;
      tapCountRef.current = 0;
      lastTapTimeRef.current = 0;
      if (skipTimeoutRef.current) {
        clearTimeout(skipTimeoutRef.current);
        skipTimeoutRef.current = null;
      }
    }, []);

    const handleSkip = useCallback(() => {
      const side = currentSideRef.current;
      const count = tapCountRef.current - 1;
      const baseTime = side === 'left' ? skipBackwardSeconds : skipForwardSeconds;
      const skipTime = baseTime * count;

      if (skipTime > 0) {
        const delta = side === 'left' ? -skipTime : skipTime;
        onSeekRelative(delta);
      }

      resetTapState();
      onSeekFeedbackChange?.(side ?? 'right', 0);
      setSkipFeedbackLeft(0);
      setSkipFeedbackRight(0);

      setTotalSkipTime(skipTime > 0 ? skipTime : baseTime);
      setIsLeftRipple(side === 'left');
      setRippleVisible(true);
      if (rippleHideRef.current) {
        clearTimeout(rippleHideRef.current);
      }
      rippleHideRef.current = setTimeout(() => {
        setRippleVisible(false);
        setTotalSkipTime(0);
        rippleHideRef.current = null;
      }, RIPPLE_FADE_DURATION);
    }, [
      skipBackwardSeconds,
      skipForwardSeconds,
      onSeekRelative,
      resetTapState,
      onSeekFeedbackChange,
    ]);

    const handleTap = useCallback(
      (touchX: number, touchY: number) => {
        if (!enabled || is2xActiveRef.current) return;
        const gestureWidth = widthRef.current || 360;
        const side: 'left' | 'right' =
          touchX < gestureWidth / 2 ? 'left' : 'right';
        const isCenter = Math.abs(touchX - gestureWidth / 2) < gestureWidth * 0.18;

        if (isCenter) {
          if (tapActionTimeoutRef.current) {
            clearTimeout(tapActionTimeoutRef.current);
            tapActionTimeoutRef.current = null;
          }
          if (isDoubleTapRef.current) {
            resetTapState();
            onDoubleTapCenter();
          } else {
            // A single tap in the center only shows/hides controls (Vega
            // behaviour). Tapping must NOT toggle playback unless the user
            // actually presses the play/pause button or double-taps center.
            tapActionTimeoutRef.current = setTimeout(() => {
              onTapToggleControls();
              tapActionTimeoutRef.current = null;
            }, 240);
          }
          return;
        }

        if (!doubleTapSeekEnabled) {
          if (tapActionTimeoutRef.current) {
            clearTimeout(tapActionTimeoutRef.current);
            tapActionTimeoutRef.current = null;
          }
          tapActionTimeoutRef.current = setTimeout(() => {
            onTapToggleControls();
            tapActionTimeoutRef.current = null;
          }, 220);
          return;
        }

        const now = Date.now();
        if (now - lastTapTimeRef.current > 500) {
          resetTapState();
        }

        if (!isDoubleTapRef.current) {
          isDoubleTapRef.current = true;
          initialTapPositionRef.current = { x: touchX, y: touchY };
          currentSideRef.current = side;
          tapCountRef.current = 1;
          lastTapTimeRef.current = now;

          if (tapActionTimeoutRef.current) {
            clearTimeout(tapActionTimeoutRef.current);
          }
          tapActionTimeoutRef.current = setTimeout(() => {
            onTapToggleControls();
            resetTapState();
            tapActionTimeoutRef.current = null;
          }, 240);
        } else {
          if (tapActionTimeoutRef.current) {
            clearTimeout(tapActionTimeoutRef.current);
            tapActionTimeoutRef.current = null;
          }

          if (currentSideRef.current === side) {
            tapCountRef.current += 1;
            lastTapTimeRef.current = now;

            const count = tapCountRef.current - 1;
            const baseTime =
              side === 'left' ? skipBackwardSeconds : skipForwardSeconds;
            const newSkipTime = baseTime * count;

            void Haptics.selectionAsync().catch(() => {});
            onSeekFeedbackChange?.(side, newSkipTime);
            if (side === 'left') {
              setSkipFeedbackLeft(newSkipTime);
              setSkipFeedbackRight(0);
            } else {
              setSkipFeedbackRight(newSkipTime);
              setSkipFeedbackLeft(0);
            }

            if (skipTimeoutRef.current) {
              clearTimeout(skipTimeoutRef.current);
            }
            skipTimeoutRef.current = setTimeout(handleSkip, 350);
          } else {
            resetTapState();
            isDoubleTapRef.current = true;
            initialTapPositionRef.current = { x: touchX, y: touchY };
            currentSideRef.current = side;
            tapCountRef.current = 1;
            lastTapTimeRef.current = now;

            tapActionTimeoutRef.current = setTimeout(() => {
              onTapToggleControls();
              resetTapState();
              tapActionTimeoutRef.current = null;
            }, 240);
          }
        }
      },
      [
        enabled,
        showControls,
        doubleTapSeekEnabled,
        skipBackwardSeconds,
        skipForwardSeconds,
        onTapToggleControls,
        onDoubleTapCenter,
        onSeekFeedbackChange,
        resetTapState,
        handleSkip,
      ],
    );

    // Pinch-to-zoom (Vega parity). Uses RNGH Gesture.Pinch() so the scale is
    // computed on the UI thread. Minimum is 1 (fit); no maximum, like Vega.
    const panResponder = useMemo(
      () =>
        PanResponder.create({
          onStartShouldSetPanResponder: () => enabled,
          onMoveShouldSetPanResponder: () => enabled,
          onPanResponderTerminationRequest: () => false,
          onPanResponderGrant: (_evt, gestureState) => {
            if (!enabled || is2xActiveRef.current) return;
            isPanActiveRef.current = false;
            if (tapActionTimeoutRef.current) {
              clearTimeout(tapActionTimeoutRef.current);
              tapActionTimeoutRef.current = null;
            }
            cancel2x();
            isPinchingRef.current = false;
            pinchStartDistanceRef.current = 0;

            const startX = gestureState.x0;
            const startY = gestureState.y0;
            initialTapPositionRef.current = { x: startX, y: startY };
            initialPageOffsetRef.current = (_evt.nativeEvent.pageX || startX) - startX;
            touchStartPosRef.current = { x: startX, y: startY };
            if (!showControls) {
              longPressTimeoutRef.current = setTimeout(() => {
                start2x();
              }, 450);
            }
          },
          onPanResponderMove: (evt, gestureState) => {
            if (!enabled || is2xActiveRef.current) return;

            // Pinch-to-zoom: when a second finger lands mid-gesture, start
            // pinch mode (PanResponder grant only fires once, so detect the
            // 1→2 finger transition here). Vega parity: min scale 1, no max.
            const touches = evt.nativeEvent.touches;
            if (zoomScale && zoomStartScale && touches && touches.length >= 2) {
              if (!isPinchingRef.current) {
                isPinchingRef.current = true;
                const dx = touches[0].pageX - touches[1].pageX;
                const dy = touches[0].pageY - touches[1].pageY;
                pinchStartDistanceRef.current = Math.sqrt(dx * dx + dy * dy);
                // Capture the pre-pinch zoom as the baseline for this gesture.
                zoomStartScale.value = zoomScale.value;
                if (longPressTimeoutRef.current) {
                  clearTimeout(longPressTimeoutRef.current);
                  longPressTimeoutRef.current = null;
                }
                if (tapActionTimeoutRef.current) {
                  clearTimeout(tapActionTimeoutRef.current);
                  tapActionTimeoutRef.current = null;
                }
                resetTapState();
              }
              const dx = touches[0].pageX - touches[1].pageX;
              const dy = touches[0].pageY - touches[1].pageY;
              const distance = Math.sqrt(dx * dx + dy * dy);
              if (pinchStartDistanceRef.current > 0) {
                zoomScale.value = Math.max(
                  1,
                  zoomStartScale.value * (distance / pinchStartDistanceRef.current),
                );
              }
              return;
            }

            const { dx, dy, moveX } = gestureState;
            const locationX =
              touchStartPosRef.current != null
                ? touchStartPosRef.current.x + dx
                : moveX - initialPageOffsetRef.current;

            if (!touchStartPosRef.current) return;
            if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
              if (longPressTimeoutRef.current) {
                clearTimeout(longPressTimeoutRef.current);
                longPressTimeoutRef.current = null;
              }
            }

            if (Math.abs(dx) > 12 || Math.abs(dy) > 12) {
              if (tapActionTimeoutRef.current) {
                clearTimeout(tapActionTimeoutRef.current);
                tapActionTimeoutRef.current = null;
              }
              resetTapState();
              isPanActiveRef.current = true;
              void Haptics.selectionAsync().catch(() => {});

              const gestureWidth = widthRef.current || 360;
              const isLeftSide = locationX < gestureWidth / 2;
              const change = -dy / SWIPE_RANGE;

              if (isLeftSide) {
                const startB = brightnessRef.current;
                const nextB = Math.max(0, Math.min(1, startB + change));
                setIsBrightnessVisible(true);
                setIsVolumeVisible(false);
                setDisplayBrightness(nextB);
                onBrightnessChange(nextB);
              } else {
                const startV = volumeRef.current;
                const nextV = Math.max(0, Math.min(maxVolume, startV + change));
                setIsVolumeVisible(true);
                setIsBrightnessVisible(false);
                setDisplayVolume(nextV);
                onVolumeChange(nextV);
              }
            }
          },
          onPanResponderRelease: (_evt, gestureState) => {
            cancel2x();
            if (isPinchingRef.current) {
              // Pinch ended: persist the final zoom as the new start scale.
              isPinchingRef.current = false;
              pinchStartDistanceRef.current = 0;
              if (zoomScale && zoomStartScale) {
                zoomStartScale.value = zoomScale.value;
              }
              return;
            }
            const { dx, dy, moveX, moveY } = gestureState;
            if (isPanActiveRef.current || Math.abs(dx) > 12 || Math.abs(dy) > 12) {
              isPanActiveRef.current = false;
              setIsVolumeVisible(false);
              setIsBrightnessVisible(false);
              return;
            }
            const releaseX =
              touchStartPosRef.current != null
                ? touchStartPosRef.current.x + dx
                : moveX - initialPageOffsetRef.current;
            const releaseY =
              touchStartPosRef.current != null
                ? touchStartPosRef.current.y + dy
                : moveY - initialPageOffsetRef.current;
            handleTap(releaseX, releaseY);
          },
          onPanResponderTerminate: () => {
            cancel2x();
            isPinchingRef.current = false;
            pinchStartDistanceRef.current = 0;
            isPanActiveRef.current = false;
            setIsVolumeVisible(false);
            setIsBrightnessVisible(false);
            if (tapActionTimeoutRef.current) {
              clearTimeout(tapActionTimeoutRef.current);
              tapActionTimeoutRef.current = null;
            }
          },
        }),
      [
        enabled,
        showControls,
        maxVolume,
        cancel2x,
        start2x,
        handleTap,
        resetTapState,
        onBrightnessChange,
        onVolumeChange,
        zoomScale,
        zoomStartScale,
      ],
    );

    useEffect(
      () => () => {
        if (skipTimeoutRef.current) clearTimeout(skipTimeoutRef.current);
        if (rippleHideRef.current) clearTimeout(rippleHideRef.current);
        if (tapActionTimeoutRef.current) clearTimeout(tapActionTimeoutRef.current);
        if (longPressTimeoutRef.current) clearTimeout(longPressTimeoutRef.current);
      },
      [],
    );

    const handleLayout = (e: LayoutChangeEvent) => {
      const w = e.nativeEvent.layout.width;
      if (w > 0) {
        widthRef.current = w;
      }
    };

    const handlePressRewind = useCallback(() => {
      onSeekRelative(-skipBackwardSeconds);
    }, [onSeekRelative, skipBackwardSeconds]);

    const handlePressForward = useCallback(() => {
      onSeekRelative(skipForwardSeconds);
    }, [onSeekRelative, skipForwardSeconds]);

    return (
      <>
        <View
          style={styles.gestureContainer}
          onLayout={handleLayout}
          {...panResponder.panHandlers}
        />

        <View
          pointerEvents={showControls ? 'box-none' : 'none'}
          style={styles.seekControlsLayer}>
          <SeekButton
            visible={showControls || skipFeedbackLeft > 0}
            direction="backward"
            totalSeconds={skipFeedbackLeft}
            baseSeconds={skipBackwardSeconds}
            onPress={handlePressRewind}
            size={54}
          />
          <View style={styles.seekSpacer} pointerEvents="none" />
          <SeekButton
            visible={showControls || skipFeedbackRight > 0}
            direction="forward"
            totalSeconds={skipFeedbackRight}
            baseSeconds={skipForwardSeconds}
            onPress={handlePressForward}
            size={54}
          />
        </View>

        <View pointerEvents="none" style={styles.visualOverlay}>
          <Ripple
            visible={rippleVisible && isLeftRipple}
            isLeft={true}
            totalSeconds={totalSkipTime}
          />
          <Ripple
            visible={rippleVisible && !isLeftRipple}
            isLeft={false}
            totalSeconds={totalSkipTime}
          />
          {toastMessage ? (
            <Animated.View style={[styles.speedToastContainer, { opacity: toastOpacity }]}>
              <Text style={styles.speedToastText}>{toastMessage}</Text>
            </Animated.View>
          ) : null}
          <ControlOverlay
            visible={isVolumeVisible}
            type="volume"
            ratio={displayVolume / maxVolume}
            label={`${Math.round(displayVolume * 100)}%`}
          />
          <ControlOverlay
            visible={isBrightnessVisible}
            type="brightness"
            ratio={displayBrightness}
            label={`${Math.round(displayBrightness * 100)}%`}
          />
        </View>
      </>
    );
  },
);

const styles = StyleSheet.create({
  gestureContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
  },
  seekControlsLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 25,
  },
  seekSpacer: {
    width: '35%',
  },
  seekButtonContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.85,
  },
  seekButtonTouchable: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  seekIconAnimWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seekArcIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  seekArcRing: {
    position: 'absolute',
    top: '10%',
  },
  seekArcChevrons: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seekChevronStroke: {
    backgroundColor: 'transparent',
  },
  seekLabelWrapper: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: -54,
    right: -54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seekLabelText: {
    fontWeight: '400',
    includeFontPadding: false,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  visualOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 26,
  },
  controlOverlay: {
    position: 'absolute',
    top: '50%',
    marginTop: -102,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 18,
    width: 56,
    paddingHorizontal: 8,
    paddingVertical: 14,
    alignItems: 'center',
    zIndex: 1000,
  },
  overlayLeft: {
    left: '7%',
  },
  overlayRight: {
    right: '7%',
  },
  overlayText: {
    color: '#FFFFFF',
    marginBottom: 9,
    fontSize: 13,
    fontWeight: '600',
  },
  overlayTrack: {
    width: 6,
    height: 120,
    borderRadius: 3,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  overlayFill: {
    width: '100%',
    borderRadius: 3,
  },
  overlayIcon: {
    marginTop: 10,
  },
  rippleContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
    zIndex: 999,
  },
  rippleCircle: {
    position: 'absolute',
    top: '-20%',
    width: '90%',
    height: '140%',
    backgroundColor: '#000000',
    borderRadius: 9999,
  },
  rippleLeft: {
    left: '-48%',
  },
  rippleRight: {
    right: '-48%',
  },
  rippleContent: {
    position: 'absolute',
    top: '50%',
    marginTop: -34,
    width: 104,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  rippleContentLeft: {
    left: '25%',
    marginLeft: -40,
  },
  rippleContentRight: {
    right: '25%',
    marginRight: -40,
  },
  rippleText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  speedToastContainer: {
    position: 'absolute',
    top: 48,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
    zIndex: 1200,
  },
  speedToastText: {
    color: '#FFFFFF',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 9999,
    fontSize: 16,
    fontWeight: '500',
    overflow: 'hidden',
  },
});