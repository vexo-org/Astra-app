import { MaterialIcons } from '@expo/vector-icons';
import { memo, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radii } from '../../theme';

export const MAX_PLAYER_DELAY_MS = 10000;
const STEP_MS = 50;
const REPEAT_INTERVAL_MS = 110;
const LONG_PRESS_DELAY_MS = 350;

const clampDelay = (value: number) =>
  Math.max(-MAX_PLAYER_DELAY_MS, Math.min(MAX_PLAYER_DELAY_MS, value));

export const formatDelay = (delayMs: number): string => {
  if (delayMs === 0) return '0.00s';
  const sign = delayMs > 0 ? '+' : '';
  return `${sign}${(delayMs / 1000).toFixed(2)}s`;
};

interface PlayerDelayControlProps {
  title: string;
  laterLabel: string;
  earlierLabel: string;
  icon?: keyof typeof MaterialIcons.glyphMap;
  delayMs: number;
  accentColor: string;
  onChange: (delayMs: number) => void;
  onTVFocus?: () => void;
}

export const PlayerDelayControl = memo(
  function PlayerDelayControl({
    title,
    laterLabel,
    earlierLabel,
    icon = 'av-timer',
    delayMs,
    onChange,
    onTVFocus,
  }: PlayerDelayControlProps) {
    const valueRef = useRef(delayMs);
    valueRef.current = delayMs;
    const repeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const stopRepeat = () => {
      if (repeatRef.current) {
        clearInterval(repeatRef.current);
        repeatRef.current = null;
      }
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };

    useEffect(() => () => stopRepeat(), []);

    const step = (delta: number) => {
      const next = clampDelay(valueRef.current + delta);
      valueRef.current = next;
      onChange(next);
    };

    const startRepeating = (delta: number) => {
      stopRepeat();
      step(delta);
      timeoutRef.current = setTimeout(() => {
        repeatRef.current = setInterval(() => step(delta), REPEAT_INTERVAL_MS);
      }, LONG_PRESS_DELAY_MS);
    };

    const isDelayed = delayMs !== 0;

    return (
      <View style={styles.container}>
        <View style={styles.infoColumn}>
          <View style={styles.titleRow}>
            <MaterialIcons name={icon} size={17} color={isDelayed ? '#FFFFFF' : '#FFFFFF'} />
            <Text style={styles.title}>{title}</Text>
          </View>
          <Text numberOfLines={1} style={styles.helperText}>
            {delayMs === 0
              ? 'Synchronized with playback'
              : delayMs > 0
                ? laterLabel
                : earlierLabel}
          </Text>
        </View>
        <View style={styles.controlsRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Decrease ${title.toLowerCase()}`}
            onPressIn={() => startRepeating(-STEP_MS)}
            onPressOut={stopRepeat}
            style={styles.stepBtn}>
            <MaterialIcons name="remove" size={18} color={isDelayed ? '#FFF' : '#888'} />
          </Pressable>

          <View style={styles.valuePill}>
            <Text
              style={[
                styles.valueText,
                { color: 'rgba(255,255,255,0.75)' },
              ]}>
              {formatDelay(delayMs)}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Increase ${title.toLowerCase()}`}
            onPressIn={() => startRepeating(STEP_MS)}
            onPressOut={stopRepeat}
            style={styles.stepBtn}>
            <MaterialIcons name="add" size={18} color={isDelayed ? '#FFF' : '#888'} />
          </Pressable>
        </View>

        {isDelayed ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Reset ${title.toLowerCase()}`}
            onPress={() => {
              stopRepeat();
              onChange(0);
            }}
            style={styles.resetBtn}>
            <MaterialIcons name="restart-alt" size={14} color="#FFFFFF" />
            <Text style={[styles.resetText, { color: '#FFFFFF' }]}>Reset</Text>
          </Pressable>
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 4,
    marginVertical: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.md,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoColumn: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  helperText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    marginTop: 2,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  valuePill: {
    minWidth: 58,
    paddingHorizontal: 6,
    paddingVertical: 5,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  valueText: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  resetText: {
    fontSize: 10,
    fontWeight: '700',
  },
});