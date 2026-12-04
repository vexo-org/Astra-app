import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { SettingsStackParamList } from '../../lib/navigation/navigationRef';
import { useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';
import { useApp, useTheme } from '../../context/AppContext';
import { AppScreen } from '../../components/common/AppScreen';
import { AppButton } from '../../components/common/AppButton';
import { SettingsGroup } from '../../components/SettingsGroup';
import { SettingRow } from '../../components/SettingRow';
import { ProviderSheet } from '../../components/ProviderSheet';
import { BackupSheet } from '../../components/BackupSheet';
import { TVFocusable } from '../../components/tv';
import { SyncSheet } from '../../components/SyncSheet';
import { M3_TYPE, spacing } from '../../theme';

export default function DataSettings() {
  const navigation = useNavigation<NativeStackNavigationProp<SettingsStackParamList>>();
  const { colors, accent } = useTheme();
  const { data, resetAll, removeProvider, toggleProvider, clearProgress, clearContinueWatching } = useApp();
  const [providerVisible, setProviderVisible] = useState(false);
  const [backupVisible, setBackupVisible] = useState(false);
  const [syncVisible, setSyncVisible] = useState(false);

  const confirmReset = () => {
    Alert.alert('Erase all local data', 'This permanently removes all media metadata, progress, downloads, settings, and providers from this device. Downloaded files on disk are not deleted. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Erase everything', style: 'destructive', onPress: () => void resetAll() },
    ]);
  };

  const clearWatchProgress = () => {
    Alert.alert('Clear watch progress?', 'This resets playback progress for all episodes and videos on this device. Watchlist, downloads, and providers are not cleared.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: () => {
          const ids = data.continueWatching.map((entry) => entry.id);
          if (ids.length > 0) clearContinueWatching(ids);
          for (const mediaId of Object.keys(data.progress)) clearProgress(mediaId);
        },
      },
    ]);
  };

  return (
    <AppScreen>
      <View style={styles.header}>
        <TVFocusable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => navigation.goBack()}
          borderRadius={22}
          style={styles.backButton}>
          <Ionicons name="arrow-back" size={28} color={colors.text} />
        </TVFocusable>
        <Text style={[M3_TYPE.headlineLargeEmphasized, { color: colors.text }]}>Data management</Text>
      </View>
      <Text style={[M3_TYPE.bodyLarge, { color: colors.textMuted, marginBottom: spacing.xl }]}>
        Backups, cache, watch progress, and sync
      </Text>

      <SettingsGroup title="Providers" description="Register custom source URLs.">
        {data.providers.length === 0 ? (
          <View style={styles.empty}>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No custom sources</Text>
            <Text style={[styles.emptyMsg, { color: colors.textMuted }]}>
              Add a direct source URL to register a custom provider.
            </Text>
          </View>
        ) : (
          data.providers.map((provider) => (
            <View key={provider.id} style={[styles.providerRow, { borderColor: colors.border }]}>
              <View style={[styles.providerIcon, { backgroundColor: accent.soft }]}>
                <Ionicons name="server-outline" size={18} color={accent.color} />
              </View>
              <View style={styles.providerText}>
                <Text style={[styles.providerName, { color: colors.text }]}>{provider.name}</Text>
                <Text style={[styles.providerUrl, { color: colors.textMuted }]} numberOfLines={1}>
                  {provider.baseUrl}
                </Text>
              </View>
              <Switch
                value={provider.enabled}
                onValueChange={() => toggleProvider(provider.id)}
                trackColor={{ false: colors.borderStrong, true: accent.soft }}
                thumbColor={provider.enabled ? accent.color : colors.textFaint}
              />
              <TVFocusable
                accessibilityRole="button"
                accessibilityLabel={`Delete ${provider.name}`}
                onPress={() =>
                  Alert.alert('Delete provider', `Remove ${provider.name} from ASTRA?`, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => removeProvider(provider.id) },
                  ])
                }
                borderRadius={10}
                focusBorderColor={colors.danger}
                style={styles.deleteButton}>
                <Ionicons name="trash-outline" size={19} color={colors.textMuted} />
              </TVFocusable>
            </View>
          ))
        )}
        <View style={[styles.groupAction, { borderTopColor: colors.border }]}>
          <AppButton label="Add source URL" icon="add" variant="ghost" compact onPress={() => setProviderVisible(true)} />
        </View>
      </SettingsGroup>

      <SettingsGroup title="Sync">
        <SettingRow
          title="WebDAV sync"
          description="Sync your ASTRA backup to a WebDAV endpoint."
          onPress={() => setSyncVisible(true)}
          divider={false}
        />
      </SettingsGroup>

      <SettingsGroup title="Watch progress">
        <SettingRow
          title="Clear watch progress"
          description="Reset playback progress for all episodes and videos."
          icon="time-outline"
          onPress={clearWatchProgress}
          divider={false}
        />
      </SettingsGroup>

      <SettingsGroup title="Backup & cache">
        <SettingRow
          title="Backup & restore"
          description="Export or import your ASTRA JSON snapshot."
          icon="cloud-upload-outline"
          onPress={() => setBackupVisible(true)}
        />
        <SettingRow
          title="Erase all local data"
          description="Erase all local data from this device."
          icon="trash-bin-outline"
          titleColor={colors.danger}
          onPress={confirmReset}
          divider={false}
        />
      </SettingsGroup>

      <ProviderSheet visible={providerVisible} onClose={() => setProviderVisible(false)} />
      <BackupSheet visible={backupVisible} onClose={() => setBackupVisible(false)} />
      <SyncSheet visible={syncVisible} onClose={() => setSyncVisible(false)} />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    marginBottom: spacing.xl,
  },
  backButton: {
    alignItems: 'center',
    height: 44,
    justifyContent: 'center',
    marginRight: spacing.sm,
    width: 44,
  },
  empty: { padding: 12 },
  emptyTitle: { fontSize: 14, fontWeight: '700' },
  emptyMsg: { fontSize: 12, lineHeight: 17, marginTop: 2 },
  providerRow: {
    minHeight: 64,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  providerIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  providerText: { flex: 1 },
  providerName: { fontSize: 14, fontWeight: '700' },
  providerUrl: { fontSize: 11, fontWeight: '600', marginTop: 1 },
  deleteButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  groupAction: { borderTopWidth: 1, paddingHorizontal: 12, alignItems: 'flex-start' },
});