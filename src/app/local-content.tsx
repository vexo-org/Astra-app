import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { WatchListStackParamList } from '../lib/navigation/navigationRef';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp, useTheme } from '../context/AppContext';
import { AppScreen } from '../components/common/AppScreen';
import { pickLocalFolder } from '../services/media';
import { M3_TYPE, radii, spacing } from '../theme';

function ImportAction({
  label,
  primary,
  disabled,
  onPress,
}: {
  label: string;
  primary?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors, accent } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.action,
        {
          backgroundColor: primary ? accent.color : colors.surfaceContainerHigh,
          opacity: disabled ? 0.5 : 1,
        },
      ]}>
      <Text style={[M3_TYPE.labelLarge, { color: primary ? '#08080F' : accent.color }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function LocalContentScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<WatchListStackParamList>>();
  const { colors, accent } = useTheme();
  const { importFolder } = useApp();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const scan = async () => {
    if (busy) return;
    setError('');
    setBusy('Choose a folder');
    try {
      const folder = await pickLocalFolder();
      if (!folder) {
        setBusy('');
        return;
      }
      setBusy(`Scanning ${folder.name}\u2026`);
      const items = await importFolder(folder.uri);
      setBusy('');
      if (items.length === 0) {
        setError('No supported video files found in this folder.');
        return;
      }
      navigation.goBack();
    } catch (cause) {
      setBusy('');
      setError(cause instanceof Error ? cause.message : 'Import failed');
    }
  };

  return (
    <AppScreen contentStyle={styles.content}>
      <View style={styles.headerRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => navigation.goBack()}
          style={[styles.backBtn, { backgroundColor: colors.surfaceContainerHigh }]}>
          <Ionicons name="arrow-back" size={20} color={accent.color} />
        </Pressable>
        <Text style={[M3_TYPE.headlineSmall, styles.headerTitle, { color: colors.text }]}>
          Import local content
        </Text>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <Text style={[M3_TYPE.bodyMedium, { color: colors.textMuted }]}>
          Add your movies and series to Library. Choose their artwork and a library
          category after selecting the folder.
        </Text>

        <View style={[styles.card, { backgroundColor: colors.surfaceContainer }]}>
          <Text style={[M3_TYPE.titleLarge, { color: colors.text }]}>One movie or series</Text>
          <Text style={[M3_TYPE.bodyMedium, { color: colors.textMuted }]}>
            Select its folder. Subfolders become seasons.
          </Text>
          <ImportAction label="Import folder" primary disabled={!!busy} onPress={() => void scan()} />
        </View>

        <View style={[styles.card, { backgroundColor: colors.surfaceContainer }]}>
          <Text style={[M3_TYPE.titleLarge, { color: colors.text }]}>Several movies or series</Text>
          <Text style={[M3_TYPE.bodyMedium, { color: colors.textMuted }]}>
            Select a parent folder. Review each title before importing.
          </Text>
          <ImportAction label="Bulk import" disabled={!!busy} onPress={() => void scan()} />
        </View>

        <View style={[styles.card, styles.guideCard, { backgroundColor: colors.surfaceContainer }]}>
          <Text style={[M3_TYPE.titleMedium, { color: colors.text }]}>
            How to arrange your folders
          </Text>
          <Text style={[M3_TYPE.bodyMedium, { color: colors.textMuted }]}>
            For one title, select the movie or series folder. For bulk import, select
            the parent folder containing a folder for each movie or series.
          </Text>
          <View style={[styles.codeBox, { backgroundColor: colors.surfaceContainerHigh }]}>
            <Text style={[styles.code, { color: colors.text }]}>
              {'Media/  \u2190 Bulk import\n  Movie/\n    Movie.mp4\n  Series/  \u2190 Import folder\n    Bonus.mkv\n    Season 1/\n      S01E01.mkv\n      S01E02.mkv\n    Season 2/\n      S02E01.mkv'}
            </Text>
          </View>
          <Text style={[M3_TYPE.bodyMedium, { color: colors.textMuted }]}>
            Subfolder names appear in the season dropdown. Files directly inside a
            title folder appear under Default. Nested folders are included too.
          </Text>
          <Text style={[M3_TYPE.bodyMedium, { color: colors.textMuted }]}>
            Use episode names like S01E01 or 1x01 to match episode metadata. Files
            that cannot be matched keep their original names. IMDb matching is
            optional.
          </Text>
        </View>

        {!!busy && (
          <View style={styles.busyRow}>
            <ActivityIndicator color={accent.color} />
            <Text style={[M3_TYPE.bodyMedium, { color: colors.text }]}>{busy}</Text>
          </View>
        )}
        {!!error && (
          <Text accessibilityRole="alert" style={[M3_TYPE.bodyMedium, { color: colors.error }]}>
            {error}
          </Text>
        )}
      </ScrollView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28 },
  flex: { flex: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  backBtn: { width: 40, height: 40, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1 },
  scrollContent: { gap: spacing.xl, paddingBottom: 12 },
  card: { borderRadius: radii.xl, padding: 20, gap: spacing.md },
  guideCard: { borderRadius: radii.lg, gap: spacing.md },
  action: {
    minHeight: 48,
    borderRadius: radii.lg,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
  },
  codeBox: { borderRadius: radii.md, padding: 16 },
  code: {
    fontFamily: 'monospace',
    lineHeight: 22,
    fontSize: 13,
  },
  busyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});