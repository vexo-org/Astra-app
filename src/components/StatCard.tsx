import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../context/AppContext';
import { radii, spacing } from '../theme';

interface StatCardProps {
  label: string;
  value: string;
  icon?: string;
}

export function StatCard({ label, value }: StatCardProps) {
  const { colors, accent } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[styles.dot, { backgroundColor: accent.color }]} />
      <Text style={[styles.value, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  dot: { width: 6, height: 6, borderRadius: 3, marginBottom: 8 },
  value: { fontSize: 22, fontWeight: '900', letterSpacing: -0.4 },
  label: { fontSize: 12, fontWeight: '600', marginTop: 2 },
});