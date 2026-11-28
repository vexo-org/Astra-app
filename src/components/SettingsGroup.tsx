import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../context/AppContext';
import { M3_TYPE, radii, spacing } from '../theme';

interface SettingsGroupProps {
  title: string;
  description?: string;
  children: ReactNode;
}

export function SettingsGroup({ title, description, children }: SettingsGroupProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.group}>
      <Text style={[M3_TYPE.labelLarge, styles.title, { color: colors.textMuted }]}>{title}</Text>
      {description ? (
        <Text style={[M3_TYPE.bodyMedium, styles.description, { color: colors.textMuted }]}>{description}</Text>
      ) : null}
      <View style={[styles.card, { backgroundColor: colors.surfaceContainerHigh, borderColor: colors.border }]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { marginBottom: spacing.xl },
  title: { marginBottom: 12 },
  description: { marginTop: -6, marginBottom: spacing.md },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
  },
});