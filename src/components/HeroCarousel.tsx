import { Ionicons } from '@expo/vector-icons';
import { useRouter } from '../lib/navigation/navShim';
import { FlatList, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useApp, useTheme } from '../context/AppContext';
import type { MediaItem } from '../types';
import { radii, spacing } from '../theme';
import { AppButton } from './common/AppButton';
import { TVFocusable } from './tv';
import { formatDuration } from '../utils';

interface HeroCarouselProps {
  items: MediaItem[];
}

export function HeroCarousel({ items }: HeroCarouselProps) {
  const { colors, accent } = useTheme();
  const { data } = useApp();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width - 40, 720);
  const cardHeight = Math.min(Math.round(cardWidth * 0.62), 380);

  if (items.length === 0) return null;

  const renderItem = ({ item }: { item: MediaItem }) => {
    const image = item.backdropUri ?? item.posterUri;
    const progress = data.progress[item.id];
    const watchPercent =
      progress && progress.durationSeconds > 0
        ? Math.min(100, (progress.positionSeconds / progress.durationSeconds) * 100)
        : 0;

    const openDetails = () => router.push({ pathname: '/details', params: { id: item.id } });
    const playNow = () => router.push({ pathname: '/player', params: { id: item.id } });

    return (
      <View style={{ width: cardWidth, height: cardHeight }}>
        <View style={[styles.card, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
          <TVFocusable
            accessibilityRole="button"
            accessibilityLabel={`Open ${item.title}`}
            onPress={openDetails}
            borderRadius={radii.xl}
            focusBorderColor={accent.color}
            style={StyleSheet.absoluteFill}>
            <View style={StyleSheet.absoluteFill} pointerEvents="none" />
          </TVFocusable>

          {image ? (
            <Image source={{ uri: image }} style={styles.image} resizeMode="cover" pointerEvents="none" />
          ) : (
            <LinearGradient colors={[accent.color + '88', '#10101A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.image} pointerEvents="none">
              <Ionicons name="film-outline" size={56} color="rgba(255,255,255,0.35)" />
            </LinearGradient>
          )}
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.35)', 'rgba(0,0,0,0.94)']}
            locations={[0, 0.5, 1]}
            style={styles.overlay}
            pointerEvents="none"
          />
          <View pointerEvents="none" style={styles.topRow}>
            {item.kind ? (
              <View style={[styles.badge, { backgroundColor: 'rgba(0,0,0,0.55)' }]}>
                <Text style={styles.badgeText}>{item.kind === 'series' ? 'SERIES' : item.kind === 'movie' ? 'FILM' : 'VIDEO'}</Text>
              </View>
            ) : null}
            {item.rating ? (
              <View style={[styles.badge, { backgroundColor: accent.color }]}>
                <Ionicons name="star" size={12} color="#08080F" />
                <Text style={[styles.badgeText, { color: '#08080F', marginLeft: 3 }]}>{item.rating.toFixed(1)}</Text>
              </View>
            ) : null}
          </View>
          <View style={styles.content}>
            <Pressable onPress={openDetails}>
              <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
              <View style={styles.metaRow}>
                {item.year ? <Text style={styles.meta}>{item.year}</Text> : null}
                {item.durationSeconds ? (
                  <>
                    <Text style={styles.dot}>·</Text>
                    <Text style={styles.meta}>{formatDuration(item.durationSeconds)}</Text>
                  </>
                ) : null}
                {item.genres?.length ? (
                  <>
                    <Text style={styles.dot}>·</Text>
                    <Text style={styles.meta} numberOfLines={1}>{item.genres.slice(0, 2).join(' / ')}</Text>
                  </>
                ) : null}
              </View>
              {item.description ? (
                <Text style={styles.description} numberOfLines={2}>{item.description}</Text>
              ) : null}
            </Pressable>
            <View style={styles.actions}>
              <AppButton
                label={watchPercent > 0 && watchPercent < 95 ? 'Resume' : 'Play'}
                icon="play"
                compact
                onPress={playNow}
                style={styles.playButton}
              />
              <AppButton
                label="Details"
                icon="information-circle-outline"
                variant="secondary"
                compact
                onPress={openDetails}
                style={styles.detailsButton}
              />
            </View>
          </View>
          {watchPercent > 0 ? (
            <View pointerEvents="none" style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${watchPercent}%`, backgroundColor: accent.color }]} />
            </View>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={cardWidth + spacing.md}
      decelerationRate="fast"
      contentContainerStyle={{ gap: spacing.md, paddingRight: spacing.md }}
      style={{ marginHorizontal: -20 }}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.xl,
    overflow: 'hidden',
    borderWidth: 1,
  },
  image: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
  },
  topRow: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  content: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.lg,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.6,
    lineHeight: 32,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  meta: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 12,
    fontWeight: '700',
  },
  dot: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
  },
  description: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  playButton: {
    minWidth: 120,
  },
  detailsButton: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderColor: 'rgba(255,255,255,0.18)',
  },
  progressTrack: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  progressFill: {
    height: 4,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
  },
});