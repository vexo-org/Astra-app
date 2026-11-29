import { Ionicons } from '@expo/vector-icons';
import { memo, useMemo } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useTheme } from '../../context/AppContext';
import type { Post } from '../../lib/providers/types';
import { radii, spacing } from '../../theme';
import { TVFocusable, TVFocusGuide } from '../tv';
import PostCard, { normalizeAspectRatio } from './PostCard';
import { SkeletonLoader } from '../ui/SkeletonLoader';

const SKELETON_CARD_SPAN = 136;
const MAX_SKELETON_CARDS = 20;

interface ProviderPostRowProps {
  title: string;
  filter?: string;
  posts: Post[];
  providerValue: string;
  isLoading?: boolean;
  error?: string;
  actionLabel?: string;
  onAction?: () => void;
  cardWidth?: number;
  showEmpty?: boolean;
}

export const ProviderPostRow = memo(function ProviderPostRow({
  title,
  filter,
  posts,
  providerValue,
  isLoading,
  error,
  actionLabel = 'See all',
  onAction,
  cardWidth = 124,
  showEmpty = false,
}: ProviderPostRowProps) {
  const { colors, accent } = useTheme();
  const {width: windowWidth} = useWindowDimensions();

  const displayPosts = useMemo(() => {
    if (!posts || posts.length === 0) return [];
    return posts;
  }, [posts]);

  const skeletonCount = useMemo(() => {
    return Math.min(
      MAX_SKELETON_CARDS,
      Math.ceil(windowWidth / SKELETON_CARD_SPAN) + 1,
    );
  }, [windowWidth]);

  if (!isLoading && !error && displayPosts.length === 0 && !showEmpty) {
    return null;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleWrap}>
          <Text style={[styles.title, { color: '#F2F2F2' }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
        {onAction && (displayPosts.length > 0 || showEmpty) ? (
          <TVFocusable
            accessibilityRole="button"
            accessibilityLabel={`${actionLabel} ${title}`}
            onPress={onAction}
            borderRadius={radii.pill}
            focusBorderColor={accent.color}>
            <View
              style={[
                styles.action,
                { backgroundColor: colors.surfaceContainerHigh },
              ]}>
              <Text style={[styles.actionText, { color: accent.color }]}>
                {actionLabel}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={accent.color} />
            </View>
          </TVFocusable>
        ) : null}
      </View>

      {isLoading && displayPosts.length === 0 ? (
        <View style={styles.skeletonRow}>
          {Array.from({length: skeletonCount}).map((_, index) => (
            <View
              key={index}
              style={{
                marginLeft: index === 0 ? 0 : 12,
                marginRight: 12,
              }}>
              <SkeletonLoader
                width={cardWidth}
                height={Math.round(cardWidth / (2 / 3))}
                marginVertical={0}
              />
              <SkeletonLoader
                width={cardWidth - 20}
                height={14}
                marginVertical={6}
              />
            </View>
          ))}
        </View>
      ) : error && displayPosts.length === 0 ? (
        <View style={styles.errorRow}>
          <Text style={[styles.errorText, { color: colors.error }]}>
            {error}
          </Text>
        </View>
      ) : !isLoading && !error && displayPosts.length === 0 && showEmpty ? (
        <View style={styles.emptyRow}>
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>
            No content found
          </Text>
        </View>
      ) : (
        <TVFocusGuide autoFocus={false} style={{ overflow: 'visible' }}>
          <FlatList
            data={displayPosts}
            keyExtractor={(item, index) =>
              JSON.stringify([item.provider || providerValue || '', item.link || index])
            }
            renderItem={({ item }) => {
              const ratio = normalizeAspectRatio(item.aspectRatio);
              const postWidth = ratio > 1.2 ? 220 : ratio > 0.85 ? 150 : cardWidth;
              return (
                <View style={{ width: postWidth }}>
                  <PostCard
                    post={item}
                    providerValue={providerValue}
                    width={postWidth}
                    aspectRatio={item.aspectRatio}
                  />
                </View>
              );
            }}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ overflow: 'visible' }}
            contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingTop: 12, overflow: 'visible' }}
          />
        </TVFocusGuide>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: { marginTop: 28, marginBottom: spacing.lg },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 14,
    gap: spacing.md,
  },
  titleWrap: { flex: 1 },
  title: {
    fontFamily: 'Inter_500Medium',
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '500',
    letterSpacing: 0,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 36,
    borderRadius: 18,
    paddingLeft: 14,
    paddingRight: 8,
  },
  actionText: { fontSize: 14, fontWeight: '500' },
  skeletonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: 20,
    paddingVertical: spacing.sm,
  },
  errorRow: {
    minHeight: 40,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: { fontSize: 14, fontWeight: '400', textAlign: 'center' },
  emptyRow: {
    minHeight: 40,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '400',
    textAlign: 'center',
  },
});
