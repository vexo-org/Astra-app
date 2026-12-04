import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Octicons from '@expo/vector-icons/Octicons';
import { Image } from 'expo-image';
import {
  AlertDialog,
  DropdownMenuItem,
  ExposedDropdownMenu,
  ExposedDropdownMenuBox,
  HorizontalDivider,
  Host,
  LoadingIndicator as NativeLoadingIndicator,
  RNHostView,
  Shape,
  Text as ComposeText,
  Text as UiText,
  TextButton,
  TextField,
} from '@expo/ui/jetpack-compose';
import { clip, fillMaxWidth, menuAnchor, padding, size, Shapes } from '@expo/ui/jetpack-compose/modifiers';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { EpisodeLink, Link as ProviderLink } from '../lib/providers/types';
import { providerManager } from '../lib/services/ProviderManager';
import { cacheStorage } from '../lib/storage/storageService';
import {
  getStoredDownloadLocation,
  selectDownloadLocation,
  storeDownloadLocation,
  validateDownloadLocationAccess,
} from '../lib/downloadLocation';
import { useApp, useTheme } from '../context/AppContext';
import { TVFocusable } from './tv';

const CARD_BG = '#171717';
const CONTROL_TEXT = '#F5F0EF';
const CONTROL_TEXT_MUTED = '#D4CBC9';
const OUTLINE = 'rgba(255,255,255,0.08)';

interface SeasonListProps {
  linkList: ProviderLink[];
  providerValue: string;
  metaTitle: string;
  type?: string;
  synopsis?: string;
  poster?: { logo?: string; poster?: string; background?: string };
  onPlayEpisode: (ep: EpisodeLink, list: EpisodeLink[]) => void;
  onPlayDirect: (link: string, type?: string, title?: string) => void;
}

function EpisodeCard({
  title,
  description,
  image,
  accent,
  completed,
  downloading,
  onDownload,
  onPress,
}: {
  title: string;
  description?: string;
  image?: string;
  accent: string;
  completed?: boolean;
  downloading?: boolean;
  onDownload: () => void;
  onPress: () => void;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [image]);
  const showImage = Boolean(image) && !failed;
  return (
    <TVFocusable
      accessibilityRole="button"
      accessibilityLabel={`Play ${title}`}
      onPress={onPress}
      borderRadius={12}
      focusBorderColor={accent}
      style={[styles.card, { opacity: completed ? 0.6 : 1 }]}>
      <View style={styles.cardInner}>
        {showImage ? (
          <Image
            source={{ uri: image }}
            style={styles.thumb}
            contentFit="cover"
            transition={150}
            onError={() => setFailed(true)}
          />
        ) : (
          <View style={[styles.thumb, styles.thumbFallback]}>
            <Ionicons name="play-circle" size={32} color="#FFFFFF" />
          </View>
        )}
        <View style={styles.cardText}>
          <Text style={[styles.epTitle, { color: CONTROL_TEXT }]} numberOfLines={description ? 1 : 2}>
            {title}
          </Text>
          {description ? (
            <Text style={[styles.epDesc, { color: CONTROL_TEXT_MUTED }]} numberOfLines={2}>
              {description}
            </Text>
          ) : null}
        </View>
        <TVFocusable
          accessibilityRole="button"
          accessibilityLabel={`Download ${title}`}
          onPress={onDownload}
          borderRadius={8}
          focusBorderColor={accent}
          style={styles.downloadBtn}>
          {downloading ? (
            <Host matchContents style={{ height: 24, width: 24 }}>
              <NativeLoadingIndicator color="#FFFFFF" modifiers={[size(24, 24)]} />
            </Host>
          ) : (
            <Octicons name="download" size={22} color="#FFFFFF" />
          )}
        </TVFocusable>
      </View>
    </TVFocusable>
  );
}

