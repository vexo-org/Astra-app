import { useState } from 'react';
import { Alert, Modal, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useApp, useTheme } from '../context/AppContext';
import { radii, spacing } from '../theme';
import { AppButton } from './common/AppButton';

interface BackupSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function BackupSheet({ visible, onClose }: BackupSheetProps) {
  const { colors } = useTheme();
  const { exportBackup, importBackup, data } = useApp();
  const [importText, setImportText] = useState('');
  const [busy, setBusy] = useState(false);

  const share = async () => {
    try {
      await Share.share({
        title: 'ASTRA backup',
        message: exportBackup(),
      });
    } catch (error) {
      Alert.alert('Export failed', error instanceof Error ? error.message : 'Unable to share backup.');
    }
  };

  const importBackupFile = async () => {
    if (!importText.trim()) {
      Alert.alert('Nothing to import', 'Paste a previously exported ASTRA JSON backup.');
      return;
    }
    try {
      setBusy(true);
      await importBackup(importText);
      setImportText('');
      Alert.alert('Backup restored', 'Your ASTRA data has been replaced with the imported backup.');
      onClose();
    } catch (error) {
      Alert.alert('Import failed', error instanceof Error ? error.message : 'Invalid backup data.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />
        <Text style={[styles.title, { color: colors.text }]}>Backup & restore</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          {data.media.length} media items · {data.downloads.length} downloads · {data.providers.length} providers
        </Text>

        <View style={[styles.actionRow, { backgroundColor: colors.input, borderColor: colors.border }]}>
          <View style={styles.actionText}>
            <Text style={[styles.actionTitle, { color: colors.text }]}>Export backup</Text>
            <Text style={[styles.actionMessage, { color: colors.textMuted }]}>
              Share a JSON snapshot of your library, settings, progress, and queue.
            </Text>
          </View>
          <AppButton label="Share" icon="share-outline" compact onPress={() => void share()} />
        </View>

        <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Import backup JSON</Text>
        <TextInput
          value={importText}
          onChangeText={setImportText}
          placeholder="Paste exported ASTRA backup JSON here"
          placeholderTextColor={colors.textFaint}
          multiline
          textAlignVertical="top"
          style={[
            styles.textArea,
            { backgroundColor: colors.input, borderColor: colors.border, color: colors.text },
          ]}
        />
        <AppButton
          label={busy ? 'Restoring…' : 'Restore backup'}
          icon="cloud-download-outline"
          variant="secondary"
          disabled={busy}
          onPress={() => void importBackupFile()}
          style={styles.primaryButton}
        />
        <AppButton label="Close" variant="ghost" onPress={onClose} style={styles.cancelButton} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderWidth: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: 30,
  },
  handle: { width: 42, height: 4, borderRadius: radii.pill, alignSelf: 'center', marginBottom: spacing.lg },
  title: { fontSize: 22, fontWeight: '900' },
  subtitle: { fontSize: 14, lineHeight: 20, marginTop: 4, marginBottom: spacing.lg },
  actionRow: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  actionText: { flex: 1 },
  actionTitle: { fontSize: 15, fontWeight: '800' },
  actionMessage: { fontSize: 12, lineHeight: 17, marginTop: 2 },
  fieldLabel: { fontSize: 12, fontWeight: '800', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.6 },
  textArea: {
    minHeight: 112,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 13,
    fontWeight: '600',
    textAlignVertical: 'top',
  },
  primaryButton: { marginTop: spacing.sm },
  cancelButton: { marginTop: spacing.sm },
});