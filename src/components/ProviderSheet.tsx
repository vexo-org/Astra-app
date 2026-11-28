import { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useApp, useTheme } from '../context/AppContext';
import { radii, spacing } from '../theme';
import { AppButton } from './common/AppButton';

interface ProviderSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function ProviderSheet({ visible, onClose }: ProviderSheetProps) {
  const { colors } = useTheme();
  const { addProvider } = useApp();
  const [name, setName] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [description, setDescription] = useState('');

  const close = () => {
    setName('');
    setBaseUrl('');
    setDescription('');
    onClose();
  };

  const submit = () => {
    if (!name.trim() || !baseUrl.trim()) {
      Alert.alert('Missing details', 'Provider name and base URL are required.');
      return;
    }
    addProvider({
      name: name.trim(),
      baseUrl: baseUrl.trim(),
      description: description.trim() || undefined,
      enabled: true,
    });
    close();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={close} />
      <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />
        <Text style={[styles.title, { color: colors.text }]}>Add provider</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Register a source endpoint that your own compatible content modules can use.
        </Text>
        <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Provider name"
          placeholderTextColor={colors.textFaint}
          style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.text }]}
        />
        <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Base URL</Text>
        <TextInput
          value={baseUrl}
          onChangeText={setBaseUrl}
          placeholder="https://example.com/api"
          placeholderTextColor={colors.textFaint}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.text }]}
        />
        <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Description (optional)</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="What this source provides"
          placeholderTextColor={colors.textFaint}
          multiline
          style={[
            styles.input,
            styles.textArea,
            { backgroundColor: colors.input, borderColor: colors.border, color: colors.text },
          ]}
        />
        <AppButton label="Save provider" icon="server-outline" onPress={submit} style={styles.primaryButton} />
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
  textArea: { minHeight: 74, textAlignVertical: 'top', paddingTop: 12 },
  primaryButton: { marginTop: spacing.sm },
  cancelButton: { marginTop: spacing.sm },
});