import { Ionicons } from '@expo/vector-icons';
import { Alert, Image, StyleSheet, Text, View } from 'react-native';
import { AppScreen } from '../components/common/AppScreen';
import { AppButton } from '../components/common/AppButton';
import { TVFocusable } from '../components/tv';
import { useApp, useTheme } from '../context/AppContext';
import { useLocalSearchParams, useRouter } from '../lib/navigation/navShim';
import {
  groupCompletedDownloads,
  groupSubtitle,
  openDownloadRecord,
} from '../lib/downloadLibrary';
import { M3_TYPE, radii } from '../theme';
import type { DownloadRecord } from '../types';
import { formatBytes, formatRelativeTime } from '../utils';

export default function DownloadedDetailsScreen() {
  const { colors, accent } = useTheme();
  const { data, removeDownload } = useApp();
  const router = useRouter();
  const params = useLocalSearchParams<{ groupId?: string }>();

  const group = groupCompletedDownloads(data.downloads).find(
    (entry) => entry.id === params.groupId,
  );

  const renderRow = (record: DownloadRecord) => (
    <View
      key={record.id}
      style={[styles.row, { backgroundColor: colors.surfaceContainerHigh, borderColor: colors.border }]}>
      <TVFocusable
        accessibilityRole="button"
        accessibilityLabel={`Play ${record.title}`}
        onPress={() => void openDownloadRecord(record)}
        borderRadius={14}
        focusBorderColor={accent.color}
        style={styles.rowInner}>
        <View style={[styles.rowThumb, { backgroundColor: colors.surfaceContainerHighest }]}>
          {record.posterUri ? (
            <Image source={{ uri: record.posterUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          ) : (
            <Ionicons name="play-circle" size={30} color={accent.color} />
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
      <TVFocusable
        accessibilityRole="button"
        accessibilityLabel={`Delete ${record.title}`}
        onPress={() =>
          Alert.alert('Delete download', `Remove "${record.title}" from this device?`, [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => removeDownload(record.id) },
          ])
        }
        borderRadius={14}
        focusBorderColor={colors.danger}
        style={styles.deleteBtn}>
        <Ionicons name="trash-outline" size={20} color={colors.danger} />
      </TVFocusable>
    </View>
  );

  return (
    <AppScreen contentStyle={styles.content}>
      <View style={styles.topBar}>
        <TVFocusable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          borderRadius={20}
          style={styles.backBtn}>
          <Ionicons name="arrow-back" size={26} color={colors.text} />
        </TVFocusable>
      </View>

      {group ? (
        <View style={styles.hero}>
          <View style={[styles.heroPoster, { backgroundColor: colors.surfaceContainerHighest }]}>
            {group.posterUri ? (
              <Image source={{ uri: group.posterUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            ) : (
              <Ionicons name="film-outline" size={44} color={accent.color} />
            )}
          </View>
          <View style={styles.heroText}>
            <Text style={[M3_TYPE.headlineSmall, { color: colors.text }]} numberOfLines={2}>
              {group.title}
            </Text>
            <Text style={[M3_TYPE.labelLarge, { color: colors.textMuted, marginTop: 6 }]}>
              {groupSubtitle(group)}
            </Text>
          </View>
        </View>
      ) : null}

      <View style={styles.list}>
        {group?.items.map(renderRow)}
        {!group ? (
          <View style={styles.emptyWrap}>
            <Ionicons name="download-outline" size={56} color={colors.textMuted} />
            <Text style={[M3_TYPE.bodyLarge, { color: colors.textMuted, marginTop: 16 }]}>
              No downloads found
            </Text>
            <AppButton label="Back" icon="arrow-back" onPress={() => router.back()} />
          </View>
        ) : null}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 40, paddingTop: 8 },
  topBar: { flexDirection: 'row', marginBottom: 12 },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  hero: { flexDirection: 'row', marginBottom: 20, gap: 14 },
  heroPoster: {
    width: 96,
    height: 144,
    borderRadius: radii.lg,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroText: { flex: 1, justifyContent: 'center' },
  list: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingRight: 6,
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
  emptyWrap: { alignItems: 'center', justifyContent: 'center', marginTop: 60, paddingHorizontal: 24 },
});