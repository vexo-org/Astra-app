import { Ionicons } from '@expo/vector-icons';
import LoadingIndicator from '../components/ui/LoadingIndicator';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { SearchStackParamList } from '../lib/navigation/navigationRef';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '../context/AppContext';
import { scheduleWhenIdle } from '../lib/performance/idleWork';
import { useProviderLibrary } from '../context/ProviderLibraryContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ProviderExtension } from '../lib/storage/extensionStorage';
import type { Post } from '../lib/providers/types';
import { providerManager } from '../lib/services/ProviderManager';
import { ProviderPostRow } from '../components/provider/ProviderPostRow';
import { EmptyState } from '../components/common/EmptyState';
import { spacing } from '../theme';

const SEARCH_TIMEOUT_MS = 25_000;
const CONCURRENCY = 2;
const borderColor = '#333333';

interface SearchPageData {
  title: string;
  Posts: Post[];
  filter: string;
  providerValue: string;
  value: string;
  name: string;
}

export default function SearchResultsScreen() {
  const { colors, accent } = useTheme();
  const { installedProviders, activeProvider } = useProviderLibrary();
  const navigation = useNavigation<NativeStackNavigationProp<SearchStackParamList>>();
  const insets = useSafeAreaInsets();

  const params = (useRoute().params ?? {}) as { filter?: string };
  const filter = params.filter ?? '';

  const searchableProviders = installedProviders;

  const orderedProviders = useMemo(() => {
    const active = activeProvider?.value;
    return [
      ...searchableProviders.filter((p) => p.value === active),
      ...searchableProviders.filter((p) => p.value !== active),
    ];
  }, [searchableProviders, activeProvider]);

  const [searchData, setSearchData] = useState<SearchPageData[]>([]);
  const [emptyResults, setEmptyResults] = useState<SearchPageData[]>([]);
  const [showEmptyResults, setShowEmptyResults] = useState(false);
  const [loading, setLoading] = useState<{
    name: string;
    value: string;
    isLoading: boolean;
    error?: string;
  }[]>(() =>
    orderedProviders.map((item) => ({
      name: item.display_name,
      value: item.value,
      isLoading: true,
      error: undefined as string | undefined,
    })),
  );
  const abortController = useRef<AbortController | null>(null);

  const searchDataRef = useRef<SearchPageData[]>([]);
  const emptyResultsRef = useRef<SearchPageData[]>([]);

  const updateSearchData = useCallback((newData: SearchPageData) => {
    searchDataRef.current = [...searchDataRef.current, newData];
    setSearchData(searchDataRef.current);
  }, []);

  const updateEmptyResults = useCallback((newData: SearchPageData) => {
    emptyResultsRef.current = [...emptyResultsRef.current, newData];
    setEmptyResults(emptyResultsRef.current);
  }, []);

  const updateLoading = useCallback(
    (value: string, updates: Partial<{ isLoading: boolean; error: string }>) => {
      setLoading((prev) =>
        prev.map((i) => (i.value === value ? { ...i, ...updates } : i)),
      );
    },
    [],
  );

  const isAllLoaded = useMemo(() => loading.every((i) => !i.isLoading), [loading]);
  const failed = useMemo(() => loading.filter((i) => i.error), [loading]);

  const runSearch = useCallback(
    async (provider: ProviderExtension, signal: AbortSignal) => {
      const posts = await providerManager.getSearchPosts({
        searchQuery: filter,
        page: 1,
        providerValue: provider.value,
        signal,
      });
      return posts;
    },
    [filter],
  );

  const searchProviders = useCallback(
    async (providers: ProviderExtension[], signal: AbortSignal) => {
      const jobs = providers.map((provider) => ({
        provider,
        controller: new AbortController(),
      }));
      const queue = [...jobs];

      const run = async ({
        provider,
        controller,
      }: {
        provider: ProviderExtension;
        controller: AbortController;
      }) => {
        let timedOut = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let remainingMs = SEARCH_TIMEOUT_MS;
        let runningSince: number | undefined;

        const expire = () => {
          timedOut = true;
          controller.abort();
        };

        const resumeDeadline = () => {
          if (runningSince !== undefined || controller.signal.aborted) return;
          runningSince = Date.now();
          timer = setTimeout(expire, remainingMs);
        };

        resumeDeadline();

        const stop = () => controller.abort();
        signal.addEventListener('abort', stop);

        const aborted = new Promise<never>((_, reject) => {
          const onAbort = () => reject(new Error('Aborted'));
          controller.signal.addEventListener('abort', onAbort, { once: true });
        });

        if (signal.aborted) stop();

        try {
          const outcome = await Promise.race([
            (async () => {
              if (controller.signal.aborted) throw new Error('Aborted');
              return runSearch(provider, controller.signal);
            })(),
            aborted,
          ]).then(
            (posts) => ({ posts }),
            (error: any) => ({
              error: timedOut ? 'Timed out' : error?.message || 'Failed to search',
            }),
          );

          if (!signal.aborted) {
            if ('error' in outcome) {
              updateLoading(provider.value, { isLoading: false, error: outcome.error });
            } else {
              const newData: SearchPageData = {
                title: provider.display_name,
                Posts: outcome.posts,
                filter,
                providerValue: provider.value,
                value: provider.value,
                name: provider.display_name,
              };
              if (newData.Posts.length > 0) {
                updateSearchData(newData);
              } else {
                updateEmptyResults(newData);
              }
              updateLoading(provider.value, { isLoading: false });
            }
          }
        } finally {
          if (timer) clearTimeout(timer);
          signal.removeEventListener('abort', stop);
        }
      };

      const next = async (): Promise<void> => {
        const job = queue.shift();
        if (!job || signal.aborted) return;
        await run(job);
        return next();
      };

      await Promise.all(Array.from({ length: CONCURRENCY }, next));
    },
    [filter, runSearch, updateSearchData, updateEmptyResults, updateLoading],
  );

  const retryFailed = useCallback(() => {
    const signal = abortController.current?.signal;
    if (!signal) return;
    const values = new Set(failed.map((i) => i.value));
    failed.forEach((i) =>
      updateLoading(i.value, { isLoading: true, error: undefined }),
    );
    void searchProviders(
      installedProviders.filter((p) => values.has(p.value)),
      signal,
    );
  }, [failed, installedProviders, searchProviders, updateLoading]);

  useEffect(() => {
    if (abortController.current) {
      abortController.current.abort();
    }

    abortController.current = new AbortController();
    const signal = abortController.current.signal;

    // Defer state resets off the critical path so navigation/scroll stays smooth.
    const resetTimer = scheduleWhenIdle(() => {
      searchDataRef.current = [];
      emptyResultsRef.current = [];
      setSearchData([]);
      setEmptyResults([]);
      setShowEmptyResults(false);
      setLoading(
        orderedProviders.map((item) => ({
          name: item.display_name,
          value: item.value,
          isLoading: true,
          error: undefined as string | undefined,
        })),
      );
    });

    void searchProviders(orderedProviders, signal);

    return () => {
      resetTimer();
      if (abortController.current) {
        abortController.current.abort();
        abortController.current = null;
      }
    };
  }, [filter, orderedProviders, searchProviders]);

  const renderSlider = useCallback(
    (item: Pick<SearchPageData, 'name' | 'value'>, isEmptyResult: boolean = false) => {
      const loadingState = loading.find((i) => i.value === item.value);
      const posts = isEmptyResult
        ? emptyResults.find((i) => i.providerValue === item.value)?.Posts || []
        : searchData.find((i) => i.providerValue === item.value)?.Posts || [];

      return (
        <ProviderPostRow
          key={`${item.value}-${isEmptyResult ? 'empty' : 'data'}`}
          title={item.name}
          posts={posts}
          providerValue={item.value}
          isLoading={loadingState?.isLoading || false}
          error={loadingState?.error}
          cardWidth={124}
          showEmpty={isEmptyResult}
          onAction={() =>
            navigation.navigate('ScrollList', {
              title: item.name,
              provider: item.value,
              searchQuery: filter,
              initialLinks: JSON.stringify(posts),
            })
          }
        />
      );
    },
    [loading, searchData, emptyResults, navigation, filter],
  );

  const searchSliders = useMemo(
    () => searchData.map((item) => renderSlider(item, false)),
    [searchData, renderSlider],
  );

  const emptySliders = useMemo(
    () => emptyResults.map((item) => renderSlider(item, true)),
    [emptyResults, renderSlider],
  );

  const failedSliders = useMemo(
    () => failed.map((item) => renderSlider(item, true)),
    [failed, renderSlider],
  );

  const emptyCount = emptyResults.length + failed.length;

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 96 }}>
        <View style={[styles.headerRow, { paddingTop: insets.top + 24 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => navigation.goBack()}
            style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={accent.color} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: accent.color }]}>
            {'"' + filter + '"'}
          </Text>
          {!isAllLoaded && (
            <View style={styles.loadingIndicator}>
              <LoadingIndicator size={28} color="#ffffff" />
            </View>
          )}
        </View>

        <View style={styles.content}>
          {isAllLoaded && failed.length > 0 && (
            <Pressable
              accessibilityRole="button"
              onPress={retryFailed}
              style={styles.retryBtn}>
              <Ionicons name="refresh" size={16} color={accent.color} />
              <Text style={[styles.retryText, { color: accent.color }]}>
                Retry failed ({failed.length})
              </Text>
            </Pressable>
          )}

          <View style={styles.slidersContainer}>
            {searchSliders}
            {emptyCount > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  showEmptyResults ? 'Hide empty results' : 'Show empty results'
                }
                onPress={() => setShowEmptyResults((prev) => !prev)}
                style={[styles.emptyResultsBtn, { backgroundColor: colors.surfaceContainer }]}>
                <Text
                  style={[styles.emptyResultsText, { color: accent.color }]}
                  numberOfLines={1}>
                  {showEmptyResults ? 'Hide empty results' : 'Show empty results'}
                  {` (${emptyCount})`}
                </Text>
                <Ionicons
                  name={showEmptyResults ? 'chevron-up' : 'chevron-down'}
                  size={24}
                  color={accent.color}
                />
              </Pressable>
            )}
            {showEmptyResults && (
              <>
                {emptySliders}
                {failedSliders}
              </>
            )}
          </View>

          {isAllLoaded &&
            searchData.every((d) => !d.Posts || d.Posts.length === 0) && (
            <View style={styles.emptyState}>
              <EmptyState
                icon="search-outline"
                title={
                  failed.length > 0 && failed.length === loading.length
                    ? 'Could not search for'
                    : 'No results found for'
                }
                message={`"${filter}"`}
              />
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 16,
    paddingBottom: spacing.sm,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '500',
    letterSpacing: 0,
    flex: 1,
  },
  loadingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 4,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: borderColor,
    alignSelf: 'flex-start',
    marginBottom: spacing.md,
  },
  retryText: {
    fontSize: 13,
    fontWeight: '600',
  },
  slidersContainer: {
    gap: spacing.lg,
  },
  emptyResultsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 16,
    marginVertical: 12,
  },
  emptyResultsText: {
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
});
