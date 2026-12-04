import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppScreen } from '../components/common/AppScreen';
import { AppButton } from '../components/common/AppButton';
import DropdownField from '../components/ui/DropdownField';
import { TVFocusable } from '../components/tv';
import { useApp, useTheme } from '../context/AppContext';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { DownloadsStackParamList } from '../lib/navigation/navigationRef';
import {
  getDownloadSeasonTitle,
  groupCompletedDownloads,
  openDownloadRecord,
  sortDownloadedEpisodes,
} from '../lib/downloadLibrary';
import { M3_TYPE, radii } from '../theme';
import type { DownloadRecord } from '../types';
import { formatBytes } from '../utils';

export default function DownloadedDetailsScreen() {
  const { colors, accent } = useTheme();
  const { data, removeDownload } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<DownloadsStackParamList>>();
  const params = (useRoute().params ?? {}) as { groupId?: string };
  const insets = useSafeAreaInsets();

  const group = useMemo(
    () =>
      groupCompletedDownloads(data.downloads).find(
        (entry) => entry.id === params.groupId,
      ),
    [data.downloads, params.groupId],
  );

  const [searchText, setSearchText] = useState('');
  const [sortDesc, setSortDesc] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const seasons = useMemo(
    () => [...new Set((group?.items || []).map(getDownloadSeasonTitle))],
    [group],
  );
  const seasonOptions = useMemo(
    () => seasons.map((title) => ({ id: title, name: title })),
    [seasons],
  );
  const [selectedSeason, setSelectedSeason] = useState<string | undefined>(
    seasons[0],
  );

  useEffect(() => {
    if (!selectedSeason || !seasons.includes(selectedSeason)) {
      setSelectedSeason(seasons[0]);
    }
  }, [seasons, selectedSeason]);

  const exitSelection = () => {
    setSelecting(false);
    setSelectedIds(new Set());
  };

  const toggleSelection = (id: string) =>
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const items = useMemo(() => {
    if (!group) return [] as DownloadRecord[];
    let list = group.items.filter(
      (item) => getDownloadSeasonTitle(item) === selectedSeason,
    );
    const query = searchText.trim().toLowerCase();
    if (query) {
      list = list.filter((item) =>
        (item.episodeName || item.title || '').toLowerCase().includes(query),
      );
    }
    list = sortDownloadedEpisodes(list);
    if (sortDesc) list.reverse();
    return list;
  }, [group, selectedSeason, searchText, sortDesc]);

  const totalBytes = useMemo(
    () => (group?.items || []).reduce((sum, item) => sum + (item.totalBytes || 0), 0),
    [group],
  );

  const confirmDelete = (targets: DownloadRecord[]) => {
    if (!targets.length) return;
    const label =
      targets.length > 1
        ? `${targets.length} downloads`
        : `"${targets[0].title}"`;
    Alert.alert(
      targets.length > 1 ? `Delete ${targets.length} downloads?` : 'Delete download?',
      `Remove ${label} from this device?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            targets.forEach((record) => removeDownload(record.id));
            exitSelection();
          },
        },
      ],
    );
  };

  const allSelected =
    items.length > 0 && items.every((item) => selectedIds.has(item.id));

  const selectAll = () =>
    setSelectedIds((current) => {
      const next = new Set(current);
      items.forEach((item) => {
        if (allSelected) next.delete(item.id);
        else next.add(item.id);
      });
      return next;
    });

  const invertSelection = () =>
    setSelectedIds((current) => {
      const next = new Set(current);
      items.forEach((item) => {
        if (next.has(item.id)) next.delete(item.id);
        else next.add(item.id);
      });
      return next;
    });

  const backgroundImage = group?.background || group?.posterUri;

  const renderRow = (record: DownloadRecord) => {
    const selected = selectedIds.has(record.id);
    return (
      <View
        key={record.id}
        style={[
          styles.row,
          {
            backgroundColor: selected ? accent.soft : colors.surfaceContainerHigh,
            borderColor: selected ? accent.color : colors.border,
          },
        ]}>
        <TVFocusable
          accessibilityRole="button"
          accessibilityLabel={`Play ${record.title}`}
          onPress={() => {
            if (selecting) toggleSelection(record.id);
            else void openDownloadRecord(record);
          }}
          onLongPress={() => {
            setSelecting(true);
            toggleSelection(record.id);
          }}
          borderRadius={14}
          focusBorderColor={accent.color}
          style={styles.rowInner}>
          <View
            style={[
              styles.rowThumb,
              { backgroundColor: colors.surfaceContainerHighest },
            ]}>
            {record.posterUri ? (
              <Image
                source={{ uri: record.posterUri }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
            ) : (
              <Ionicons name="play-circle" size={30} color={accent.color} />
            )}
          </View>
          <View style={styles.rowText}>
            <Text
              style={[M3_TYPE.bodyLarge, { color: colors.text }]}
              numberOfLines={1}>
              {record.episodeName || record.title}
            </Text>
            <Text
              style={[M3_TYPE.bodySmall, { color: colors.textMuted }]}
              numberOfLines={1}>
              {record.totalBytes ? formatBytes(record.totalBytes) : 'Downloaded'}
            </Text>
          </View>
          {selecting ? (
            <Ionicons
              name={selected ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={selected ? accent.color : colors.textMuted}
            />
          ) : null}
        </TVFocusable>
        {!selecting ? (
          <TVFocusable
            accessibilityRole="button"
            accessibilityLabel={`Delete ${record.title}`}
            onPress={() => confirmDelete([record])}
            borderRadius={14}
            focusBorderColor={colors.danger}
            style={styles.deleteBtn}>
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
          </TVFocusable>
        ) : null}
      </View>
    );
  };

  return (
    <AppScreen scroll={false} contentStyle={{ flex: 1 }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: selecting ? 140 : 32 }}>
        {group ? (
          <>
            <View style={styles.hero}>
              {backgroundImage ? (
                <Image
                  source={{ uri: backgroundImage }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                />
              ) : (
                <View
                  style={[StyleSheet.absoluteFill, { backgroundColor: colors.surfaceContainerHighest }]}
                />
              )}
              <LinearGradient
                colors={['rgba(0,0,0,0.08)', 'rgba(0,0,0,0.18)', '#000000']}
                locations={[0, 0.55, 1]}
                style={StyleSheet.absoluteFill}
              />
              <TVFocusable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                onPress={() => (selecting ? exitSelection() : navigation.goBack())}
                borderRadius={18}
                focusBorderColor={accent.color}
                style={[styles.heroBack, { top: insets.top + 12 }]}>
                <Ionicons name="arrow-back" size={26} color={colors.text} />
              </TVFocusable>
              <View style={styles.heroText}>
                <Text
                  style={[M3_TYPE.headlineSmall, { color: colors.text }]}
                  numberOfLines={2}>
                  {group.title}
                </Text>
                <View style={styles.heroSubtitleRow}>
                  <MaterialCommunityIcons
                    name="download-circle-outline"
                    size={18}
                    color={accent.color}
                  />
                  <Text
                    style={[
                      M3_TYPE.labelLarge,
                      { color: colors.textMuted, marginLeft: 8 },
                    ]}>
                    {`${group.items.length} download${group.items.length === 1 ? '' : 's'}`}
                    {totalBytes > 0 ? `  ·  ${formatBytes(totalBytes)}` : ''}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.body}>
              {seasonOptions.length > 1 ? (
                <View style={styles.seasonPicker}>
                  <DropdownField
                    options={seasonOptions}
                    value={seasonOptions.find((option) => option.id === selectedSeason)}
                    onChange={(option) => setSelectedSeason(option.id)}
                    placeholder="Season"
                  />
                </View>
              ) : null}

              {group.synopsis ? (
                <View style={styles.synopsisBlock}>
                  <Text
                    style={[M3_TYPE.titleMedium, { color: colors.text, marginBottom: 6 }]}>
                    Synopsis
                  </Text>
                  <Text
                    style={[M3_TYPE.bodyMedium, { color: colors.textMuted, lineHeight: 22 }]}>
                    {group.synopsis}
                  </Text>
                </View>
              ) : null}

              {(group.items.length > 2 || searchText) && (
                <View style={styles.controlsRow}>
                  <View
                    style={[
                      styles.searchBox,
                      {
                        backgroundColor: colors.surfaceContainerHigh,
                        borderColor: colors.border,
                      },
                    ]}>
                    <Ionicons name="search-outline" size={18} color={colors.textMuted} />
                    <TextInput
                      value={searchText}
                      onChangeText={setSearchText}
                      placeholder="Search downloads"
                      placeholderTextColor={colors.textMuted}
                      selectionColor={accent.color}
                      returnKeyType="search"
                      style={[styles.searchInput, { color: colors.text }]}
                    />
                    {searchText.length > 0 ? (
                      <TVFocusable
                        accessibilityRole="button"
                        accessibilityLabel="Clear search"
                        onPress={() => setSearchText('')}
                        borderRadius={8}
                        style={styles.clearBtn}>
                        <Ionicons name="close" size={18} color={colors.textMuted} />
                      </TVFocusable>
                    ) : null}
                  </View>
                  <TVFocusable
                    accessibilityRole="button"
                    accessibilityLabel="Toggle sort order"
                    onPress={() => setSortDesc((value) => !value)}
                    borderRadius={12}
                    focusBorderColor={accent.color}
                    style={[
                      styles.sortBtn,
                      {
                        backgroundColor: colors.surfaceContainerHigh,
                        borderColor: colors.border,
                      },
                    ]}>
                    <Ionicons
                      name={sortDesc ? 'arrow-down-outline' : 'arrow-up-outline'}
                      size={20}
                      color={accent.color}
                    />
                  </TVFocusable>
                </View>
              )}

              <Text
                style={[M3_TYPE.titleMedium, { color: colors.text, marginBottom: 12 }]}>
                Ready to watch
              </Text>

              {items.length === 0 && searchText ? (
                <Text
                  style={[
                    M3_TYPE.bodyMedium,
                    { color: colors.textMuted, textAlign: 'center', marginVertical: 16 },
                  ]}>
                  {`No downloads found for "${searchText}"`}
                </Text>
              ) : null}

              {items.map(renderRow)}
            </View>
          </>
        ) : (
          <View style={styles.emptyWrap}>
            <Ionicons name="download-outline" size={56} color={colors.textMuted} />
            <Text
              style={[
                M3_TYPE.bodyLarge,
                { color: colors.textMuted, marginTop: 16, textAlign: 'center' },
              ]}>
              This downloaded title is no longer available.
            </Text>
            <AppButton
              label="Go back"
              icon="arrow-back"
              onPress={() => navigation.goBack()}
              style={{ marginTop: 20 }}
            />
          </View>
        )}
      </ScrollView>

      {selecting ? (
        <View
          style={[
            styles.selectionBar,
            {
              backgroundColor: colors.surfaceContainerHigh,
              borderTopColor: colors.border,
              paddingBottom: insets.bottom + 12,
            },
          ]}>
          <Text style={[M3_TYPE.labelLarge, { color: colors.text }]}>
            {selectedIds.size} selected
          </Text>
          <View style={styles.selectionActions}>
            <TVFocusable
              accessibilityRole="button"
              accessibilityLabel="Select all"
              onPress={selectAll}
              borderRadius={10}
              style={styles.selectionAction}>
              <Ionicons
                name={allSelected ? 'close' : 'checkmark-done-outline'}
                size={22}
                color={accent.color}
              />
            </TVFocusable>
            <TVFocusable
              accessibilityRole="button"
              accessibilityLabel="Invert selection"
              onPress={invertSelection}
              borderRadius={10}
              style={styles.selectionAction}>
              <Ionicons name="swap-horizontal-outline" size={22} color={accent.color} />
            </TVFocusable>
            <TVFocusable
              accessibilityRole="button"
              accessibilityLabel="Delete selected"
              onPress={() =>
                confirmDelete(group?.items.filter((item) => selectedIds.has(item.id)) || [])
              }
              borderRadius={10}
              style={styles.selectionAction}>
              <Ionicons name="trash-outline" size={22} color={colors.danger} />
            </TVFocusable>
            <TVFocusable
              accessibilityRole="button"
              accessibilityLabel="Done selecting"
              onPress={exitSelection}
              borderRadius={10}
              style={styles.selectionAction}>
              <Ionicons name="close" size={22} color={colors.textMuted} />
            </TVFocusable>
          </View>
        </View>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  hero: {
    height: 340,
    width: '100%',
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  heroBack: {
    position: 'absolute',
    left: 20,
    width: 48,
    height: 48,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(23,23,23,0.88)',
    zIndex: 10,
  },
  heroText: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 12,
    paddingHorizontal: 20,
  },
  heroSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  body: {
    backgroundColor: '#000000',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  seasonPicker: {
    marginBottom: 16,
  },
  synopsisBlock: {
    marginBottom: 20,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 20,
  },
  searchBox: {
    flex: 1,
    height: 48,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
  clearBtn: { padding: 4 },
  sortBtn: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingRight: 6,
    marginBottom: 8,
  },
  rowInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  rowThumb: {
    width: 64,
    height: 40,
    borderRadius: 8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1 },
  deleteBtn: {
    padding: 10,
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 80,
  },
  selectionBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  selectionActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  selectionAction: {
    padding: 8,
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});