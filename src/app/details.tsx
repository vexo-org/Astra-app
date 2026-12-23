import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { HomeStackParamList } from '../lib/navigation/navigationRef';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import { TVFocusable, TVFocusGuide } from '../components/tv';
import { AppButton } from '../components/common/AppButton';
import { AppHeader } from '../components/common/AppHeader';
import { AppScreen } from '../components/common/AppScreen';
import { EmptyState } from '../components/common/EmptyState';
import { ProgressBar } from '../components/common/ProgressBar';
import { useApp, useTheme } from '../context/AppContext';
import { useInfoAccent } from '../lib/hooks/useInfoAccent';
import { throwIfProviderAborted } from '../lib/sandbox/abort';
import LoadingIndicator from '../components/ui/LoadingIndicator';
import { SkeletonLoader } from '../components/ui/SkeletonLoader';
import type {
  EpisodeLink,
  Info,
} from '../lib/providers/types';
import type { ContinueWatchingEntry, MediaKind } from '../types';
import { providerManager } from '../lib/services/ProviderManager';
import { cacheStorage } from '../lib/storage/storageService';
import { isSafeExternalUrl } from '../lib/sandbox/urlGuard';
import InfoStoryModal from '../screens/home/components/InfoStoryModal';
import SeasonList from '../components/SeasonList';
import { StatusBarScrim } from '../components/ui/StatusBarScrim';
import { radii, spacing } from '../theme';
import { formatBytes, formatDuration, formatRelativeTime } from '../utils';

function InfoAction({
  icon,
  label,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
}) {
  const { accent } = useTheme();
  return (
    <TVFocusable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      borderRadius={12}
      focusBorderColor={accent.color}
      style={{
        alignItems: 'center',
        flex: 1,
        justifyContent: 'flex-start',
        minHeight: 76,
        paddingHorizontal: 4,
        paddingVertical: 8,
      }}>
      <Ionicons name={icon} size={30} color={accent.color} />
      <Text style={{ color: '#C4C4C4', fontFamily: 'Inter_700Bold', fontSize: 12, marginTop: 9, textAlign: 'center' }} numberOfLines={2}>
        {label}
      </Text>
    </TVFocusable>
  );
}

const EMPTY_LIST: readonly never[] = [];
const renderNull = () => null;

const extractImdbId = (value?: string): string | undefined => {
  if (!value) return undefined;
  const match = value.match(/tt\d+/i);
  return match ? match[0] : undefined;
};

const formatRemaining = (seconds: number): string => {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes}m left`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m left` : `${hours}h left`;
};