export default function SeasonList({
  linkList,
  providerValue,
  metaTitle,
  type,
  synopsis,
  poster,
  onPlayEpisode,
  onPlayDirect,
}: SeasonListProps) {
  const { accent } = useTheme();
  const { enqueueDownload } = useApp();
  const [pickerVisible, setPickerVisible] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [sortDesc, setSortDesc] = useState(false);
  const [downloadingLink, setDownloadingLink] = useState<string | null>(null);
  const [locationDialogVisible, setLocationDialogVisible] = useState(false);
  const [selectingLocation, setSelectingLocation] = useState(false);
  const pendingDownloadRef = useRef<{
    title: string;
    url: string;
    headers?: Record<string, string>;
    fileType?: string;
  } | null>(null);

  const cacheKey = `ActiveSeason${metaTitle + providerValue}`;

  const [activeSeason, setActiveSeason] = useState<ProviderLink | null>(() => {
    if (!linkList || linkList.length === 0) return null;
    const cached = cacheStorage.getString(cacheKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached) as ProviderLink;
        if (linkList.find((l) => l.title === parsed.title)) return parsed;
      } catch {}
    }
    return linkList[0];
  });

  const [episodeList, setEpisodeList] = useState<EpisodeLink[]>([]);
  const [episodeLoading, setEpisodeLoading] = useState(false);
  const [episodeError, setEpisodeError] = useState<string | null>(null);

  useEffect(() => {
    setActiveSeason((current) => {
      const fresh = linkList.find((l) => l.title === current?.title) || linkList[0];
      if (!fresh || fresh === current) return current;
      cacheStorage.setString(cacheKey, JSON.stringify(fresh));
      return fresh;
    });
  }, [linkList, cacheKey]);

  const episodesLink = activeSeason?.episodesLink;

  // row reuses the full list fetched from home instead of a flaky re-fetch.
  useEffect(() => {
    if (!episodesLink) {
      setEpisodeList([]);
      setEpisodeLoading(false);
      setEpisodeError(null);
      return undefined;
    }
    const cacheKey = `episodes:${providerValue}:${episodesLink}`;
    const cached = cacheStorage.getString(cacheKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setEpisodeList(parsed);
        }
      } catch {
        // ignore corrupt cache
      }
    }
    const controller = new AbortController();
    setEpisodeLoading(true);
    setEpisodeError(null);
    void providerManager
      .getEpisodes({ url: episodesLink, providerValue, signal: controller.signal })
      .then((eps) => {
        if (!controller.signal.aborted) {
          const list = Array.isArray(eps) ? eps : [];
          setEpisodeList(list);
          if (list.length > 0) {
            cacheStorage.setString(cacheKey, JSON.stringify(list));
          }
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setEpisodeError(err instanceof Error ? err.message : String(err));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setEpisodeLoading(false);
      });
    return () => controller.abort();
  }, [episodesLink, providerValue]);

  const validEpisodes = useMemo(
    () =>
      Array.isArray(episodeList)
        ? episodeList.filter((e) => e && e.title && e.link)
        : [],
    [episodeList],
  );

  const validDirectLinks = useMemo(
    () =>
      Array.isArray(activeSeason?.directLinks)
        ? activeSeason!.directLinks!.filter((l) => l && l.title && l.link)
        : [],
    [activeSeason],
  );

  const hasEpisodes = validEpisodes.length > 0;
  const items = hasEpisodes ? validEpisodes : validDirectLinks;

  const showSearchSort = items.length > 2 || searchText.trim().length > 0;

  const visible = useMemo(() => {
    let result = items;
    if (searchText.trim()) {
      const q = searchText.toLowerCase();
      result = result.filter((i) => i.title?.toLowerCase().includes(q));
    }
    return sortDesc ? [...result].reverse() : result;
  }, [items, searchText, sortDesc]);

  const handleSeasonChange = useCallback(
    (item: ProviderLink) => {
      setActiveSeason(item);
      cacheStorage.setString(cacheKey, JSON.stringify(item));
    },
    [cacheKey],
  );

  const handleDownload = useCallback(
    async (item: { link: string; title?: string }, streamType: string) => {
      if (downloadingLink) return;
      setDownloadingLink(item.link);
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout>;
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error('Stream request timed out'));
        }, 25000);
      });
      try {
        const streams = await Promise.race([
          providerManager.getStream({
            link: item.link,
            type: streamType,
            providerValue,
            isDownload: true,
            signal: controller.signal,
          }),
          timeout,
        ]);
        const stream = streams?.[0];
        if (!stream?.link) throw new Error('No stream available');
        const payload = {
          title: metaTitle || item.title || 'Untitled download',
          url: stream.link,
          posterUri: poster?.poster,
          background: poster?.background,
          synopsis,
          episodeName: item.title,
          seasonTitle: activeSeason?.title,
          provider: providerValue,
          infoUrl: item.link,
          sourceLink: (item as { sourceLink?: string }).sourceLink,
          headers: stream.headers as Record<string, string> | undefined,
          fileType: stream.type,
        };
        const stored = getStoredDownloadLocation();
        if (stored && (await validateDownloadLocationAccess(stored))) {
          enqueueDownload({ ...payload, downloadLocation: stored as any });
        } else {
          pendingDownloadRef.current = payload;
          setLocationDialogVisible(true);
        }
      } catch {
        // ignore download failure
      } finally {
        clearTimeout(timer!);
        setDownloadingLink(null);
      }
    },
    [downloadingLink, type, providerValue, enqueueDownload, metaTitle, synopsis, activeSeason, poster],
  );

  const handleSelectFolder = useCallback(async () => {
    if (selectingLocation) return;
    setSelectingLocation(true);
    try {
      const location = await selectDownloadLocation();
      if (!location) return;
      if (!(await validateDownloadLocationAccess(location))) return;
      storeDownloadLocation(location);
      const pending = pendingDownloadRef.current;
      if (pending) {
        enqueueDownload({ ...pending, downloadLocation: location as any });
      }
      pendingDownloadRef.current = null;
      setLocationDialogVisible(false);
    } finally {
      setSelectingLocation(false);
    }
  }, [selectingLocation, enqueueDownload]);

  const handleCancelLocation = useCallback(() => {
    if (selectingLocation) return;
    pendingDownloadRef.current = null;
    setLocationDialogVisible(false);
  }, [selectingLocation]);

  const activeTitle = activeSeason?.title || 'Select Season';

  if (!linkList || linkList.length === 0) {
    return null;
  }

  return (
    <View style={styles.root}>
      {linkList.length >= 1 ? (
        <View style={{ width: '100%', marginBottom: 8 }}>
          <Host matchContents={{ vertical: true }} style={{ width: '100%', minHeight: 56 }}>
            <ExposedDropdownMenuBox
              expanded={pickerVisible}
              onExpandedChange={(next) => setPickerVisible(next)}>
              <TextField
                readOnly
                singleLine
                modifiers={[menuAnchor(), fillMaxWidth()]}
                shape={Shape.RoundedCorner({
                  cornerRadii: { topStart: 16, topEnd: 16, bottomStart: 16, bottomEnd: 16 },
                })}
                textStyle={{ fontSize: 14, color: CONTROL_TEXT }}
                colors={{
                  focusedContainerColor: CARD_BG,
                  unfocusedContainerColor: CARD_BG,
                  focusedTextColor: CONTROL_TEXT,
                  unfocusedTextColor: CONTROL_TEXT,
                  focusedIndicatorColor: '#C4C4C4',
                  unfocusedIndicatorColor: OUTLINE,
                  focusedPlaceholderColor: CONTROL_TEXT,
                  unfocusedPlaceholderColor: CONTROL_TEXT,
                }}>
                <TextField.Placeholder>
                  <UiText color={CONTROL_TEXT} maxLines={1} overflow="ellipsis" softWrap={false}>
                    {activeTitle}
                  </UiText>
                </TextField.Placeholder>
                <TextField.TrailingIcon>
                  <RNHostView matchContents>
                    <View style={{ alignItems: 'center', height: 24, justifyContent: 'center', width: 24 }}>
                      <Ionicons
                        name={pickerVisible ? 'chevron-up' : 'chevron-down'}
                        size={22}
                        color="#C4C4C4"
                      />
                    </View>
                  </RNHostView>
                </TextField.TrailingIcon>
              </TextField>
              <ExposedDropdownMenu
                expanded={pickerVisible}
                containerColor={CARD_BG}
                modifiers={[clip(Shapes.RoundedCorner(16))]}
                onDismissRequest={() => setPickerVisible(false)}>
                {linkList.map((item, index) => {
                  const selected = activeSeason?.title === item.title;
                  return (
                    <React.Fragment key={`${item.title}_${index}`}>
                      {index > 0 ? (
                        <HorizontalDivider thickness={StyleSheet.hairlineWidth} color={OUTLINE} />
                      ) : null}
                      <DropdownMenuItem
                        elementColors={{ textColor: selected ? '#C4C4C4' : CONTROL_TEXT }}
                        onClick={() => {
                          handleSeasonChange(item);
                          setPickerVisible(false);
                        }}>
                        <DropdownMenuItem.Text>
                          <UiText
                            color={selected ? '#C4C4C4' : CONTROL_TEXT}
                            modifiers={[padding(0, 10, 0, 10)]}
                            maxLines={2}
                            overflow="ellipsis"
                            softWrap
                            style={{ fontWeight: selected ? '700' : '400' }}>
                            {item.title || 'Unknown'}
                          </UiText>
                        </DropdownMenuItem.Text>
                      </DropdownMenuItem>
                    </React.Fragment>
                  );
                })}
              </ExposedDropdownMenu>
            </ExposedDropdownMenuBox>
          </Host>
        </View>
      ) : null}

      {showSearchSort ? (
        <View style={styles.searchSortRow}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={22} color="#FFFFFF" style={{ marginLeft: 14 }} />
            <TextInput
              accessibilityLabel="Find episode"
              value={searchText}
              onChangeText={setSearchText}
              placeholder="Find episode"
              placeholderTextColor={CONTROL_TEXT_MUTED}
              selectionColor={accent.color}
              returnKeyType="search"
              style={[styles.searchInput, { color: CONTROL_TEXT }]}
            />
            {searchText.length > 0 ? (
              <Pressable onPress={() => setSearchText('')} hitSlop={8} style={{ paddingRight: 14 }}>
                <Ionicons name="close-circle" size={20} color={CONTROL_TEXT_MUTED} />
              </Pressable>
            ) : null}
          </View>
          <TVFocusable
            accessibilityRole="button"
            accessibilityLabel="Toggle sort order"
            onPress={() => setSortDesc((v) => !v)}
            borderRadius={10}
            focusBorderColor={accent.color}
            style={styles.sortBtn}>
            <Ionicons name={sortDesc ? 'arrow-down' : 'arrow-up'} size={24} color={CONTROL_TEXT} />
          </TVFocusable>
        </View>
      ) : null}

      {episodeLoading && !hasEpisodes && validDirectLinks.length === 0 ? (
        <View style={styles.loadingRow}>
          <Text style={{ color: CONTROL_TEXT_MUTED }}>Loading episodes...</Text>
        </View>
      ) : episodeError && !hasEpisodes ? (
        <Text style={[styles.empty, { color: '#FF6B6B' }]}>
          {episodeError || 'Failed to load episodes.'}
        </Text>
      ) : visible.length === 0 ? (
        <Text style={[styles.empty, { color: CONTROL_TEXT_MUTED }]}>No stream found</Text>
      ) : (
        <View style={styles.list}>
          {visible.map((item, index) => (
            <EpisodeCard
              key={`${item.link}_${index}`}
              title={item.title || `Episode ${index + 1}`}
              description={(item as any).description}
              image={(item as any).image}
              accent={accent.color}
              downloading={downloadingLink === item.link}
              onDownload={() =>
                handleDownload(
                  item,
                  hasEpisodes
                    ? 'episode'
                    : validDirectLinks.find((d) => d.link === item.link)?.type ||
                        type ||
                        'movie',
                )
              }
              onPress={() => {
                if (hasEpisodes) {
                  const list = sortDesc ? [...validEpisodes].reverse() : validEpisodes;
                  onPlayEpisode(item as EpisodeLink, list);
                } else {
                  const dl = validDirectLinks.find((d) => d.link === item.link);
                  onPlayDirect(item.link, dl?.type || type || 'movie', item.title);
                }
              }}
            />
          ))}
        </View>
      )}
      {locationDialogVisible ? (
        <View
          pointerEvents="box-none"
          style={{ left: 0, position: 'absolute', top: 0, zIndex: 1000 }}
        >
          <Host matchContents>
            <AlertDialog
              colors={{
                containerColor: '#1E1E1E',
                iconContentColor: '#FFFFFF',
                titleContentColor: '#F2F2F2',
                textContentColor: '#C4C4C4',
              }}
              onDismissRequest={handleCancelLocation}
            >
              <AlertDialog.Title>
                <RNHostView matchContents>
                  <View
                    style={{
                      alignItems: 'center',
                      flexDirection: 'row',
                      justifyContent: 'flex-start',
                      width: 280,
                    }}
                  >
                    <MaterialCommunityIcons
                      name="information-outline"
                      size={28}
                      color="#FFFFFF"
                    />
                    <Text
                      style={{
                        color: '#F2F2F2',
                        flex: 1,
                        fontSize: 24,
                        fontWeight: '700',
                        marginLeft: 16,
                        textAlign: 'left',
                      }}
                    >
                      Select download location
                    </Text>
                  </View>
                </RNHostView>
              </AlertDialog.Title>
              <AlertDialog.Text>
                <RNHostView matchContents>
                  <Text
                    style={{
                      color: '#C4C4C4',
                      fontSize: 14,
                      lineHeight: 20,
                      width: 280,
                    }}
                  >
                    Choose the folder where Vega should save downloaded movies
                    and episodes. Android will open its folder picker after you
                    continue.
                  </Text>
                </RNHostView>
              </AlertDialog.Text>
              <AlertDialog.DismissButton>
                <TextButton
                  enabled={!selectingLocation}
                  onClick={handleCancelLocation}
                  colors={{ contentColor: '#C4C4C4' }}
                >
                  <ComposeText
                    color="#C4C4C4"
                    style={{ typography: 'labelLarge', fontWeight: '700' }}
                  >
                    Cancel
                  </ComposeText>
                </TextButton>
              </AlertDialog.DismissButton>
              <AlertDialog.ConfirmButton>
                <TextButton
                  enabled={!selectingLocation}
                  onClick={handleSelectFolder}
                  colors={{ contentColor: '#FFFFFF' }}
                >
                  <ComposeText
                    color="#FFFFFF"
                    style={{ typography: 'labelLarge', fontWeight: '700' }}
                  >
                    {selectingLocation ? 'Opening...' : 'Choose folder'}
                  </ComposeText>
                </TextButton>
              </AlertDialog.ConfirmButton>
            </AlertDialog>
          </Host>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { width: '100%' },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: OUTLINE,
    backgroundColor: CARD_BG,
    marginBottom: 8,
    minHeight: 76,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: 'center',
  },
  cardInner: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { borderRadius: 4, height: 56, width: 88, backgroundColor: CARD_BG },
  thumbFallback: { alignItems: 'center', justifyContent: 'center' },
  cardText: { flex: 1, minWidth: 0 },
  epTitle: { fontFamily: 'Inter_500Medium', fontSize: 16, lineHeight: 24, letterSpacing: 0.2 },
  epDesc: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 16, letterSpacing: 0.4, marginTop: 2 },
  playIcon: { marginLeft: 4 },
  downloadBtn: {
    height: 48,
    width: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  seasonSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: CARD_BG,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: OUTLINE,
    minHeight: 56,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  seasonText: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 14, marginRight: 8 },
  searchSortRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CARD_BG,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: OUTLINE,
    height: 48,
    marginRight: 10,
    overflow: 'hidden',
  },
  searchInput: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 16, paddingHorizontal: 10, paddingVertical: 0 },
  sortBtn: {
    height: 48,
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CARD_BG,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: OUTLINE,
  },
  loadingRow: { paddingVertical: 16, alignItems: 'center' },
  empty: { paddingVertical: 24, textAlign: 'center', fontFamily: 'Inter_700Bold', fontSize: 16 },
  list: { width: '100%', marginTop: 24 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  sheet: {
    width: '90%',
    maxWidth: 480,
    maxHeight: '80%',
    backgroundColor: '#1E1E1E',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  sheetTitle: { fontFamily: 'Inter_700Bold', fontSize: 18 },
  sheetItem: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetItemSelected: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  sheetItemText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 16, marginRight: 8 },
  dialogBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#1E1E1E',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  dialogTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 20,
    color: '#F2F2F2',
    marginBottom: 12,
  },
  dialogMessage: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: '#C4C4C4',
    marginBottom: 24,
  },
  dialogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  dialogButton: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  dialogButtonText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 14,
    color: '#F2F2F2',
  },
});
