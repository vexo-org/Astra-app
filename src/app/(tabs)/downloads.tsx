import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { DownloadsStackParamList } from '../../lib/navigation/navigationRef';
import { useState } from 'react';
import { FlatList, Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useApp, useTheme } from '../../context/AppContext';
import { AppScreen } from '../../components/common/AppScreen';
import { AppButton } from '../../components/common/AppButton';
import { ProgressBar } from '../../components/common/ProgressBar';
import { DownloadSheet } from '../../components/DownloadSheet';
import { TVFocusable } from '../../components/tv';
import { M3_TYPE, radii, spacing } from '../../theme';
import type { DownloadRecord } from '../../types';
import { formatBytes, formatSpeed } from '../../utils';
import { formatDownloadEta } from '../../lib/downloadLocation';
import { groupCompletedDownloads, groupSubtitle, type DownloadedMediaGroup } from '../../lib/downloadLibrary';

export default function DownloadsScreen() {
  const { colors, accent } = useTheme();
  const { data, pauseDownload, resumeDownload, cancelDownload, retryDownload, removeDownload } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<DownloadsStackParamList>>();
  const { width } = useWindowDimensions();
  const [sheetVisible, setSheetVisible] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const current = data.downloads.filter((entry) => entry.status !== 'completed');
  const groups = groupCompletedDownloads(data.downloads);
  const hasCards = groups.length > 0;
  const allCardIds = groups.map((group) => group.id);

  const itemSpacing = 10;
  const containerPadding = 12;
  const availableWidth = width - containerPadding * 2;
  const numColumns = Math.max(2, Math.floor((availableWidth + itemSpacing) / (100 + itemSpacing)));
  const itemWidth = (availableWidth - itemSpacing * (numColumns - 1)) / numColumns;

  const posterFor = (record: DownloadRecord): string | undefined => {
    if (record.posterUri) return record.posterUri;
    if (!record.mediaId) return undefined;
    return data.media.find((entry) => entry.id === record.mediaId)?.posterUri;
  };

  const toggleSelection = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const exitSelection = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  const selectAll = () => {
    setSelectedIds((prev) =>
      prev.size === groups.length ? new Set() : new Set(allCardIds),
    );
  };

  const invertSelection = () => {
    setSelectedIds((prev) => {
      const next = new Set<string>();
      for (const id of allCardIds) if (!prev.has(id)) next.add(id);
      return next;
    });
  };

  const isAllSelected = groups.length > 0 && selectedIds.size === groups.length;

  const removeSelected = () => {
    groups
      .filter((group) => selectedIds.has(group.id))
      .forEach((group) => group.items.forEach((item) => removeDownload(item.id)));
    exitSelection();
  };

  const renderCurrentRow = (record: DownloadRecord) => {
    const failed = record.status === 'failed';
    const tint = failed ? colors.danger : accent.color;
    const poster = posterFor(record);
    return (
      <View
        key={record.id}
        style={[styles.currentCard, { backgroundColor: colors.surfaceContainerHigh, borderColor: colors.border }]}>
        <View style={styles.currentTop}>
          <View style={[styles.thumb, { backgroundColor: colors.surfaceContainerHighest }]}>
            {poster ? (
              <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            ) : (
              <Ionicons name="film-outline" size={26} color={accent.color} />
            )}
          </View>
          <View style={styles.currentText}>
            <View style={styles.currentHeaderRow}>
              <View style={styles.currentTitleContainer}>
                <Text style={[styles.currentTitle, { color: colors.text }]} numberOfLines={2}>
                  {record.title}
                </Text>
              </View>
              <View style={styles.currentStatusRight}>
                <Text style={[styles.currentStatusText, { color: colors.textMuted }]}>
                  {record.status === 'queued' ? 'Queued' : record.status === 'active' ? 'Downloading' : record.status === 'paused' ? 'Paused' : record.status === 'completed' ? 'Completed' : record.status === 'failed' ? 'Failed' : record.status === 'cancelled' ? 'Cancelled' : ''}
                </Text>
              </View>
            </View>
            <View style={styles.currentProgress}>
              <ProgressBar progress={record.status === 'queued' ? 0 : record.progress} height={4} />
              <View style={styles.bytesRow}>
                <Text style={[styles.bytesTextLeft, { color: colors.textMuted }]} numberOfLines={1}>
                  {(record.bytesWritten || 0) > 0
                    ? `${formatBytes(record.bytesWritten)}${record.totalBytes ? ` / ${formatBytes(record.totalBytes)}` : ''}`
                    : record.url}
                </Text>
                {record.status === 'active' && record.speed && record.speed > 0 && record.totalBytes && record.totalBytes > 0 ? (
                  <Text style={[styles.speedTextRight, { color: colors.textMuted }]} numberOfLines={1}>
                    {formatSpeed(record.speed)} · {formatDownloadEta(record.totalBytes - (record.bytesWritten || 0), record.speed)}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        </View>

        {record.error ? (
          <Text style={[styles.errorText, { color: colors.danger, marginTop: 8 }]}>{record.error}</Text>
        ) : null}

        <View style={styles.currentActions}>
          {record.status === 'active' ? (
            <ActionButton label="Pause" icon="pause" color={accent.color} background={colors.surfaceContainerHighest} onPress={() => void pauseDownload(record.id)} />
          ) : null}
          {record.status === 'paused' ? (
            <ActionButton label="Resume" icon="play" color={accent.color} background={colors.surfaceContainerHighest} onPress={() => resumeDownload(record.id)} />
          ) : null}
          {failed || record.status === 'cancelled' ? (
            <ActionButton label="Retry" icon="refresh" color={accent.color} background={colors.surfaceContainerHighest} onPress={() => retryDownload(record.id)} />
          ) : null}
          {record.status === 'active' || record.status === 'paused' || record.status === 'queued' ? (
            <ActionButton label="Cancel" icon="close" color={colors.onErrorContainer} background={colors.errorContainer} onPress={() => cancelDownload(record.id)} />
          ) : (
            <ActionButton label="Remove" icon="trash-outline" color={colors.textMuted} onPress={() => removeDownload(record.id)} />
          )}
        </View>
      </View>
    );
  };

  const renderDownloadedCard = (group: DownloadedMediaGroup) => {
    const selected = selectedIds.has(group.id);
    const poster = group.posterUri;
    return (
      <TVFocusable
        key={group.id}
        style={{ width: itemWidth }}
        onLongPress={() => {
          setSelectionMode(true);
          toggleSelection(group.id);
        }}
        onPress={() => {
          if (selectionMode) toggleSelection(group.id);
          else navigation.navigate('DownloadedDetails', { groupId: group.id });
        }}
        borderRadius={radii.lg}
        focusBorderColor={accent.color}>
        <View
          style={[
            styles.poster,
            {
              backgroundColor: selected ? colors.primaryContainer : colors.surfaceContainerHigh,
              borderColor: selected ? accent.color : 'transparent',
              borderWidth: selected ? 2 : 0,
            },
          ]}>
          {poster ? (
            <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          ) : (
            <Ionicons name="play-circle" size={40} color={accent.color} />
          )}
          {selectionMode ? (
            <View
              style={[
                styles.selectionCircle,
                {
                  backgroundColor: selected ? accent.color : 'rgba(0,0,0,0.55)',
                  borderColor: selected ? accent.color : 'rgba(255,255,255,0.6)',
                },
              ]}>
              {selected ? <Ionicons name="checkmark" size={14} color="#08080F" /> : null}
            </View>
          ) : null}
        </View>
        <Text
          style={[M3_TYPE.labelMediumEmphasized, styles.cardTitle, { color: selected ? colors.onPrimaryContainer : colors.text }]}
          numberOfLines={1}>
          {group.title}
        </Text>
        <Text style={[M3_TYPE.labelSmall, styles.cardSubtitle, { color: selected ? colors.onPrimaryContainer : colors.textMuted }]} numberOfLines={1}>
          {groupSubtitle(group)}
        </Text>
      </TVFocusable>
    );
  };

  return (
    <AppScreen scroll={false} contentStyle={styles.flex}>
      <View style={styles.container}>
        {selectionMode ? (
          <View style={[styles.selectionToolbar, { backgroundColor: colors.surfaceContainerHigh, borderBottomColor: colors.border }]}>
            <View style={styles.row}>
              <TVFocusable accessibilityRole="button" accessibilityLabel="Exit selection" onPress={exitSelection} borderRadius={12} style={styles.iconBtn}>
                <Ionicons name="close" size={26} color={colors.text} />
              </TVFocusable>
              <Text style={[styles.selectionTitle, { color: colors.text }]}>{selectedIds.size} selected</Text>
            </View>
            <View style={styles.row}>
              <TVFocusable accessibilityRole="button" accessibilityLabel="Invert selection" onPress={invertSelection} borderRadius={12} style={styles.iconBtn}>
                <Ionicons name="swap-horizontal-outline" size={24} color={colors.textMuted} />
              </TVFocusable>
              <TVFocusable accessibilityRole="button" accessibilityLabel="Select all" onPress={selectAll} borderRadius={12} style={styles.iconBtn}>
                <Ionicons name="checkbox-outline" size={24} color={isAllSelected ? accent.color : colors.text} />
              </TVFocusable>
            </View>
          </View>
        ) : null}

        <FlatList
          data={groups}
          key={`downloads-${numColumns}`}
          keyExtractor={(item) => item.id}
          numColumns={numColumns}
          columnWrapperStyle={numColumns > 1 ? { gap: itemSpacing, justifyContent: 'flex-start' } : undefined}
          contentContainerStyle={{ paddingHorizontal: containerPadding, paddingBottom: selectionMode ? 120 : 60 }}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            selectionMode ? undefined : (
              <View>
                <View style={styles.headerRow}>
                  <Text style={[M3_TYPE.headlineLarge, styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
                    Downloads
                  </Text>
                  <View style={styles.row}>
                    {hasCards ? (
                      <TVFocusable
                        accessibilityRole="button"
                        accessibilityLabel="Select items"
                        onPress={() => setSelectionMode(true)}
                        borderRadius={12}
                        style={[styles.selectBtn, { backgroundColor: colors.surfaceContainerHigh }]}>
                        <Ionicons name="checkbox-outline" size={18} color={accent.color} />
                        <Text style={[styles.selectBtnText, { color: accent.color }]}>Select</Text>
                      </TVFocusable>
                    ) : null}
                  </View>
                </View>

                {current.length > 0 ? (
                  <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                      <Text style={[M3_TYPE.titleLarge, { color: colors.text }]}>Current Downloads</Text>
                      <View style={[styles.countBadge, { backgroundColor: colors.secondaryContainer }]}>
                        <Text style={[M3_TYPE.labelMedium, { color: accent.color }]}>{current.length}</Text>
                      </View>
                    </View>
                    {current.map(renderCurrentRow)}
                  </View>
                ) : null}

                {groups.length > 0 ? (
                  <Text style={[M3_TYPE.titleLargeEmphasized, styles.downloadedTitle, { color: colors.text }]}>Downloaded</Text>
                ) : null}
              </View>
            )
          }
          ListEmptyComponent={
            data.downloads.length === 0 && !selectionMode ? (
              <View style={styles.emptyWrap}>
                <Ionicons name="download-outline" size={72} color={colors.textMuted} />
                <Text style={[M3_TYPE.bodyLarge, styles.emptyMsg, { color: colors.textMuted }]}>
                  Your downloaded library is empty
                </Text>
                <AppButton label="Explore Content" icon="compass-outline" onPress={() => (navigation as any).navigate('TabStack', { screen: 'HomeStack' })} />
              </View>
            ) : undefined
          }
          renderItem={({ item }) => renderDownloadedCard(item)}
        />
      </View>

      {selectionMode ? (
        <View style={[styles.bottomBarWrap, { bottom: 24 }]}>
          <View style={[styles.bottomBar, { backgroundColor: colors.surfaceContainerHighest, borderColor: colors.border }]}>
            <View style={styles.row}>
              <TVFocusable accessibilityRole="button" accessibilityLabel="Select all" onPress={selectAll} borderRadius={12} style={styles.iconBtn}>
                <Ionicons name="checkbox-outline" size={24} color={isAllSelected ? accent.color : colors.textMuted} />
              </TVFocusable>
              <TVFocusable accessibilityRole="button" accessibilityLabel="Invert selection" onPress={invertSelection} borderRadius={12} style={styles.iconBtn}>
                <Ionicons name="swap-horizontal-outline" size={24} color={colors.textMuted} />
              </TVFocusable>
              <Text style={[styles.bottomCount, { color: colors.textMuted }]}>{selectedIds.size} selected</Text>
            </View>
            <TVFocusable
              accessibilityRole="button"
              accessibilityLabel="Remove selected items"
              disabled={selectedIds.size === 0}
              onPress={removeSelected}
              borderRadius={12}
              focusBorderColor={colors.danger}
              style={[
                styles.removeBtn,
                {
                  backgroundColor: selectedIds.size > 0 ? colors.danger : colors.surfaceContainerHigh,
                  opacity: selectedIds.size === 0 ? 0.45 : 1,
                },
              ]}>
              <Ionicons name="trash-outline" size={20} color={selectedIds.size > 0 ? '#08080F' : colors.textMuted} />
              <Text style={[styles.removeText, { color: selectedIds.size > 0 ? '#08080F' : colors.textMuted }]}>Remove</Text>
            </TVFocusable>
          </View>
        </View>
      ) : null}

      <DownloadSheet visible={sheetVisible} onClose={() => setSheetVisible(false)} />
    </AppScreen>
  );
}

function ActionButton({
  label,
  icon,
  color,
  background,
  onPress,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  background?: string;
  onPress: () => void;
}) {
  return (
    <TVFocusable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      borderRadius={10}
      focusBorderColor={color}
      style={[styles.actionBtn, { backgroundColor: background ?? 'transparent', borderWidth: background ? 0 : 1, borderColor: 'rgba(255,255,255,0.12)' }]}>
      <Ionicons name={icon} size={16} color={color} />
      <Text style={[M3_TYPE.labelLarge, { color }]}>{label}</Text>
    </TVFocusable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    marginTop: 8,
    marginBottom: 12,
  },
  headerTitle: { flex: 1, marginRight: 12 },
  selectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    borderRadius: 18,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  selectBtnText: { fontSize: 14, fontWeight: '600' },
  section: { paddingHorizontal: 12, marginBottom: 20 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  countBadge: { minWidth: 32, alignItems: 'center', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 },
  currentCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 10,
    marginBottom: 10,
  },
  currentTop: { flexDirection: 'row' },
  thumb: { width: 60, height: 88, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  currentText: { marginLeft: 10, flex: 1 },
  currentHeaderRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  currentTitleContainer: { flex: 1 },
  currentStatusRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  currentTitle: { flex: 1, fontSize: 16, lineHeight: 20, fontWeight: '600' },
  currentSubtitle: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  currentStatusText: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  currentProgress: { marginTop: 8 },
  bytesRow: { marginTop: 6, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bytesTextLeft: { fontSize: 12, lineHeight: 16 },
  speedTextRight: { fontSize: 12, lineHeight: 16 },
  currentActions: { marginTop: 8, flexDirection: 'row', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  errorText: { fontSize: 12, lineHeight: 16 },
  downloadedTitle: { paddingHorizontal: 18, marginBottom: 8, marginTop: 4 },
  poster: {
    aspectRatio: 2 / 3,
    borderRadius: radii.lg,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { marginTop: 7 },
  cardSubtitle: { marginTop: 1 },
  selectionCircle: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: { alignItems: 'center', justifyContent: 'center', marginTop: 84, marginBottom: 48, paddingHorizontal: 24 },
  emptyMsg: { fontSize: 16, marginTop: 16, marginBottom: 24, textAlign: 'center' },
  selectionToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  selectionTitle: { fontSize: 22, lineHeight: 28, fontWeight: '600' },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  bottomBarWrap: { position: 'absolute', left: 16, right: 16 },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },
  bottomCount: { fontSize: 14, fontWeight: '500' },
  removeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  removeText: { fontSize: 14, fontWeight: '700' },
});