import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useApp, useTheme } from '../context/AppContext';
import { radii, spacing } from '../theme';
import { pickVideoFile } from '../services/media';
import { AppButton } from './common/AppButton';

interface AddMediaSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function AddMediaSheet({ visible, onClose }: AddMediaSheetProps) {
  const { colors, accent } = useTheme();
  const { importMedia, addUrlMedia } = useApp();
  const [mode, setMode] = useState<'local' | 'url'>('local');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setTitle('');
    setUrl('');
    setBusy(false);
  };

  const close = () => {
    reset();
    onClose();
  };

  const pick = async () => {
    try {
      setBusy(true);
      const result = await pickVideoFile();
      if (result.canceled || !result.assets?.[0]) {
        setBusy(false);
        return;
      }
      const asset = result.assets[0];
      await importMedia(asset.name, asset.uri);
      close();
    } catch (error) {
      setBusy(false);
      Alert.alert('Import failed', error instanceof Error ? error.message : 'Unable to import the selected video.');
    }
  };

  const addUrl = () => {
    if (!title.trim() || !url.trim()) {
      Alert.alert('Missing details', 'Enter a title and a direct video URL.');
      return;
    }
    try {
      addUrlMedia({ title, url, kind: 'video' });
      close();
    } catch (error) {
      Alert.alert('Add failed', error instanceof Error ? error.message : 'Unable to add this URL.');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={close} />
      <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />
        <Text style={[styles.title, { color: colors.text }]}>Add media</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Import a local video or play a direct stream URL.
        </Text>

        <View style={[styles.tabs, { backgroundColor: colors.input }]}>
          <Pressable
            onPress={() => setMode('local')}
            style={[styles.tab, mode === 'local' && { backgroundColor: accent.color }]}>
            <Ionicons name="film-outline" size={18} color={mode === 'local' ? '#08080F' : colors.textMuted} />
            <Text style={[styles.tabLabel, { color: mode === 'local' ? '#08080F' : colors.textMuted }]}>Local file</Text>
          </Pressable>
          <Pressable
            onPress={() => setMode('url')}
            style={[styles.tab, mode === 'url' && { backgroundColor: accent.color }]}>
            <Ionicons name="link-outline" size={18} color={mode === 'url' ? '#08080F' : colors.textMuted} />
            <Text style={[styles.tabLabel, { color: mode === 'url' ? '#08080F' : colors.textMuted }]}>Stream URL</Text>
          </Pressable>
        </View>

        {mode === 'url' ? (
          <View style={styles.form}>
            <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Title</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Open movie"
              placeholderTextColor={colors.textFaint}
              style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.text }]}
            />
            <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Video URL</Text>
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
            <AppButton label="Add stream" icon="add" onPress={addUrl} style={styles.primaryButton} />
          </View>
        ) : (
          <View style={styles.localArea}>
            <View style={[styles.localIcon, { backgroundColor: accent.soft }]}>
              <Ionicons name="cloud-upload-outline" size={30} color={accent.color} />
            </View>
            <Text style={[styles.localTitle, { color: colors.text }]}>Import from your device</Text>
            <Text style={[styles.localMessage, { color: colors.textMuted }]}>
              ASTRA copies the selected video into its private library so playback stays stable.
            </Text>
            <AppButton
              label={busy ? 'Importing…' : 'Choose video'}
              icon="folder-open-outline"
              onPress={() => void pick()}
              disabled={busy}
              style={styles.primaryButton}
            />
          </View>
        )}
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
  subtitle: { fontSize: 14, lineHeight: 20, marginTop: 4 },
  tabs: { flexDirection: 'row', padding: 4, borderRadius: radii.pill, marginTop: spacing.lg },
  tab: {
    flex: 1,
    height: 42,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tabLabel: { fontSize: 13, fontWeight: '800' },
  form: { marginTop: spacing.lg },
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
  localArea: { alignItems: 'center', paddingVertical: spacing.lg },
  localIcon: { width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  localTitle: { fontSize: 17, fontWeight: '800', marginTop: spacing.md },
  localMessage: { fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 4, marginBottom: spacing.lg },
});