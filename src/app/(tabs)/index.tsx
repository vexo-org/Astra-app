import { Ionicons } from '@expo/vector-icons';
import { useIsFocused, useFocusEffect } from '@react-navigation/native';
import { useRouter } from '../../lib/navigation/navShim';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  findNodeHandle,
  UIManager,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Drawer } from 'react-native-drawer-layout';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';
import { useApp, useTheme } from '../../context/AppContext';
import LoadingIndicator from '../../components/ui/LoadingIndicator';
import {
  useProviderLibrary,
} from '../../context/ProviderLibraryContext';
import { AppScreen } from '../../components/common/AppScreen';
import { AppHeader } from '../../components/common/AppHeader';
import { AppButton } from '../../components/common/AppButton';
import { EmptyState } from '../../components/common/EmptyState';
import { AddMediaSheet } from '../../components/AddMediaSheet';
import { HeroCarousel } from '../../components/HeroCarousel';
import ProviderDrawer from '../../components/ProviderDrawer';
import ProviderIcon from '../../components/ProviderIcon';
import { ProviderHeroCarousel } from '../../components/provider/ProviderHeroCarousel';
import { ProviderPostRow } from '../../components/provider/ProviderPostRow';
import { cacheStorage } from '../../lib/storage/storageService';
import { getHomePageData, type HomePageData } from '../../lib/getHomepagedata';
import { throwIfProviderAborted } from '../../lib/sandbox/abort';
import type { Post } from '../../lib/providers/types';
import { providerManager } from '../../lib/services/ProviderManager';
import { radii, spacing } from '../../theme';
import { ContinueWatching } from '../../components/ContinueWatching';
import { StatusBarScrim } from '../../components/ui/StatusBarScrim';
import { ContentRow } from '../../components/ContentRow';
import { TVFocusable } from '../../components/tv';
import { isTV } from '../../lib/tv/constants';

const HERO_COUNT = 5;
const heroSelectionCache = new Map<string, string[]>();

const shuffle = <T,>(items: T[]): T[] => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

const pickHeroPosts = (
  rows: HomePageData[],
  providerValue: string,
): Post[] => {
  const pool = new Map<string, Post>();
  for (const row of rows) {
    for (const post of row.Posts || []) {
      if (post?.link && !pool.has(post.link)) {
        pool.set(post.link, post);
      }
    }
  }
  if (pool.size === 0) return [];

  const cached = (heroSelectionCache.get(providerValue) || [])
    .map((link) => pool.get(link))
    .filter((post): post is Post => Boolean(post));
  if (cached.length > 0) return cached;

  const links = shuffle(Array.from(pool.keys())).slice(0, HERO_COUNT);
  heroSelectionCache.set(providerValue, links);
  return links.map((link) => pool.get(link)!).filter(Boolean);
};

