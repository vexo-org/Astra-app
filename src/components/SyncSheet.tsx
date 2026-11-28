import { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useApp, useTheme } from '../context/AppContext';
import { radii, spacing } from '../theme';
import { AppButton } from './common/AppButton';
import { exportToWebDAV, importFromWebDAV } from '../services/cloudSync';

interface SyncSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function SyncSheet({ visible, onClose }: SyncSheetProps) {
  const { colors } = useTheme();
  const { exportBackup, importBackup } = useApp();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const close = () => {
    setUrl('');
    onClose();
  };

  const exportJson = async () => {
    if (!url.trim()) {
      Alert.alert('Missing URL', 'Enter a WebDAV file URL.');
      return;
    }
    setBusy(true);
    try {
      const json = exportBackup();
      await exportToWebDAV(url.trim(), json);
      Alert.alert('Synced', 'Backup uploaded to WebDAV.');
      close();
    } catch (error) {
      Alert.alert('Sync failed', error instanceof Error ? error.message : 'Unknown error.');
    } finally {
      setBusy(false);
    }
  };

  const importJson = async () => {
    if (!url.trim()) {
      Alert.alert('Missing URL', 'Enter a WebDAV file URL.');
      return;
    }
    setBusy(true);
    try {
      const json = await importFromWebDAV(url.trim());
      await importBackup(json);
      Alert.alert('Imported', 'Backup restored from WebDAV.');
      close();
    } catch (error) {
      Alert.alert('Sync failed', error instanceof Error ? error.message : 'Unknown error.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={close} />
      <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />
        <Text style={[styles.title, { color: colors.text }]}>WebDAV Sync</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Upload or download your ASTRA JSON backup to a WebDAV endpoint.
        </Text>
        <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>WebDAV file URL</Text>
        <TextInput
          value={url}
          onChangeText={setUrl}
          placeholder="https://dav.example.com/astra.json"
          placeholderTextColor={colors.textFaint}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.text }]}
        />
        <AppButton label={busy ? 'Working…' : 'Export backup'} icon="cloud-upload-outline" onPress={exportJson} style={styles.primaryButton} />
        <AppButton label={busy ? 'Working…' : 'Import backup'} icon="cloud-download-outline" variant="secondary" onPress={importJson} style={styles.secondaryButton} />
        <AppButton label="Close" variant="ghost" onPress={close} style={styles.cancelButton} />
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
  fieldLabel: { fontSize: 12, fontWeight: '800', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.6 },
  input: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: spacing.md,
  },
  primaryButton: { marginTop: spacing.sm },
  secondaryButton: { marginTop: spacing.sm },
  cancelButton: { marginTop: spacing.sm },
});