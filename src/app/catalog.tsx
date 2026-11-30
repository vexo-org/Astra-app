import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from '../lib/navigation/navShim';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { AppScreen } from '../components/common/AppScreen';
import { AppHeader } from '../components/common/AppHeader';
import { EmptyState } from '../components/common/EmptyState';
import { useTheme } from '../context/AppContext';
import LoadingIndicator from '../components/ui/LoadingIndicator';
import { throwIfProviderAborted } from '../lib/sandbox/abort';
import { deduplicatePosts } from '../lib/providers/deduplicatePosts';
import type { Post } from '../lib/providers/types';
import { providerManager } from '../lib/services/ProviderManager';
import { radii, spacing } from '../theme';
import PostCard, { normalizeAspectRatio } from '../components/provider/PostCard';

export default function CatalogScreen() {
  const params = useLocalSearchParams<{
    title?: string;
    provider?: string;
    filter?: string;
    searchQuery?: string;
    initialLinks?: string;
  }>();
  const { colors, accent } = useTheme();
  const { width } = useWindowDimensions();

  const title = params.title?.trim() || 'Catalog';
  const providerValue = params.provider?.trim() || '';
  const filter = params.filter?.trim() || '';
  const searchQuery = params.searchQuery?.trim() || '';

  const initialPosts = useMemo<Post[]>(() => {
    if (!params.initialLinks) return [];
    try {
      const parsed = JSON.parse(params.initialLinks);
      if (Array.isArray(parsed)) {
        return deduplicatePosts(parsed as Post[]);
      }
    } catch {}
    return [];
  }, [params.initialLinks]);

  const canLoadMore = Boolean(providerValue && (searchQuery || filter));
  const [posts, setPosts] = useState<Post[]>(initialPosts);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(initialPosts.length === 0 && canLoadMore);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(canLoadMore);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const loadingRef = useRef(false);

  useEffect(() => {
    if (!providerValue || (!filter && !searchQuery)) {
      return undefined;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    void (async () => {
      loadingRef.current = true;
      setIsLoading(true);
      setError(null);

      try {
        throwIfProviderAborted(controller.signal);
        const fetched = searchQuery
          ? await providerManager.getSearchPosts({
              searchQuery,
              page: 1,
              providerValue,
              signal: controller.signal,
            })
          : await providerManager.getPosts({
              filter,
              page: 1,
              providerValue,
              signal: controller.signal,
            });
        throwIfProviderAborted(controller.signal);
        const merged = deduplicatePosts([
          ...initialPosts,
          ...fetched,
        ]);
        setPosts(merged);
        setPage(1);
        setHasMore(fetched.length > 0);
      } catch (err) {
        if (!controller.signal.aborted) {
          console.warn('CatalogScreen initial load error:', err);
          setError(err instanceof Error ? err.message : String(err));
          if (initialPosts.length > 0) {
            setPosts(initialPosts);
          }
        }
      } finally {
        if (!controller.signal.aborted) {
          loadingRef.current = false;
          setIsLoading(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [providerValue, filter, searchQuery, initialPosts]);

  const loadMore = useCallback(async () => {
    if (
      loadingRef.current ||
      !hasMore ||
      !providerValue ||
      (!filter && !searchQuery)
    ) {
      return;
    }
    loadingRef.current = true;
    setIsLoadingMore(true);
    const controller = new AbortController();
    try {
      throwIfProviderAborted(controller.signal);
      const nextPage = page + 1;
      const fetched = searchQuery
        ? await providerManager.getSearchPosts({
            searchQuery,
            page: nextPage,
            providerValue,
            signal: controller.signal,
          })
        : await providerManager.getPosts({
            filter,
            page: nextPage,
            providerValue,
            signal: controller.signal,
          });
      throwIfProviderAborted(controller.signal);
      if (fetched.length > 0) {
        setPosts((prev) => {
          const merged = deduplicatePosts([...prev, ...fetched]);
          return merged.length > prev.length ? merged : prev;
        });
        setPage(nextPage);
      }
      if (fetched.length === 0) {
        setHasMore(false);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        console.warn('CatalogScreen loadMore error:', err);
      }
    } finally {
      controller.abort();
      loadingRef.current = false;
      setIsLoadingMore(false);
    }
  }, [filter, searchQuery, hasMore, page, providerValue]);

  const gap = spacing.md;
  // Derive the grid from the dominant aspect ratio, matching Vega's ScrollList:
  // landscape (16:9) rows use fewer, wider columns; portrait rows use more.
  const dominantRatio = useMemo(() => {
    const postWithRatio = posts.find((p) => p && p.aspectRatio != null);
    return postWithRatio ? normalizeAspectRatio(postWithRatio.aspectRatio) : 2 / 3;
  }, [posts]);
  const isLandscapeCatalog = dominantRatio > 1.2;
  const targetPosterWidth = isLandscapeCatalog ? 160 : 100;
  const gridAvailableWidth = Math.min(width, 720) - 40;
  const minColumns = isLandscapeCatalog
    ? width < 360 ? 1 : 2
    : width < 350 ? 2 : 3;
  const numColumns = Math.max(
    minColumns,
    Math.floor(gridAvailableWidth / (targetPosterWidth + gap * 2)),
  );
  const cardWidth = Math.floor(gridAvailableWidth / numColumns) - gap * 2;

  return (
    <AppScreen scroll={false}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <AppHeader
          title={title}
          subtitle={providerValue ? `Source: ${providerValue}` : undefined}
          showBack
        />

        {isLoading && posts.length === 0 ? (
          <View style={styles.center}>
            <LoadingIndicator size={40} color={accent.color} />
            <Text style={[styles.loadingText, { color: colors.textMuted }]}>
              Loading catalog...
            </Text>
          </View>
        ) : posts.length === 0 ? (
          <View style={styles.center}>
            <EmptyState
              icon="albums-outline"
              title={error ? 'Unable to load catalog' : 'No items in this catalog'}
              message={error || 'Pull to check back later or choose another section.'}
            />
          </View>
        ) : (
          <FlatList
            key={`cols-${numColumns}`}
            data={posts}
            keyExtractor={(item, index) => `${item.link || item.title}_${index}`}
            numColumns={numColumns}
            columnWrapperStyle={{ gap }}
            contentContainerStyle={[styles.listContent, { gap: gap * 1.4 }]}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <View style={{ width: cardWidth }}>
                <PostCard
                  post={item}
                  providerValue={item.provider || providerValue}
                  width={cardWidth}
                  showTitle
                  aspectRatio={item.aspectRatio ?? dominantRatio}
                />
              </View>
            )}
            ListFooterComponent={
              hasMore && filter && providerValue ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Load more items"
                  onPress={loadMore}
                  disabled={isLoadingMore}
                  style={({ pressed }) => [
                    styles.loadMoreButton,
                    {
                      backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
                      borderColor: colors.border,
                    },
                  ]}>
                  {isLoadingMore ? (
                    <LoadingIndicator size={20} color={accent.color} />
                  ) : (
                    <>
                      <Ionicons name="add-circle-outline" size={18} color={accent.color} />
                      <Text style={[styles.loadMoreText, { color: accent.color }]}>
                        Load more
                      </Text>
                    </>
                  )}
                </Pressable>
              ) : !hasMore && posts.length > 12 ? (
                <View style={styles.endRow}>
                  <Ionicons name="checkmark-done" size={16} color={colors.textFaint} />
                  <Text style={[styles.endText, { color: colors.textFaint }]}>
                    You have reached the end
                  </Text>
                </View>
              ) : (
                <View />
              )
            }
          />
        )}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingBottom: 40,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '700',
  },
  listContent: {
    paddingBottom: 32,
  },
  loadMoreButton: {
    marginTop: spacing.xl,
    height: 44,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  loadMoreText: {
    fontSize: 14,
    fontWeight: '800',
  },
  endRow: {
    marginTop: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  endText: {
    fontSize: 12,
    fontWeight: '700',
  },
});