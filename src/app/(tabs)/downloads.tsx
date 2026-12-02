import { Ionicons } from '@expo/vector-icons';
import { useRouter } from '../../lib/navigation/navShim';
import { useState } from 'react';
import { Alert, FlatList, Image, StyleSheet, Text, View } from 'react-native';
import { File } from 'expo-file-system';
import { useApp, useTheme } from '../../context/AppContext';
import { AppScreen } from '../../components/common/AppScreen';
import { AppButton } from '../../components/common/AppButton';
import { ProgressBar } from '../../components/common/ProgressBar';
import { DownloadSheet } from '../../components/DownloadSheet';
import { TVFocusable } from '../../components/tv';
import { M3_TYPE, radii, spacing } from '../../theme';
import type { DownloadRecord, DownloadStatus } from '../../types';
import { formatBytes, formatRelativeTime } from '../../utils';

const statusLabels: Record<DownloadStatus, string> = {
  queued: 'Queued',
  active: 'Downloading',
  paused: 'Paused',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

export default function DownloadsScreen() {
  const { colors, accent } = useTheme();
  const { data, pauseDownload, resumeDownload, cancelDownload, retryDownload, removeDownload } = useApp();
  const router = useRouter();
  const [sheetVisible, setSheetVisible] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const current = data.downloads.filter((entry) => entry.status !== 'completed');
  const completed = data.downloads.filter((entry) => entry.status === 'completed');
  const hasCards = completed.length > 0;

  const posterFor = (record: DownloadRecord): string | undefined => {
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
      prev.size === completed.length ? new Set() : new Set(completed.map((entry) => entry.id)),
    );
  };

  const invertSelection = () => {
    setSelectedIds((prev) => {
      const next = new Set<string>();
      for (const entry of completed) if (!prev.has(entry.id)) next.add(entry.id);
      return next;
    });
  };

  const isAllSelected = completed.length > 0 && selectedIds.size === completed.length;

  const removeSelected = () => {
    selectedIds.forEach((id) => removeDownload(id));
    exitSelection();
  };

  const openDownload = async (record: DownloadRecord) => {
    if (record.mediaId) {
      router.push({ pathname: '/details', params: { id: record.mediaId } });
      return;
    }
    if (!record.destinationUri) return;
    try {
      await File.preview(new File(record.destinationUri), { title: record.title || 'Downloaded media' });
    } catch (error) {
      Alert.alert('Cannot open file', error instanceof Error ? error.message : 'No app can preview this file.');
    }
  };

  const renderCurrentRow = (record: DownloadRecord) => {
    const failed = record.status === 'failed';
    const tint = failed ? colors.danger : accent.color;
    const poster = posterFor(record);
    const subtitle =
      record.status === 'queued'
        ? 'Queued'
        : record.bytesWritten
          ? `${formatBytes(record.bytesWritten)}${record.totalBytes ? ` / ${formatBytes(record.totalBytes)}` : ''}`
          : record.url;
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
            <View style={styles.currentTitleRow}>
              <Text style={[M3_TYPE.titleMedium, styles.currentTitle, { color: colors.text }]} numberOfLines={2}>
                {record.title}
              </Text>
              <Text style={[M3_TYPE.labelMedium, { color: failed ? colors.danger : colors.textMuted }]}>
                {statusLabels[record.status]}
              </Text>
            </View>
            <View style={styles.currentProgress}>
              <ProgressBar progress={record.status === 'queued' ? 0 : record.progress} height={4} />
              <View style={styles.bytesRow}>
                <Text style={[M3_TYPE.bodySmall, { color: colors.textMuted }]} numberOfLines={1}>
                  {subtitle}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {record.error ? (
          <Text style={[M3_TYPE.bodySmall, { color: colors.danger, marginTop: 8 }]}>{record.error}</Text>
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
            <ActionButton label="Cancel" icon="close" color={colors.onError} background={colors.danger} onPress={() => cancelDownload(record.id)} />
          ) : (
            <ActionButton label="Remove" icon="trash-outline" color={colors.textMuted} onPress={() => removeDownload(record.id)} />
          )}
        </View>
      </View>
    );
  };

  const renderDownloadedRow = (record: DownloadRecord) => {
    const selected = selectedIds.has(record.id);
    const poster = posterFor(record);
    return (
      <View
        key={record.id}
        style={[
          styles.downloadedRow,
          {
            backgroundColor: colors.surfaceContainerHigh,
            borderColor: selected && selectionMode ? accent.color : colors.border,
          },
        ]}>
        <TVFocusable
          accessibilityRole="button"
          accessibilityLabel={`${selectionMode ? 'Select' : 'Play'} ${record.title}`}
          onPress={() => {
            if (selectionMode) toggleSelection(record.id);
            else void openDownload(record);
          }}
          onLongPress={() => {
            setSelectionMode(true);
            toggleSelection(record.id);
          }}
          borderRadius={14}
          focusBorderColor={accent.color}
          style={styles.downloadedRowInner}>
          {selectionMode ? (
            <Ionicons
              name={selected ? 'checkbox' : 'ellipse-outline'}
              size={22}
              color={accent.color}
            />
          ) : null}
          <View style={[styles.rowThumb, { backgroundColor: colors.surfaceContainerHighest }]}>
            {poster ? (
              <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            ) : (
              <Ionicons name="film-outline" size={20} color={accent.color} />
            )}
          </View>
          <View style={styles.rowText}>
            <Text style={[M3_TYPE.bodyLarge, { color: colors.text }]} numberOfLines={1}>
              {record.title}
            </Text>
            <Text style={[M3_TYPE.bodySmall, { color: colors.textMuted }]} numberOfLines={1}>
              {record.totalBytes ? formatBytes(record.totalBytes) : formatRelativeTime(record.updatedAt)}
            </Text>
          </View>
        </TVFocusable>
        {!selectionMode ? (
          <TVFocusable
            accessibilityRole="button"
            accessibilityLabel={`Delete ${record.title}`}
            onPress={() => removeDownload(record.id)}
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
          data={completed}
          key="downloads-list"
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: selectionMode ? 120 : 60 }}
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
                        <Text style={[M3_TYPE.labelMedium, { color: colors.onSecondaryContainer }]}>{current.length}</Text>
                      </View>
                    </View>
                    {current.map(renderCurrentRow)}
                  </View>
                ) : null}

                {completed.length > 0 ? (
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
                <AppButton label="Explore Content" icon="compass-outline" onPress={() => router.push('/')} />
              </View>
            ) : undefined
          }
          renderItem={({ item }) => renderDownloadedRow(item)}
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
    padding: 12,
    marginBottom: 12,
  },
  currentTop: { flexDirection: 'row' },
  thumb: { width: 64, height: 96, borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  currentText: { marginLeft: 12, flex: 1 },
  currentTitleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  currentTitle: { flex: 1 },
  currentProgress: { marginTop: 12 },
  bytesRow: { marginTop: 6, flexDirection: 'row', justifyContent: 'space-between' },
  currentActions: { marginTop: 12, flexDirection: 'row', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  downloadedTitle: { paddingHorizontal: 18, marginBottom: 8, marginTop: 4 },
  downloadedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
    marginVertical: 6,
    minHeight: 76,
    borderRadius: 14,
    borderWidth: 1,
    paddingRight: 8,
  },
  downloadedRowInner: {
    flex: 1,
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  rowThumb: {
    width: 64,
    height: 48,
    borderRadius: 10,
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