export default function DetailsScreen() {
  const params = (useRoute().params ?? {}) as {
    id?: string;
    link?: string;
    provider?: string;
    title?: string;
    poster?: string;
  };
  const { colors, accent: baseAccent, isDark } = useTheme();
  const onAccent = isDark ? '#08080F' : '#FFFFFF';
  const safe = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const [artRatio, setArtRatio] = useState<number | null>(null);
  const {
    data,
    toggleWatchlist,
    isWatchlisted,
    removeMedia,
    addUrlMedia,
    clearProgress,
    enqueueDownload,
    addToCollection,
    removeFromCollection,
  } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<HomeStackParamList>>();

  const isProviderMode = Boolean(params.link);
  const rawProviderLink = params.link?.trim() || '';
  // Some providers (e.g. netflixMirror) encode the season/episode as a
  // trailing "|S|E". Continue-watching rows opened from an episode resolve to
  // that single episode; strip it so the details page loads the whole series,
  // exactly like opening the poster from the home catalog.
  const providerLink = rawProviderLink.replace(/\|\d+\|\d+$/, '');
  const providerValue = params.provider?.trim() || '';

  const [info, setInfo] = useState<Info | null>(null);
  const [isLoadingMeta, setIsLoadingMeta] = useState(isProviderMode);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [resolvedProvider, setResolvedProvider] = useState(providerValue);
  const effectiveProvider = resolvedProvider || providerValue;
  const providerSavedEntry = data.media.find(
    (m) => m.source?.type === 'url' && m.source.uri === providerLink,
  );
  const providerSaved = Boolean(providerSavedEntry) || isWatchlisted(providerLink);
  const [storyVisible, setStoryVisible] = useState(false);
  const [statusBarScrimVisible, setStatusBarScrimVisible] = useState(false);

  const dynamicInfoAccentEnabled = data.settings.dynamicInfoAccent;
  const { accent: imageAccent, ready: imageAccentReady } = useInfoAccent({
    poster: params.poster,
    background: info?.image || info?.poster,
    pageKey: JSON.stringify([providerValue, params.link]),
    enabled: dynamicInfoAccentEnabled,
  });
  const accent = useMemo(() => {
    if (!dynamicInfoAccentEnabled || !imageAccent) return baseAccent;
    return {
      ...baseAccent,
      color: imageAccent,
      soft: `${imageAccent}33`,
      gradient: [imageAccent, baseAccent.gradient[1]] as [string, string],
    };
  }, [baseAccent, dynamicInfoAccentEnabled, imageAccent]);

  const handleScroll = (event: any) => {
    const offsetY = event.nativeEvent?.contentOffset?.y ?? 0;
    setStatusBarScrimVisible(offsetY > 12);
  };

  useEffect(() => {
    if (!isProviderMode) {
      return undefined;
    }

    const controller = new AbortController();

    void (async () => {
      setIsLoadingMeta(true);
      setMetaError(null);

      // Older library items were saved without a providerId. Recover it from the
      // cached `contentInfo:<provider>:<link>` entries (written on home/hero
      // prefetch) so the rich details (synopsis + season/episode list) load,
      // exactly like opening the poster from the home catalog.
      let providerForFetch = providerValue;
      if (!providerForFetch) {
        try {
          const keys = await cacheStorage.getKeys();
          const suffix = `:${providerLink}`;
          const hit = keys.find(
            (key) => key.startsWith('contentInfo:') && key.endsWith(suffix),
          );
          if (hit) {
            providerForFetch = hit.slice(
              'contentInfo:'.length,
              hit.length - suffix.length,
            );
          }
          // Fall back to the cached home catalog rows: the provider whose rows
          // contain this link is the one to fetch metadata from.
          if (!providerForFetch) {
            const rowKeys = keys.filter((key) =>
              key.startsWith('veda:home_rows:'),
            );
            for (const rowKey of rowKeys) {
              const parts = rowKey.split(':');
              const candidate = parts[3];
              if (!candidate) continue;
              const stored = cacheStorage.getString(rowKey);
              if (!stored) continue;
              try {
                const rows = JSON.parse(stored) as Array<{
                  Posts?: Array<{ link?: string }>;
                }>;
                const found = rows.some((row) =>
                  (row.Posts || []).some((post) => post.link === providerLink),
                );
                if (found) {
                  providerForFetch = candidate;
                  break;
                }
              } catch {
                // ignore corrupt row cache
              }
            }
          }
        } catch {
          // ignore — fall through with empty provider
        }
      }
      if (providerForFetch !== resolvedProvider) {
        setResolvedProvider(providerForFetch);
      }
      // continue-watching row reuses the full linkList fetched from home instead
      // of re-hitting a flaky provider that may return a single episode.
      const cacheKey = `contentInfo:${providerForFetch}:${providerLink}`;

      if (reloadKey === 0) {
        const cached = cacheStorage.getString(cacheKey);
        if (cached) {
          try {
            const parsed = JSON.parse(cached) as Info;
            if (Array.isArray(parsed.linkList)) {
              setInfo(parsed);
              setIsLoadingMeta(false);
              return;
            }
          } catch {
            // ignore corrupt cache
          }
        }
      }
      // Keep the seed info (from params) visible while fetching on first open;
      // only clear it on an explicit retry so the loading state is shown then.
      if (reloadKey > 0) {
        setInfo(null);
      }

      try {
        throwIfProviderAborted(controller.signal);
        let meta: Info = {
          title: '',
          image: '',
          synopsis: '',
          linkList: [],
          type: 'movie',
        } as Info;
        try {
          meta = await Promise.race([
            providerManager.getMetaData({
              link: providerLink,
              provider: providerForFetch,
              signal: controller.signal,
            }),
            new Promise<never>((_, reject) =>
              setTimeout(
                () => reject(new Error('Metadata request timed out')),
                20000,
              ),
            ),
          ]);
        } catch (err) {
          if (controller.signal.aborted) throw err;
          // Provider failed (network/Cloudflare); fall back to Cinemeta below.
        }
        throwIfProviderAborted(controller.signal);
        let result: Info = meta;
        if (!meta.title?.trim() || !meta.linkList || meta.linkList.length === 0) {
          const imdbId = extractImdbId(
            params.poster || meta.poster || meta.image,
          );
          if (imdbId) {
            try {
              const { default: axios } = await import('axios');
              const response = await axios.get(
                `https://v3-cinemeta.strem.io/meta/${meta.type || 'movie'}/${imdbId}.json`,
                { timeout: 5000, signal: controller.signal },
              );
              const cm = response.data?.meta;
              if (cm) {
                result = {
                  ...meta,
                  title: cm.name || cm.title || meta.title,
                  poster: cm.poster || meta.poster,
                  image: cm.background || cm.poster || meta.image,
                  logo: cm.logo || meta.logo,
                  synopsis: cm.description || meta.synopsis,
                  genres: cm.genres || (meta as any).genres,
                  rating: cm.imdbRating || meta.rating,
                  runtime: cm.runtime || (meta as any).runtime,
                  year: cm.year || (meta as any).year,
                  imdbId: cm.imdbId || imdbId,
                  type: meta.type || cm.type,
                  linkList:
                    meta.linkList && meta.linkList.length > 0
                      ? meta.linkList
                      : cm.linkList || [],
                } as Info;
              }
            } catch {
              // ignore enrichment failure
            }
          }
        }
        if (!controller.signal.aborted) {
          setInfo(result);
          if (result.linkList && result.linkList.length > 0) {
            cacheStorage.setString(cacheKey, JSON.stringify(result));
          }
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setMetaError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingMeta(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [isProviderMode, providerLink, providerValue, reloadKey]);

  const localItem = useMemo(() => {
    if (isProviderMode) return undefined;
    return data.media.find((entry) => entry.id === params.id);
  }, [isProviderMode, data.media, params.id]);

  if (isProviderMode) {
    const displayTitle = info?.title?.trim() || params.title || 'Loading title...';
    const rawBackdrop =
      info?.image && !info.image.includes('favicon') ? info.image : '';
    // backdrop (info.image) is a separate image used behind the header.
    const posterImage =
      info?.poster?.trim() || params.poster?.trim() || rawBackdrop || '';
    const backgroundImage = rawBackdrop || posterImage;

    // for THIS content page (infoUrl === providerLink), not a title match.
    const cwEntry = (data.continueWatching ?? [])
      .filter(
        (e) =>
          e.providerValue === effectiveProvider &&
          (e.infoUrl === providerLink ||
            e.infoUrl === rawProviderLink ||
            e.link === rawProviderLink) &&
          e.positionSeconds > 3 &&
          e.durationSeconds > 0 &&
          e.positionSeconds / e.durationSeconds < 0.85,
      )
      .reduce<ContinueWatchingEntry | undefined>(
        (latest, e) =>
          !latest || e.updatedAt > latest.updatedAt ? e : latest,
        undefined,
      );
    const cwProgress = cwEntry
      ? Math.min(100, Math.max(0, (cwEntry.positionSeconds / cwEntry.durationSeconds) * 100))
      : 0;
    const cwRemaining = cwEntry
      ? Math.max(0, Math.round(cwEntry.durationSeconds - cwEntry.positionSeconds))
      : 0;

    const displayLinkList =
      info?.linkList && info.linkList.length > 0
        ? info.linkList
        : cwEntry && (cwEntry.type === 'movie' || !cwEntry.type)
          ? [
              {
                title: displayTitle,
                quickDownload: true,
                directLinks: [
                  {
                    title: displayTitle,
                    link: cwEntry.link || cwEntry.infoUrl,
                    type: 'movie' as const,
                  },
                ],
              },
            ]
          : info?.linkList || [];

    const playResume = () => {
      if (!cwEntry) return;
      (navigation as any).navigate('Player', {
        provider: effectiveProvider,
        title: displayTitle,
        image: cwEntry.poster || posterImage,
        link: cwEntry.link || cwEntry.infoUrl,
        sourceLink: providerLink,
        type: cwEntry.type || 'movie',
        episodeTitle: cwEntry.episodeTitle,
        positionSeconds: cwEntry.positionSeconds,
      });
    };

    const playDirect = (link: string, type = 'movie', episodeTitle?: string) => {
      (navigation as any).navigate('Player', {
        provider: effectiveProvider,
        title: displayTitle,
        image: posterImage,
        link,
        sourceLink: providerLink,
        type,
        episodeTitle,
        positionSeconds: 0,
      });
    };

    const playEpisode = (ep: EpisodeLink, list: EpisodeLink[]) => {
      (navigation as any).navigate('Player', {
        provider: effectiveProvider,
        title: displayTitle,
        image: ep.image || posterImage,
        link: ep.link,
        sourceLink: providerLink,
        episodeLink: ep.link,
        episodesMeta: list.length > 0 ? JSON.stringify(list) : undefined,
        type: 'episode',
        episodeTitle: ep.title,
        positionSeconds: 0,
      });
    };

    const chips = [
      (info as any)?.year,
      (info as any)?.runtime,
      ...((info as any)?.genres || []),
      ...((info as any)?.tags || []),
    ]
      .filter(Boolean)
      .slice(0, 6);

    const posterLike = artRatio !== null && artRatio < 0.85;
    const artworkTop = safe.top + 12 + 8;
    const artworkMaxH = 340 - artworkTop - 20;
    const artworkMaxW = screenWidth - 48;
    const artworkSize =
      posterLike && artRatio
        ? artRatio * artworkMaxH <= artworkMaxW
          ? { width: artRatio * artworkMaxH, height: artworkMaxH }
          : { width: artworkMaxW, height: artworkMaxW / artRatio }
        : null;

    return (
      <View style={{ flex: 1, backgroundColor: '#000000' }}>
        <StatusBar style="light" />
        {isLoadingMeta ? (
          <View style={{ flex: 1 }}>
            {backgroundImage ? (
              <Image
                source={{ uri: backgroundImage }}
                style={{ height: 340, width: '100%' }}
                contentFit="cover"
                blurRadius={18}
              />
            ) : null}
            <LinearGradient
              colors={['rgba(0,0,0,0.2)', 'rgba(0,0,0,0.4)', '#000000']}
              locations={[0, 0.5, 1]}
              style={{ height: 340, left: 0, position: 'absolute', right: 0, top: 0 }}
            />
            <TVFocusable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hasTVPreferredFocus
              onPress={() => navigation.goBack()}
              borderRadius={22}
              style={{
                alignItems: 'center',
                height: 44,
                justifyContent: 'center',
                left: 12,
                position: 'absolute',
                top: safe.top + 12,
                width: 44,
              }}>
              <Ionicons name="arrow-back" size={28} color="#FFFFFF" />
            </TVFocusable>
            <View style={{ gap: 14, paddingHorizontal: 20, paddingTop: 22 }}>
              <SkeletonLoader show height={38} width={190} marginVertical={0} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <SkeletonLoader show height={28} width={62} marginVertical={0} />
                <SkeletonLoader show height={28} width={78} marginVertical={0} />
                <SkeletonLoader show height={28} width={54} marginVertical={0} />
              </View>
              <SkeletonLoader show height={24} width={130} marginVertical={4} />
              <SkeletonLoader show height={18} width="100%" marginVertical={0} />
              <SkeletonLoader show height={18} width="92%" marginVertical={0} />
              <SkeletonLoader show height={18} width="76%" marginVertical={0} />
              <SkeletonLoader show height={28} width={120} marginVertical={10} />
              <SkeletonLoader show height={72} width="100%" marginVertical={0} />
            </View>
          </View>
        ) : metaError && !info ? (
          <EmptyState
            icon="cloud-offline-outline"
            title="Unable to load details"
            message={metaError}
          >
            <View style={styles.emptyActions}>
              <AppButton
                label="Retry"
                icon="refresh"
                onPress={() => setReloadKey((k) => k + 1)}
                compact
              />
              <AppButton
                label="Go Back"
                icon="arrow-back"
                variant="secondary"
                onPress={() => navigation.goBack()}
                compact
              />
            </View>
          </EmptyState>
        ) : (
          <Animated.View style={{ flex: 1 }}>
            <TVFocusGuide autoFocus style={{ flex: 1 }}>
            <View
              pointerEvents="none"
              style={{
                height: 340,
                left: 0,
                position: 'absolute',
                right: 0,
                top: 0,
              }}>
              {backgroundImage ? (
                <Image
                  source={{ uri: backgroundImage }}
                  style={{ height: 340, width: '100%' }}
                  contentFit="cover"
                  blurRadius={posterLike ? 18 : 0}
                  transition={200}
                  onLoad={(e) => {
                    const w = e.source?.width;
                    const h = e.source?.height;
                    if (w && h) setArtRatio(w / h);
                  }}
                />
              ) : null}
            </View>
            <StatusBarScrim visible={statusBarScrimVisible} />
            <FlatList
              data={EMPTY_LIST}
              renderItem={renderNull}
              keyExtractor={(_, index) => String(index)}
              style={{ flex: 1 }}
              showsVerticalScrollIndicator={false}
              onScroll={handleScroll}
              scrollEventThrottle={16}
              contentContainerStyle={{ paddingBottom: 190 }}
              ListHeaderComponent={
                <>
              <View style={{ height: 340, overflow: 'hidden', width: '100%' }}>
                <LinearGradient
                  colors={['rgba(0,0,0,0.12)', 'rgba(0,0,0,0.1)', '#000000']}
                  locations={[0, 0.58, 1]}
                  style={{ height: 340, left: 0, position: 'absolute', right: 0, top: 0 }}
                />
                {artworkSize ? (
                  <View
                    pointerEvents="none"
                    style={{
                      alignItems: 'center',
                      bottom: 20,
                      justifyContent: 'center',
                      left: 0,
                      position: 'absolute',
                      right: 0,
                      top: artworkTop,
                    }}>
                    <View
                      style={{
                        borderRadius: 12,
                        elevation: 12,
                        height: artworkSize.height,
                        overflow: 'hidden',
                        width: artworkSize.width,
                      }}>
                      <Image
                        source={{ uri: backgroundImage }}
                        style={{ height: '100%', width: '100%' }}
                        contentFit="contain"
                        transition={150}
                      />
                    </View>
                  </View>
                ) : null}
                <TVFocusable
                  accessibilityRole="button"
                  accessibilityLabel="Go back"
                  hasTVPreferredFocus
                  onPress={() => navigation.goBack()}
                  borderRadius={22}
                  style={{
                    alignItems: 'center',
                    height: 44,
                    justifyContent: 'center',
                    left: 12,
                    position: 'absolute',
                    top: safe.top + 12,
                    width: 44,
                  }}>
                  <Ionicons name="arrow-back" size={28} color="#FFFFFF" />
                </TVFocusable>
              </View>

            <View style={{ backgroundColor: '#000000', paddingHorizontal: 20 }}>
              <View
                style={{
                  alignItems: 'flex-end',
                  flexDirection: 'row',
                  gap: 16,
                  justifyContent: 'space-between',
                }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  {(info as any)?.logo ? (
                    <Image
                      source={{ uri: (info as any).logo }}
                      style={{ height: 64, width: 220 }}
                      contentFit="contain"
                      transition={150}
                    />
                  ) : (
                    <Text
                      numberOfLines={2}
                      style={{
                        color: '#F2F2F2',
                        fontFamily: 'Inter_500Medium',
                        fontSize: 28,
                        lineHeight: 36,
                      }}>
                      {displayTitle}
                    </Text>
                  )}
                </View>
                {info?.rating ? (
                  <View
                    style={{
                      alignItems: 'baseline',
                      flexDirection: 'row',
                      paddingBottom: 4,
                    }}>
                    <Text
                      style={{
                        color: '#F2F2F2',
                        fontFamily: 'Inter_500Medium',
                        fontSize: 28,
                        lineHeight: 36,
                      }}>
                      {info.rating}
                    </Text>
                    <Text
                      style={{
                        color: '#C4C4C4',
                        fontFamily: 'Inter_500Medium',
                        fontSize: 16,
                      }}>
                      /10
                    </Text>
                  </View>
                ) : null}
              </View>

              {chips.length > 0 ? (
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 7,
                    marginTop: 16,
                  }}>
                  {chips.map((c) => (
                    <View
                      key={c}
                      style={{
                        backgroundColor: '#171717',
                        borderRadius: 8,
                        paddingHorizontal: 9,
                        paddingVertical: 5,
                      }}>
                      <Text
                        style={{
                          color: accent.color,
                          fontFamily: 'Inter_700Bold',
                          fontSize: 12,
                        }}>
                        {c}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <View
                style={{
                  alignItems: 'center',
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  marginTop: 20,
                }}>
                <View style={{ alignItems: 'center', flexDirection: 'row', flex: 1 }}>
                  <Text
                    style={{
                      color: '#F2F2F2',
                      fontFamily: 'Inter_500Medium',
                      fontSize: 22,
                      lineHeight: 28,
                      marginRight: 12,
                    }}>
                    Synopsis
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{
                      color: accent.color,
                      fontFamily: 'Inter_700Bold',
                      fontSize: 14,
                    }}>
                    {effectiveProvider}
                  </Text>
                </View>
              </View>
              <Text
                style={{
                  color: '#C4C4C4',
                  fontFamily: 'Inter_400Regular',
                  fontSize: 14,
                  lineHeight: 20,
                  marginTop: 12,
                }}>
                {info?.synopsis || 'No synopsis available'}
              </Text>

              <View style={{ flexDirection: 'row', marginHorizontal: -4, marginTop: 18 }}>
                <InfoAction
                  icon="search-outline"
                  label="Search"
                  onPress={() =>
                    (navigation as any).navigate('TabStack', {
                      screen: 'SearchStack',
                      params: { screen: 'SearchResults', params: { filter: displayTitle } },
                    })
                  }
                />
                {info?.webUrl ? (
                  <InfoAction
                    icon="globe-outline"
                    label="Web"
                    onPress={() => {
                      const url = info.webUrl?.trim();
                      if (!url) return;
                      if (isSafeExternalUrl(url)) {
                        (navigation as any).navigate('Webview', { link: url });
                      } else {
                        Linking.openURL(url).catch(() => {});
                      }
                    }}
                  />
                ) : null}
                {info?.trailerUrl ? (
                  <InfoAction
                    icon="film-outline"
                    label="Trailer"
                    onPress={() => {
                      const url = info.trailerUrl?.trim();
                      if (url && isSafeExternalUrl(url)) {
                        Linking.openURL(url).catch(() => {});
                      }
                    }}
                  />
                ) : info?.imdbId || info?.tmdbId ? (
                  <InfoAction
                    icon="book-outline"
                    label="Explore"
                    onPress={() => setStoryVisible(true)}
                  />
                ) : null}
                <InfoAction
                  icon={providerSaved ? 'bookmark' : 'bookmark-outline'}
                  label={providerSaved ? 'Saved' : 'Save'}
                  onPress={() => {
                    if (providerSavedEntry) {
                      removeMedia(providerSavedEntry.id);
                      if (isWatchlisted(providerSavedEntry.id)) {
                        toggleWatchlist(providerSavedEntry.id);
                      } else if (isWatchlisted(providerLink)) {
                        toggleWatchlist(providerLink);
                      }
                      return;
                    }
                    const added = addUrlMedia({
                      title: info?.title || params.title || 'Untitled',
                      url: providerLink,
                      kind: (info?.type as MediaKind) || 'video',
                      description: info?.synopsis,
                      posterUri: info?.poster || params.poster,
                      providerId: effectiveProvider,
                    });
                    if (!isWatchlisted(added.id)) toggleWatchlist(added.id);
                  }}
                />
              </View>
            </View>

            {cwEntry ? (
              <View style={{ backgroundColor: '#000000', paddingHorizontal: 20 }}>
                <TVFocusable
                  onPress={playResume}
                  borderRadius={14}
                  focusBorderColor={accent.color}
                  style={[styles.resumeCard, { backgroundColor: accent.color }]}>
                  <View style={styles.resumeRow}>
                    <Ionicons name="play" size={26} color={onAccent} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.resumeHeading, { color: onAccent }]}>Resume</Text>
                      <Text style={[styles.resumeDetails, { color: onAccent }]} numberOfLines={1}>
                        {[
                          cwEntry.seasonTitle,
                          cwEntry.episodeTitle || displayTitle,
                          cwRemaining > 0
                            ? formatRemaining(cwRemaining)
                            : undefined,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.resumeTrack}>
                    <View
                      style={[
                        styles.resumeFill,
                        { width: `${Math.min(100, Math.max(2, cwProgress))}%` },
                      ]}
                    />
                  </View>
                </TVFocusable>
              </View>
            ) : null}

            {displayLinkList && displayLinkList.length > 0 ? (
              <View style={{ backgroundColor: '#000000', paddingHorizontal: 20, paddingTop: 36 }}>
                <SeasonList
                  linkList={displayLinkList}
                  providerValue={effectiveProvider}
                  metaTitle={displayTitle}
                  type={info?.type || cwEntry?.type || 'movie'}
                  synopsis={info?.synopsis || undefined}
                  poster={{
                    poster: posterImage,
                    background: backgroundImage,
                    logo: (info as any)?.logo,
                  }}
                  onPlayEpisode={playEpisode}
                  onPlayDirect={playDirect}
                />
              </View>
            ) : null}
                </>
              }
            />
            </TVFocusGuide>
          </Animated.View>
        )}
        <InfoStoryModal
          visible={storyVisible}
          onClose={() => setStoryVisible(false)}
          imdbId={info?.imdbId}
          tmdbId={info?.tmdbId}
          type={info?.type}
          fallbackBackdrop={info?.poster ?? info?.image}
          fallbackOverview={info?.synopsis}
          fallbackTitle={info?.title}
        />
      </View>
    );
  }

  const item = localItem;
  const progress = item ? data.progress[item.id] : undefined;
  const percent =
    progress && progress.durationSeconds > 0
      ? Math.min(100, (progress.positionSeconds / progress.durationSeconds) * 100)
      : 0;
  const watchlisted = item ? isWatchlisted(item.id) : false;
  const collections = data.collections;
  const itemCollections = item?.collectionIds ?? [];

  if (!item) {
    return (
      <AppScreen>
        <AppHeader title="Media details" showBack />
        <EmptyState
          icon="alert-circle-outline"
          title="Media not found"
          message="This item is no longer in your ASTRA library."
        />
      </AppScreen>
    );
  }

  const play = (episodeId?: string) => {
    (navigation as any).navigate('Player', { id: item.id, episodeId });
  };

  const confirmDelete = () => {
    Alert.alert('Remove media', `Remove ${item.title} from ASTRA?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          removeMedia(item.id);
          navigation.goBack();
        },
      },
    ]);
  };

  const toggleCollection = (collectionId: string) => {
    if (itemCollections.includes(collectionId)) {
      removeFromCollection(item.id, collectionId);
    } else {
      addToCollection(item.id, collectionId);
    }
  };

  return (
    <TVFocusGuide autoFocus style={{ flex: 1 }}>
    <AppScreen>
      <AppHeader
        title="Details"
        showBack
        right={
          <TVFocusable
            accessibilityRole="button"
            accessibilityLabel={watchlisted ? 'Remove from watchlist' : 'Add to watchlist'}
            onPress={() => toggleWatchlist(item.id)}
            borderRadius={22}
            focusBorderColor={accent.color}
            style={[
              styles.roundButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}>
            <Ionicons name={watchlisted ? 'bookmark' : 'bookmark-outline'} size={21} color={watchlisted ? accent.color : colors.text} />
          </TVFocusable>
        }
      />

      <LinearGradient
        colors={[accent.color + '55', colors.surface]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { borderColor: colors.border }]}>
        {item.backdropUri || item.posterUri ? (
          <Image
            source={{ uri: item.backdropUri ?? item.posterUri }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
        ) : null}
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.35)', 'rgba(0,0,0,0.9)']}
          locations={[0, 0.5, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.heroIcon, { backgroundColor: 'rgba(0,0,0,0.28)' }]}>
          <Ionicons name={item.kind === 'series' ? 'tv-outline' : 'film-outline'} size={36} color="#FFFFFF" />
        </View>
        <Text style={styles.heroTitle} numberOfLines={3}>
          {item.title}
        </Text>
        <View style={styles.metaRow}>
          <View style={[styles.kindBadge, { backgroundColor: 'rgba(0,0,0,0.32)' }]}>
            <Text style={styles.kindText}>{item.kind === 'movie' ? 'FILM' : item.kind.toUpperCase()}</Text>
          </View>
          {item.rating ? (
            <View style={[styles.kindBadge, { backgroundColor: accent.color }]}>
              <Ionicons name="star" size={11} color="#08080F" />
              <Text style={[styles.kindText, { color: '#08080F', marginLeft: 3 }]}>{item.rating.toFixed(1)}</Text>
            </View>
          ) : null}
          {item.year ? <Text style={styles.metaText}>{item.year}</Text> : null}
          {item.durationSeconds ? <Text style={styles.metaText}>{formatDuration(item.durationSeconds)}</Text> : null}
          {item.sizeBytes ? <Text style={styles.metaText}>{formatBytes(item.sizeBytes)}</Text> : null}
        </View>
      </LinearGradient>

      {progress ? (
        <View style={[styles.progressCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.progressHeader}>
            <Text style={[styles.progressTitle, { color: colors.text }]}>Continue watching</Text>
            <Text style={[styles.progressValue, { color: accent.color }]}>{Math.round(percent)}%</Text>
          </View>
          <ProgressBar progress={percent} height={6} />
          <Text style={[styles.progressMeta, { color: colors.textMuted }]}>
            {formatDuration(progress.positionSeconds)} watched · {formatRelativeTime(progress.updatedAt)}
          </Text>
        </View>
      ) : null}

      <View style={styles.actionsRow}>
        <AppButton label={progress ? 'Resume' : 'Play'} icon="play" onPress={() => play()} style={styles.playButton} />
        <AppButton
          label={watchlisted ? 'Saved' : 'Watchlist'}
          icon={watchlisted ? 'bookmark' : 'bookmark-outline'}
          variant="secondary"
          onPress={() => toggleWatchlist(item.id)}
          style={styles.iconButton}
        />
        {item.source.type === 'url' ? (
          <AppButton
            label="Download"
            icon="download-outline"
            variant="secondary"
            onPress={() => {
              try {
                void enqueueDownload({
                  title: item.title,
                  url: item.source.uri,
                  mediaId: item.id,
                  posterUri: item.posterUri,
                });
              } catch (error) {
                console.warn('[details] Enqueue download failed:', error);
              }
            }}
            style={styles.iconButton}
          />
        ) : null}
      </View>

      {item.description ? (
        <View style={[styles.section, { borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Overview</Text>
          <Text style={[styles.description, { color: colors.textMuted }]}>{item.description}</Text>
        </View>
      ) : null}

      {item.genres && item.genres.length > 0 ? (
        <View style={styles.genreRow}>
          {item.genres.map((genre) => (
            <View key={genre} style={[styles.genreChip, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.genreText, { color: colors.textMuted }]}>{genre}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {collections.length > 0 ? (
        <View style={[styles.section, { borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Collections</Text>
            <Text style={[styles.sectionHint, { color: colors.textMuted }]}>Tap to toggle</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.collectionRow}>
            {collections.map((collection) => {
              const selected = itemCollections.includes(collection.id);
              return (
                <TVFocusable
                  key={collection.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${selected ? 'Remove from' : 'Add to'} ${collection.name}`}
                  onPress={() => toggleCollection(collection.id)}
                  borderRadius={16}
                  focusBorderColor={accent.color}
                  style={[
                    styles.collectionChip,
                    {
                      backgroundColor: selected ? accent.soft : colors.input,
                      borderColor: selected ? accent.color : colors.border,
                    },
                  ]}>
                  <Ionicons
                    name={(collection.icon ?? 'folder-outline') as keyof typeof Ionicons.glyphMap}
                    size={16}
                    color={selected ? accent.color : collection.color ?? colors.textMuted}
                  />
                  <Text style={[styles.collectionText, { color: selected ? accent.color : colors.text }]} numberOfLines={1}>
                    {collection.name}
                  </Text>
                  {selected ? <Ionicons name="checkmark" size={14} color={accent.color} /> : null}
                </TVFocusable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {item.episodes && item.episodes.length > 0 ? (
        <View style={[styles.section, { borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Episodes</Text>
            <Text style={[styles.sectionHint, { color: colors.textMuted }]}>{item.episodes.length} total</Text>
          </View>
          <View style={styles.episodeList}>
            {item.episodes.map((episode, index) => (
              <TVFocusable
                key={episode.id}
                accessibilityRole="button"
                accessibilityLabel={`Play ${episode.title}`}
                onPress={() => play(episode.id)}
                borderRadius={12}
                focusBorderColor={accent.color}
                style={[
                  styles.episodeRow,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <View style={[styles.episodeThumb, { backgroundColor: colors.surfaceAlt }]}>
                  {episode.thumbnailUri ? (
                    <Image source={{ uri: episode.thumbnailUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                  ) : (
                    <Text style={[styles.episodeNumber, { color: colors.textMuted }]}>
                      {episode.episodeNumber ?? index + 1}
                    </Text>
                  )}
                  <View style={styles.episodePlay}>
                    <Ionicons name="play" size={16} color="#FFFFFF" />
                  </View>
                </View>
                <View style={styles.episodeText}>
                  <Text style={[styles.episodeTitle, { color: colors.text }]} numberOfLines={1}>
                    {episode.title}
                  </Text>
                  <Text style={[styles.episodeMeta, { color: colors.textMuted }]} numberOfLines={1}>
                    {[
                      episode.seasonNumber ? `S${String(episode.seasonNumber).padStart(2, '0')}` : undefined,
                      episode.episodeNumber ? `E${String(episode.episodeNumber).padStart(2, '0')}` : undefined,
                      episode.durationSeconds ? formatDuration(episode.durationSeconds) : undefined,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Episode'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
              </TVFocusable>
            ))}
          </View>
        </View>
      ) : null}

      <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.infoRow}>
          <Ionicons name="folder-outline" size={18} color={accent.color} />
          <View style={styles.infoText}>
            <Text style={[styles.infoLabel, { color: colors.textMuted }]}>Source</Text>
            <Text style={[styles.infoValue, { color: colors.text }]} numberOfLines={2}>
              {item.source.type === 'local' ? item.source.fileName ?? 'Local file' : item.source.uri}
            </Text>
          </View>
        </View>
        <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
        <View style={styles.infoRow}>
          <Ionicons name="time-outline" size={18} color={accent.color} />
          <View style={styles.infoText}>
            <Text style={[styles.infoLabel, { color: colors.textMuted }]}>Last updated</Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>{formatRelativeTime(item.updatedAt)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.dangerRow}>
        {progress ? (
          <AppButton label="Mark as watched" icon="checkmark-done-outline" variant="secondary" onPress={() => clearProgress(item.id)} />
        ) : null}
        <AppButton label="Remove from library" icon="trash-outline" variant="danger" onPress={confirmDelete} />
      </View>
      <InfoStoryModal
        visible={storyVisible}
        onClose={() => setStoryVisible(false)}
        imdbId={info?.imdbId}
        tmdbId={info?.tmdbId}
        type={item.kind}
        fallbackBackdrop={item.posterUri}
        fallbackOverview={info?.synopsis}
        fallbackTitle={item.title}
      />
    </AppScreen>
    </TVFocusGuide>
  );
}

const styles = StyleSheet.create({
  resumeCard: {
    marginTop: 18,
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
  },
  resumeRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 14,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  resumeHeading: {
    color: '#000000',
    fontFamily: 'Inter_700Bold',
    fontSize: 16,
  },
  resumeDetails: {
    color: '#000000',
    opacity: 0.85,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    marginTop: 2,
  },
  resumeTrack: {
    height: 4,
    backgroundColor: 'rgba(0,0,0,0.10)',
  },
  resumeFill: {
    height: 4,
    backgroundColor: 'rgba(0,0,0,0.24)',
  },
  roundButton: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  centerLoadingText: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  hero: {
    minHeight: 240,
    borderRadius: radii.xl,
    borderWidth: 1,
    padding: spacing.xl,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  heroIcon: {
    position: 'absolute',
    top: spacing.lg,
    left: spacing.lg,
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { color: '#FFFFFF', fontSize: 28, fontWeight: '900', letterSpacing: -0.6, lineHeight: 33 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap' },
  kindBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: radii.sm },
  kindText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  metaText: { color: 'rgba(255,255,255,0.86)', fontSize: 12, fontWeight: '700' },
  progressCard: {
    marginTop: spacing.lg,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.md,
  },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressTitle: { fontSize: 14, fontWeight: '800' },
  progressValue: { fontSize: 14, fontWeight: '900' },
  progressMeta: { fontSize: 12, fontWeight: '600', marginTop: 7 },
  actionsRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg, flexWrap: 'wrap' },
  playButton: { flex: 1, minWidth: 150 },
  iconButton: { flex: 0 },
  section: {
    marginTop: spacing.lg,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.md,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  sectionTitle: { fontSize: 15, fontWeight: '800', marginBottom: spacing.sm },
  sectionHint: { fontSize: 12, fontWeight: '600' },
  description: { fontSize: 14, lineHeight: 21, fontWeight: '500' },
  genreRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.lg },
  genreChip: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  genreText: { fontSize: 12, fontWeight: '700' },
  collectionRow: { gap: spacing.sm, paddingRight: spacing.sm },
  collectionChip: {
    minHeight: 36,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  collectionText: { fontSize: 13, fontWeight: '800', maxWidth: 140 },
  seasonTabRow: { gap: spacing.sm, paddingBottom: spacing.md },
  seasonChip: {
    height: 36,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  seasonChipText: { fontSize: 13, fontWeight: '800' },
  directLinksList: { gap: spacing.sm },
  directLinkItem: {
    minHeight: 56,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  directPlayIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  directLinkText: { flex: 1 },
  directLinkTitle: { fontSize: 14, fontWeight: '800' },
  directLinkMeta: { fontSize: 12, marginTop: 2 },
  episodeList: { gap: spacing.sm, marginTop: spacing.xs },
  episodeLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  episodeLoadingText: { fontSize: 13, fontWeight: '600' },
  episodeErrorText: { fontSize: 13, fontWeight: '600', marginTop: spacing.sm },
  episodeRow: {
    minHeight: 64,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  episodeThumb: {
    width: 84,
    height: 48,
    borderRadius: radii.sm,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  episodeNumber: { fontSize: 16, fontWeight: '900' },
  episodePlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  episodeText: { flex: 1 },
  episodeTitle: { fontSize: 14, fontWeight: '800' },
  episodeMeta: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  infoCard: { marginTop: spacing.lg, borderWidth: 1, borderRadius: radii.lg, overflow: 'hidden' },
  infoRow: { padding: spacing.md, flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  infoText: { flex: 1 },
  infoLabel: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
  infoValue: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  infoDivider: { height: 1, marginHorizontal: spacing.md },
  dangerRow: { marginTop: spacing.xl, gap: spacing.sm, alignItems: 'stretch' },
});
