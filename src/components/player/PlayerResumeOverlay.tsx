import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatTime } from '../../lib/player/subtitles';
import { radii } from '../../theme';
import { TVFocusable } from '../tv/TVFocusable';

interface PlayerResumeOverlayProps {
  visible: boolean;
  savedPosition: number;
  duration: number;
  accentColor: string;
  onResume: () => void;
  onStartOver: () => void;
}

export const PlayerResumeOverlay = memo(
  function PlayerResumeOverlay({
    visible,
    savedPosition,
    duration,
    accentColor,
    onResume,
    onStartOver,
  }: PlayerResumeOverlayProps) {
    if (!visible || savedPosition <= 5 || duration <= 0) return null;
    if (savedPosition >= duration - 10) return null;

    const progressRatio = Math.min(1, Math.max(0, savedPosition / duration));

    return (
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <Ionicons name="play-circle" size={24} color={accentColor} />
          <Text style={styles.title}>Resume playback?</Text>
        </View>
        <Text style={styles.positionText}>
          {`Continue from ${formatTime(savedPosition)} (of ${formatTime(duration)})`}
        </Text>
        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              { width: `${progressRatio * 100}%`, backgroundColor: accentColor },
            ]}
          />
        </View>
        <View style={styles.actionsRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Start from beginning"
            onPress={onStartOver}
            style={styles.startOverBtn}>
            <Text style={styles.startOverText}>Start Over</Text>
          </Pressable>
          <TVFocusable
            accessibilityRole="button"
            accessibilityLabel="Resume playback"
            onPress={onResume}
            borderRadius={radii.pill}
            hasTVPreferredFocus
            style={[styles.resumeBtn, { backgroundColor: accentColor }]}>
            <Text style={styles.resumeText}>Resume</Text>
          </TVFocusable>
        </View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    width: 300,
    maxWidth: '88%',
    backgroundColor: 'rgba(20,20,20,0.94)',
    borderColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  positionText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12,
    fontWeight: '500',
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
    overflow: 'hidden',
  },
  fill: {
    height: 4,
    borderRadius: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 2,
  },
  startOverBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  startOverText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 13,
    fontWeight: '600',
  },
  resumeBtn: {
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  resumeText: {
    color: '#0B0B12',
    fontSize: 13,
    fontWeight: '800',
  },
});