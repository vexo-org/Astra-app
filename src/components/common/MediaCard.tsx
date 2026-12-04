import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { HomeStackParamList } from '../../lib/navigation/navigationRef';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useApp, useTheme } from '../../context/AppContext';
import { TVFocusable } from '../tv';
import type { MediaItem } from '../../types';
import { radii, spacing } from '../../theme';
import { ProgressBar } from './ProgressBar';

interface MediaCardProps {
  item: MediaItem;
  width?: number;
  aspectRatio?: number;
  showProgress?: boolean;
  selected?: boolean;
  selectionMode?: boolean;
  showBadge?: boolean;
  onLongPress?: () => void;
}

export function MediaCard({ item, width = 156, aspectRatio, showProgress = true, selected, selectionMode, showBadge = true, onLongPress }: MediaCardProps) {
  const { colors, accent } = useTheme();
  const { data, isWatchlisted } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<HomeStackParamList>>();
  const progress = data.progress[item.id];
  const percent = progress && progress.durationSeconds > 0
    ? (progress.positionSeconds / progress.durationSeconds) * 100
    : 0;
  const posterHeight = aspectRatio && aspectRatio > 0
    ? Math.round(width / aspectRatio)
    : 220;

  return (
    <TVFocusable
      accessibilityRole="button"
      accessibilityLabel={`Open ${item.title}`}
      onPress={() => {
        if (item.source.type === 'url') {
          navigation.navigate('Info', {
            id: item.id,
            link: item.source.uri,
            provider: item.providerId,
            title: item.title,
            poster: item.posterUri,
          });
        } else {
          navigation.navigate('Info', { id: item.id });
        }
      }}
      onLongPress={onLongPress}
      borderRadius={radii.lg}
      focusBorderColor={accent.color}
      style={[{ width }]}>
      <View
        style={[
          styles.poster,
          {
            height: posterHeight,
            backgroundColor: colors.surfaceAlt,
            borderColor: selected ? accent.color : colors.border,
            borderWidth: selected ? 3 : 1,
          },
        ]}>
        {item.posterUri ? (
          <Image source={{ uri: item.posterUri }} style={styles.posterImage} resizeMode="cover" />
        ) : (
          <LinearGradient colors={['#25253A', '#10101A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.posterImage}>
            <Ionicons name="film-outline" size={34} color="rgba(255,255,255,0.38)" />
          </LinearGradient>
        )}
        <View style={styles.topRow}>
          {showBadge && isWatchlisted(item.id) ? (
            <View style={[styles.iconBadge, { backgroundColor: accent.color }]}>
              <Ionicons name="bookmark" size={12} color={isDarkColor(accent.color) ? '#08080F' : '#FFFFFF'} />
            </View>
          ) : null}
        </View>
        {selectionMode ? (
          <View style={[styles.selectionCircle, { borderColor: selected ? accent.color : 'rgba(255,255,255,0.72)', backgroundColor: selected ? accent.color : 'rgba(0,0,0,0.42)' }]}>
            {selected ? <Ionicons name="checkmark" size={16} color="#08080F" /> : null}
          </View>
        ) : null}
        <View style={styles.bottomRow}>
          {showProgress && percent > 0 ? (
            <View style={{ flex: 1 }}>
              <ProgressBar progress={percent} height={3} />
            </View>
          ) : null}
        </View>
      </View>
      <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
        {item.title}
      </Text>
      {item.year || item.genres?.[0] ? (
        <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
          {[item.year, item.genres?.[0]].filter(Boolean).join(' · ')}
        </Text>
      ) : null}
    </TVFocusable>
  );
}

function isDarkColor(color: string) {
  const hex = color.replace('#', '');
  const value = hex.length === 6 ? hex : '7C5CFF';
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return r * 0.299 + g * 0.587 + b * 0.114 < 160;
}

const styles = StyleSheet.create({
  poster: {
    height: 220,
    borderRadius: radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
  },
  posterImage: { width: '100%', height: '100%' },
  topRow: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  kindBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  kindText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  iconBadge: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectionCircle: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomRow: {
    position: 'absolute',
    bottom: spacing.sm,
    left: spacing.sm,
    right: spacing.sm,
  },
  durationBadge: {
    alignSelf: 'flex-end',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radii.sm,
  },
  durationText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  title: { fontSize: 14, fontWeight: '800', marginTop: spacing.sm, lineHeight: 18 },
  meta: { fontSize: 12, marginTop: 2, fontWeight: '500' },
});