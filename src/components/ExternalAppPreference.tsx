import { Ionicons } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../context/AppContext';
import {
  externalAppKey,
  getExternalApp,
  listExternalApps,
  type ExternalApp,
  type ExternalAppKind,
} from '../lib/externalApps';
import { mainStorage } from '../lib/storage/storageService';
import { TVFocusable } from './tv';
import { M3_TYPE, radii, spacing } from '../theme';

interface ExternalAppPreferenceProps {
  kind: ExternalAppKind;
}

// Vega parity (ExternalAppPreference): pick which external app handles a kind,
// or "Ask every time". The row shows the current choice; tapping opens a dialog
// listing "Ask every time" plus every installed app that can handle it.
export function ExternalAppPreference({ kind }: ExternalAppPreferenceProps) {
  const { colors } = useTheme();
  const [selected, setSelected] = useState(() => getExternalApp(kind));
  const [apps, setApps] = useState<ExternalApp[]>([]);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');

  const label = kind === 'player' ? 'External player' : 'External downloader';
  const choices = [{ packageName: 'ask', name: 'Ask every time' }, ...apps];
  const current = choices.find((app) => app.packageName === selected);

  const open = useCallback(() => {
    setVisible(true);
    setError('');
    listExternalApps(kind)
      .then(setApps)
      .catch(() => setError('Could not load installed apps.'));
  }, [kind]);

  const choose = useCallback(
    (packageName: string) => {
      mainStorage.setString(externalAppKey(kind), packageName);
      setSelected(packageName);
      setVisible(false);
    },
    [kind],
  );

  return (
    <>
      <TVFocusable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={open}
        borderRadius={16}
        style={styles.row}>
        <Text style={[M3_TYPE.titleMedium, { color: colors.text }]}>{label}</Text>
        <View style={styles.rowValue}>
          {current?.icon ? (
            <Image source={{ uri: current.icon }} style={styles.rowIcon} />
          ) : selected === 'ask' ? (
            <Ionicons name="apps" size={22} color={colors.textMuted} />
          ) : null}
          <Text style={[M3_TYPE.bodyMedium, { color: colors.textMuted }]}>
            {current?.name || selected}
          </Text>
        </View>
      </TVFocusable>
      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <Pressable style={styles.backdrop} onPress={() => setVisible(false)}>
          <Pressable
            style={[styles.sheet, { backgroundColor: colors.surfaceAlt }]}
            onPress={(e) => e.stopPropagation()}>
            <Text style={[M3_TYPE.titleLarge, { color: colors.text, marginBottom: spacing.md }]}>
              {label}
            </Text>
            <ScrollView style={{ maxHeight: 400 }} contentContainerStyle={{ gap: spacing.xs }}>
              {choices.map((app) => {
                const checked = selected === app.packageName;
                return (
                  <TVFocusable
                    key={app.packageName}
                    accessibilityRole="radio"
                    accessibilityLabel={app.name}
                    accessibilityState={{ checked }}
                    hasTVPreferredFocus={checked}
                    onPress={() => choose(app.packageName)}
                    borderRadius={12}
                    style={[styles.option, { backgroundColor: checked ? colors.surfaceAlt : 'transparent' }]}>
                    {app.icon ? (
                      <Image source={{ uri: app.icon }} style={styles.optionIcon} />
                    ) : (
                      <Ionicons name="apps" size={26} color={colors.textMuted} />
                    )}
                    <Text
                      style={[
                        M3_TYPE.bodyLarge,
                        { color: checked ? colors.primary : colors.text, flex: 1 },
                      ]}>
                      {app.name}
                    </Text>
                  </TVFocusable>
                );
              })}
              {!!error && <Text style={[M3_TYPE.bodyMedium, { color: colors.danger }]}>{error}</Text>}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    padding: spacing.lg,
    gap: spacing.xs,
  },
  rowValue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowIcon: { width: 24, height: 24 },
  divider: { height: 1, width: '100%' },
  backdrop: {
    flex: 1,
    backgroundColor: '#00000088',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  sheet: {
    borderRadius: radii.lg,
    padding: spacing.xl,
  },
  option: {
    minHeight: 56,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  optionIcon: { width: 28, height: 28 },
});