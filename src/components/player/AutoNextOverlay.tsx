import { memo, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { radii } from '../../theme';
import { TVFocusable } from '../tv/TVFocusable';

interface AutoNextOverlayProps {
  seconds?: number;
  accentColor: string;
  nextTitle?: string;
  onPlayNow: () => void;
  onCancel: () => void;
}

export const AutoNextOverlay = memo(
  function AutoNextOverlay({
    seconds = 10,
    accentColor,
    nextTitle,
    onPlayNow,
    onCancel,
  }: AutoNextOverlayProps) {
    const [remaining, setRemaining] = useState(seconds);
    const onPlayNowRef = useRef(onPlayNow);
    onPlayNowRef.current = onPlayNow;
    const onCancelRef = useRef(onCancel);
    onCancelRef.current = onCancel;

    useEffect(() => {
      const interval = setInterval(() => {
        setRemaining((prev) => Math.max(0, prev - 1));
      }, 1000);
      return () => clearInterval(interval);
    }, []);

    useEffect(() => {
      if (remaining === 0) {
        onPlayNowRef.current();
      }
    }, [remaining]);

    useEffect(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onCancelRef.current();
        return true;
      });
      return () => sub.remove();
    }, []);

    const progressRatio = seconds > 0 ? remaining / seconds : 0;

    return (
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <Text numberOfLines={1} style={styles.title}>
            {`Up Next in ${remaining}s`}
          </Text>
          <View style={[styles.countdownBadge, { borderColor: `${accentColor}66` }]}>
            <Text style={[styles.countdownText, { color: accentColor }]}>
              {remaining}s
            </Text>
          </View>
        </View>
        {nextTitle ? (
          <Text numberOfLines={1} style={styles.nextTitle}>
            {nextTitle}
          </Text>
        ) : null}
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${progressRatio * 100}%`, backgroundColor: accentColor },
            ]}
          />
        </View>
        <View style={styles.actionsRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel autoplay"
            onPress={onCancel}
            style={styles.cancelBtn}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
          <TVFocusable
            accessibilityRole="button"
            accessibilityLabel="Play next episode now"
            onPress={onPlayNow}
            borderRadius={radii.pill}
            hasTVPreferredFocus
            style={[styles.playNowBtn, { backgroundColor: accentColor }]}>
            <Text style={styles.playNowText}>Play Now</Text>
          </TVFocusable>
        </View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    width: 280,
    backgroundColor: 'rgba(20,20,20,0.92)',
    borderColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: 'rgba(255,255,255,0.95)',
    fontWeight: '700',
    fontSize: 14,
    flex: 1,
  },
  countdownBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
    borderWidth: 1,
    marginLeft: 8,
  },
  countdownText: {
    fontSize: 12,
    fontWeight: '800',
  },
  nextTitle: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 12,
  },
  progressTrack: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: 4,
    borderRadius: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  cancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  cancelText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    fontWeight: '600',
  },
  playNowBtn: {
    paddingHorizontal: 16,
    paddingVertical: 7,
  },
  playNowText: {
    color: '#0B0B12',
    fontSize: 13,
    fontWeight: '800',
  },
});