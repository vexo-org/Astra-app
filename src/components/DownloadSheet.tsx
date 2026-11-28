import { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useApp, useTheme } from '../context/AppContext';
import { radii, spacing } from '../theme';
import { AppButton } from './common/AppButton';

interface DownloadSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function DownloadSheet({ visible, onClose }: DownloadSheetProps) {
  const { colors } = useTheme();
  const { enqueueDownload } = useApp();
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');

  const close = () => {
    setTitle('');
    setUrl('');
    onClose();
  };

  const submit = () => {
    if (!title.trim() || !url.trim()) {
      Alert.alert('Missing details', 'Enter a title and a direct media URL.');
      return;
    }
    enqueueDownload({ title, url });
    close();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={close} />
      <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />
        <Text style={[styles.title, { color: colors.text }]}>New download</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Add a direct HTTP media URL to the download queue.
        </Text>
        <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Title</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Download title"
          placeholderTextColor={colors.textFaint}
          style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.text }]}
        />
        <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>URL</Text>
        <TextInput
          value={url}
          onChangeText={setUrl}
          placeholder="https://example.com/video.mp4"
          placeholderTextColor={colors.textFaint}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.text }]}
        />
        <AppButton label="Queue download" icon="download-outline" onPress={submit} style={styles.primaryButton} />
        <AppButton label="Cancel" variant="ghost" onPress={close} style={styles.cancelButton} />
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
  cancelButton: { marginTop: spacing.sm },
});