export default function HomeScreen() {
  const { colors, accent } = useTheme();
  const { data } = useApp();
  const router = useRouter();
  const [addVisible, setAddVisible] = useState(false);

  const {
    installedProviders,
    activeProvider,
    drawerVisible,
    setDrawerVisible,
    setActiveProvider,
    setProviderOrder,
    activeProviderRevision,
    isRefreshing: isProviderRefreshing,
    refreshProviders,
  } = useProviderLibrary();

  const [catalogRows, setCatalogRows] = useState<HomePageData[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [localRefreshing, setLocalRefreshing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [drawerSceneActive, setDrawerSceneActive] = useState(false);
  const [statusBarScrimVisible, setStatusBarScrimVisible] = useState(false);
  const [isAtTop, setIsAtTop] = useState(true);
  const [heroMetaVersion, setHeroMetaVersion] = useState(0);
  const catalogRowsRef = useRef<HomePageData[]>([]);

  const disableDrawer = false;

  const handleScroll = useCallback((event: any) => {
    const offsetY = event.nativeEvent?.contentOffset?.y ?? 0;
    setStatusBarScrimVisible(offsetY > 12);
    setIsAtTop(offsetY <= 0);
  }, []);

  const openDrawer = useCallback(() => {
    setDrawerSceneActive(true);
    setDrawerVisible(true);
  }, []);
  const closeDrawer = useCallback(() => setDrawerVisible(false), []);
  const acknowledgeNativeClose = useCallback(() => {}, []);
  const startDrawerTransition = useCallback(() => {}, []);
  const startDrawerGesture = useCallback(() => {}, []);
  const endDrawerGesture = useCallback(() => {}, []);
  const finishDrawerTransition = useCallback(() => {
    setDrawerSceneActive(false);
  }, []);

  const activeValue = activeProvider?.value || '';
  const activeVersion = activeProvider?.version || '';
  const activeAuthor = activeProvider?.source?.author || '';
  const cacheKey = activeValue
    ? `astra:home_rows:${activeAuthor}:${activeValue}:${activeVersion}`
    : '';

  useEffect(() => {
    if (!activeValue) {
      heroSelectionCache.delete(activeValue);
      return undefined;
    }

    heroSelectionCache.delete(activeValue);

    const controller = new AbortController();

    void (async () => {
      if (cacheKey) {
        const stored = cacheStorage.getString(cacheKey);
        if (stored && catalogRowsRef.current.length === 0) {
          try {
            const parsed = JSON.parse(stored) as HomePageData[];
            if (Array.isArray(parsed) && parsed.length > 0) {
              setCatalogRows(parsed);
              catalogRowsRef.current = parsed;
            }
          } catch {}
        }
      }

      setIsLoadingCatalog(catalogRowsRef.current.length === 0);
      setCatalogError(null);

      try {
        throwIfProviderAborted(controller.signal);
        const rows = await getHomePageData(activeValue, controller.signal, {
          previousData: catalogRowsRef.current,
          onCategory: (partial) => {
            if (controller.signal.aborted) return;
            setCatalogRows(partial);
            catalogRowsRef.current = partial;
          },
        });
        throwIfProviderAborted(controller.signal);
        setCatalogRows(rows);
        catalogRowsRef.current = rows;
        if (cacheKey) {
          cacheStorage.setString(cacheKey, JSON.stringify(rows));
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          console.warn('Home catalog load failed:', err);
          setCatalogError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingCatalog(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [activeValue, activeAuthor, activeVersion, activeProviderRevision, cacheKey, reloadKey]);

  const heroPosts = useMemo(() => {
    return pickHeroPosts(catalogRows, activeValue);
  }, [catalogRows, activeValue]);

  const enrichedHeroPosts = useMemo(() => {
    if (heroPosts.length === 0 || !activeValue) return heroPosts;
    return heroPosts.map((post) => {
      const cached = cacheStorage.getString(
        `astra:heroMeta:${activeValue}:${post.link}`,
      );
      if (cached) {
        try {
          const meta = JSON.parse(cached) as { title?: string; image?: string; logo?: string; genres?: string[] };
          return {
            ...post,
            title: meta.title || post.title,
            image: meta.image || post.image,
            logo: meta.logo,
            tags: meta.genres || (post as any).tags,
          };
        } catch {}
      }
      return post;
    });
  }, [heroPosts, activeValue, heroMetaVersion]);

  const isFocused = useIsFocused();

  useEffect(() => {
    if (!isFocused) return undefined;
    if (heroPosts.length === 0 || !activeValue) return undefined;
    const controller = new AbortController();
    let cancelled = false;

    const prefetchHeroMeta = async () => {
      console.log('[HeroMeta] Starting prefetch, posts:', heroPosts.length, 'provider:', activeValue);
      for (const post of heroPosts) {
        if (cancelled || controller.signal.aborted) return;
        const key = `astra:heroMeta:${activeValue}:${post.link}`;
        const cached = cacheStorage.getString(key);
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            if (parsed.logo || (parsed.genres && parsed.genres.length > 0)) {
              console.log('[HeroMeta] Already cached with logo/genres:', post.link);
              continue;
            }
          } catch {}
          console.log('[HeroMeta] Re-fetching (cache missing logo/genres):', post.link);
        }
        try {
          console.log('[HeroMeta] Fetching metadata for:', post.link);
          const info = await providerManager.getMetaData({
            link: post.link,
            provider: activeValue,
            signal: controller.signal,
          });
          console.log('[HeroMeta] Got info:', { title: info?.title, imdbId: info?.imdbId, populateMeta: info?.populateMeta, type: info?.type, logo: info?.logo });
          if (!cancelled && info?.title) {
            // Always try Cinemeta enrichment if imdbId is available (like Vega)
            let result = info;
            if (info.imdbId && info.type) {
              try {
                const { default: axios } = await import('axios');
                console.log('[HeroMeta] Fetching Cinemeta:', info.type, info.imdbId);
                const response = await axios.get(
                  `https://v3-cinemeta.strem.io/meta/${info.type}/${info.imdbId}.json`,
                  { timeout: 5000, signal: controller.signal },
                );
                result = response.data?.meta || info;
                console.log('[HeroMeta] Cinemeta result:', { logo: result.logo, title: result.title, genres: (result as any).genres });
              } catch (e) {
                console.warn('[HeroMeta] Cinemeta fetch failed:', e);
                result = info;
              }
            }
            console.log('[HeroMeta] Caching:', { logo: result.logo, genres: (result as any).genres });
            cacheStorage.setString(
              key,
              JSON.stringify({
                title: result.title || info.title,
                image: result.image || post.image,
                logo: result.logo,
                genres: (result as any).genres || [],
              }),
            );
            // Vega parity: also cache the FULL info (with linkList/episodes)
            // under the same key the details screen reads, so opening the
            // hero/poster renders details instantly without a loading screen.
            cacheStorage.setString(
              `contentInfo:${activeValue}:${post.link}`,
              JSON.stringify({
                ...(result as any),
                title: result.title || info.title,
                image: result.image || post.image,
                linkList: (info as any).linkList || [],
              }),
            );
            setHeroMetaVersion((v) => v + 1);
          }
        } catch (e) {
          console.warn('[HeroMeta] getMetaData failed:', e);
        }
      }
    };

    const timer = setTimeout(() => {
      void prefetchHeroMeta();
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [heroPosts, activeValue, isFocused]);

  // Older builds stored a play/direct link as a provider entry's infoUrl, so
  // its details page loaded empty. Recover the content page by matching the
  // title against the loaded catalog (no replay needed).
  const postLinkByTitle = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of catalogRows) {
      for (const post of row.Posts || []) {
        if (post?.title && post?.link && !map.has(post.title)) {
          map.set(post.title, post.link);
        }
      }
    }
    return map;
  }, [catalogRows]);

  const continueWatching = useMemo(() => {
    const local = Object.values(data.progress)
      .filter((entry) => entry.positionSeconds > 3 && entry.durationSeconds > 0)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((entry) => {
        const item = data.media.find((i) => i.id === entry.mediaId);
        if (!item) return null;
        return {
          id: item.id,
          link: item.id,
          title: item.title,
          image: item.backdropUri || item.posterUri || '',
          poster: item.posterUri || undefined,
          provider: 'local',
          type: item.kind,
          positionSeconds: entry.positionSeconds,
          durationSeconds: entry.durationSeconds,
          updatedAt: entry.updatedAt,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item != null);

    const online = (data.continueWatching ?? [])
      .filter((entry) => entry.positionSeconds > 3 && entry.durationSeconds > 0)
      .map((entry) => ({
        id: entry.id,
        link: entry.link || entry.infoUrl,
        infoUrl: postLinkByTitle.get(entry.title) || entry.infoUrl,
        title: entry.title,
        subtitle:
          entry.episodeTitle && entry.episodeTitle !== entry.title
            ? entry.episodeTitle
            : undefined,
        image: entry.background || entry.poster || '',
        poster: entry.poster || undefined,
        provider: entry.providerValue,
        type: entry.type,
        positionSeconds: entry.positionSeconds,
        durationSeconds: entry.durationSeconds,
        updatedAt: entry.updatedAt,
      }));

    return [...online, ...local]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 10);
  }, [data.media, data.progress, data.continueWatching, postLinkByTitle]);

  const watchlist = useMemo(
    () =>
      data.watchlist
        .map((id) => data.media.find((item) => item.id === id))
        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [data.media, data.watchlist],
  );

  const recent = useMemo(
    () => [...data.media].sort((a, b) => b.updatedAt - a.updatedAt),
    [data.media],
  );

  const localHeroItems = useMemo(() => {
    const pool = [...data.media].sort((a, b) => {
      const aProgress = data.progress[a.id]?.updatedAt ?? 0;
      const bProgress = data.progress[b.id]?.updatedAt ?? 0;
      return bProgress - aProgress || b.updatedAt - a.updatedAt;
    });
    return pool.slice(0, 6);
  }, [data.media, data.progress]);

  const showNoProviderOnboarding = !activeValue && data.media.length === 0;

  const browseProvidersRef = useRef<View>(null);
  useFocusEffect(
    useCallback(() => {
      if (!isTV || !showNoProviderOnboarding) return;
      const timer = setTimeout(() => {
        const handle = findNodeHandle(browseProvidersRef.current);
        if (handle) {
          (UIManager.dispatchViewManagerCommand as any)(handle, 'requestTVFocus', []);
        }
      }, 450);
      return () => clearTimeout(timer);
    }, [showNoProviderOnboarding]),
  );

  const handleRefresh = useCallback(async () => {
    setLocalRefreshing(true);
    try {
      await refreshProviders(false);
      setReloadKey((k) => k + 1);
    } finally {
      setLocalRefreshing(false);
    }
  }, [refreshProviders]);

  const openCatalog = useCallback(
    (row: HomePageData) => {
      if (!activeValue) return;
      router.push({
        pathname: '/catalog',
        params: {
          title: row.title,
          provider: activeValue,
          filter: row.filter,
          initialLinks: JSON.stringify(row.Posts || []),
        },
      });
    },
    [activeValue, router],
  );

  const activeProviderName =
    activeProvider?.display_name ||
    installedProviders.find((p) => p.value === activeValue)?.display_name ||
    activeValue ||
    'Select Provider';

  const safe = useSafeAreaInsets();

  const renderDrawerContent = useCallback(
    () => (
      <ProviderDrawer
        isOpen={drawerVisible}
        selectedValue={activeValue}
        primary={accent.color}
        installedProviders={installedProviders}
        onSelectProvider={setActiveProvider}
        onOrderChange={setProviderOrder}
        onClose={closeDrawer}
      />
    ),
    [drawerVisible, activeValue, accent.color, installedProviders, setActiveProvider, setProviderOrder, closeDrawer],
  );

  const renderRow = useCallback(
    (row: HomePageData, index: number) => (
      <ProviderPostRow
        key={`${activeValue}_${row.filter}_${index}`}
        title={row.title}
        filter={row.filter}
        posts={row.Posts}
        providerValue={activeValue}
        isLoading={row.isLoading}
        error={row.error}
        onAction={() => openCatalog(row)}
      />
    ),
    [activeValue, openCatalog],
  );

  return (
    <>
      <Drawer
        open={drawerVisible}
        onOpen={openDrawer}
        onClose={closeDrawer}
        drawerPosition="left"
        drawerType="front"
        drawerStyle={{ width: 200, backgroundColor: 'transparent' }}
        swipeEdgeWidth={disableDrawer ? 0 : 70}
        swipeEnabled={!disableDrawer}
        renderDrawerContent={renderDrawerContent}>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
        <StatusBarScrim visible={statusBarScrimVisible} />
        <StatusBar style="light" />

        {showNoProviderOnboarding ? (
          <ScrollView
            style={{ flex: 1, backgroundColor: colors.background }}
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 32 }}
            showsVerticalScrollIndicator={false}>
            <View style={[styles.onboardingTopBar, { top: safe.top - 10 }]}>
              <TVFocusable
                accessibilityRole="button"
                accessibilityLabel="Open menu"
                onPress={openDrawer}
                borderRadius={16}
                style={styles.heroTopButton}>
                <Ionicons name="menu" size={30} color="#FFFFFF" />
              </TVFocusable>
              <TVFocusable
                accessibilityRole="button"
                accessibilityLabel="Search"
                onPress={() => router.navigate('/search')}
                borderRadius={16}
                style={styles.heroTopButton}>
                <Ionicons name="search" size={28} color="#FFFFFF" />
              </TVFocusable>
            </View>
            <View style={styles.noProviderWrap}>
              <EmptyState
                icon="cube-outline"
                title="No provider installed"
                message="Connect a provider to stream online catalogs, or add local media to build your offline library."
              >
                <View style={styles.emptyActions}>
                  <AppButton
                    ref={browseProvidersRef}
                    label="Browse providers"
                    icon="cube-outline"
                    hasTVPreferredFocus
                    onPress={() => router.push('/providers')}
                  />
                  <AppButton
                    label="Add media"
                    icon="add"
                    variant="secondary"
                    onPress={() => setAddVisible(true)}
                  />
                </View>
              </EmptyState>
            </View>
          </ScrollView>
        ) : (
        <FlashList
          data={catalogRows}
          renderItem={({ item, index }: { item: HomePageData; index: number }) => renderRow(item, index)}
          keyExtractor={(item, index) => `${activeValue}_${item.filter}_${index}`}
          horizontal={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 32 }}
          contentInsetAdjustmentBehavior="never"
          style={{ flex: 1, backgroundColor: colors.background }}
          refreshControl={
            <RefreshControl
              refreshing={localRefreshing || isProviderRefreshing}
              onRefresh={handleRefresh}
              colors={[accent.color]}
              tintColor={accent.color}
              progressBackgroundColor={colors.surface}
            />
          }
          ListHeaderComponent={
            <>
              <View style={styles.heroSection}>
                <View style={[styles.heroTopBar, { top: safe.top - 10 }]}>
                  <TVFocusable
                    accessibilityRole="button"
                    accessibilityLabel="Open menu"
                    onPress={openDrawer}
                    borderRadius={16}
                    style={styles.heroTopButton}>
                    <Ionicons name="menu" size={30} color="#FFFFFF" />
                  </TVFocusable>
                  <TVFocusable
                    accessibilityRole="button"
                    accessibilityLabel="Search"
                    onPress={() => router.navigate('/search')}
                    borderRadius={16}
                    style={styles.heroTopButton}>
                    <Ionicons name="search" size={28} color="#FFFFFF" />
                  </TVFocusable>
                </View>
                {enrichedHeroPosts.length > 0 ? (
                  <ProviderHeroCarousel posts={enrichedHeroPosts} providerValue={activeValue} />
                ) : (
                  <HeroCarousel items={localHeroItems} />
                )}
              </View>
              {continueWatching.length > 0 ? (
                <ContinueWatching items={continueWatching} />
              ) : null}
            </>
          }
          ListEmptyComponent={
            !activeValue ? null : (
            <>
            {catalogError && catalogRows.length === 0 ? (
              <View style={[styles.errorBanner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Ionicons name="warning-outline" size={20} color={colors.warning} />
                <View style={styles.errorBannerText}>
                  <Text style={[styles.errorTitle, { color: colors.text }]}>
                    Unable to load provider streams
                  </Text>
                  <Text style={[styles.errorMsg, { color: colors.textMuted }]}>
                    {catalogError}
                  </Text>
                </View>
                <AppButton
                  label="Retry"
                  icon="refresh"
                  variant="secondary"
                  compact
                  onPress={() => void refreshProviders(true)}
                />
              </View>
            ) : null}
            {isLoadingCatalog && catalogRows.length === 0 ? (
              <View style={styles.catalogLoading}>
                <LoadingIndicator size={40} color={accent.color} />
                <Text style={[styles.catalogLoadingText, { color: colors.textMuted }]}>
                  Fetching fresh streams from {activeProviderName}...
                </Text>
              </View>
            ) : catalogRows.length === 0 && !catalogError ? (
              <EmptyState
                icon="cloud-offline-outline"
                title="No catalogs returned"
                message="This provider did not return any catalog rows. Try refreshing or selecting another provider."
              />
            ) : null}
          </>
            )
          }
        />
        )}

      {!activeProvider && data.media.length > 0 && (
        <View style={styles.librarySection}>
          <View style={styles.sectionEyebrowRow}>
            <View style={styles.eyebrowLeft}>
              <Ionicons name="library-outline" size={16} color={accent.color} />
              <Text style={[styles.eyebrowText, { color: accent.color }]}>
                Your Library
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add media"
              onPress={() => setAddVisible(true)}>
              <Text style={[styles.manageProvidersText, { color: accent.color }]}>
                Add media
              </Text>
            </Pressable>
          </View>

          {data.media.length === 0 ? (
            <EmptyState
              icon="planet-outline"
              title="Stream online or import local media"
              message="Install a provider to browse online catalogs, or import a local video file to build your offline library."
            >
              <View style={styles.emptyActions}>
                <AppButton
                  label="Browse providers"
                  icon="cube-outline"
                  onPress={() => router.push('/providers')}
                  compact
                />
                <AppButton
                  label="Import local video"
                  icon="folder-open-outline"
                  variant="secondary"
                  onPress={() => setAddVisible(true)}
                  compact
                />
              </View>
            </EmptyState>
          ) : (
            <>
              {watchlist.length > 0 ? (
                <ContentRow
                  title="Watchlist"
                  subtitle="Saved for later"
                  items={watchlist}
                  actionLabel="View all"
                  onAction={() => router.push('/library')}
                />
              ) : null}

              <ContentRow
                title="Recent library"
                subtitle="Everything you have added"
                items={recent}
                actionLabel="Add media"
                onAction={() => setAddVisible(true)}
              />
            </>
          )}
        </View>
      )}
    </GestureHandlerRootView>
      </Drawer>

    <AddMediaSheet visible={addVisible} onClose={() => setAddVisible(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  providerPickerButton: {
    height: 38,
    maxWidth: 148,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  providerPickerText: {
    fontSize: 12,
    fontWeight: '800',
    maxWidth: 92,
  },
  roundButton: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accentButton: {
    borderWidth: 0,
  },
  providerSection: {
    marginBottom: spacing.md,
  },
  librarySection: {
    marginTop: spacing.lg,
  },
  firstSection: {
    marginTop: spacing.xs,
  },
  sectionEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  eyebrowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  eyebrowText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  manageProvidersText: {
    fontSize: 12,
    fontWeight: '800',
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  errorBannerText: { flex: 1 },
  errorTitle: { fontSize: 14, fontWeight: '800' },
  errorMsg: { fontSize: 12, marginTop: 2, lineHeight: 16 },
  catalogLoading: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    gap: spacing.md,
  },
  catalogLoadingText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  noProviderWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: 96,
    paddingBottom: spacing.xl,
    minHeight: 410,
    justifyContent: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  heroSection: {
    position: 'relative',
    width: '100%',
  },
  heroMenuButton: {
    position: 'absolute',
    top: 12,
    left: 16,
    zIndex: 30,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 24,
  },
  heroTopBar: {
    position: 'absolute',
    left: 4,
    right: 4,
    zIndex: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroTopButton: {
    height: 48,
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onboardingTopBar: {
    position: 'absolute',
    left: 4,
    right: 4,
    zIndex: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emptyHero: {
    height: 410,
    backgroundColor: '#121214',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyHeroText: {
    fontSize: 16,
    fontWeight: '600',
  },
  menuButton: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
});
