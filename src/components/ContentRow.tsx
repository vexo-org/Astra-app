import { Ionicons } from '@expo/vector-icons';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../context/AppContext';
import { TVFocusable } from './tv';
import type { MediaItem } from '../types';
import { spacing } from '../theme';
import { MediaCard } from './common/MediaCard';

interface ContentRowProps {
  title: string;
  subtitle?: string;
  items: MediaItem[];
  actionLabel?: string;
  onAction?: () => void;
  cardWidth?: number;
}

export function ContentRow({ title, subtitle, items, actionLabel, onAction, cardWidth = 150 }: ContentRowProps) {
  const { colors, accent } = useTheme();
  if (items.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleWrap}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>{title}</Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={1}>{subtitle}</Text>
          ) : null}
        </View>
        {actionLabel && onAction ? (
          <TVFocusable accessibilityRole="button" onPress={onAction} borderRadius={8} focusBorderColor={accent.color}>
            <View style={styles.action}>
              <Text style={[styles.actionText, { color: accent.color }]}>{actionLabel}</Text>
              <Ionicons name="chevron-forward" size={16} color={accent.color} />
            </View>
          </TVFocusable>
        ) : null}
      </View>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={{ width: cardWidth }}>
            <MediaCard item={item} width={cardWidth} />
          </View>
        )}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.md, paddingRight: spacing.md }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.xl },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  titleWrap: { flex: 1 },
  title: { fontSize: 19, fontWeight: '900', letterSpacing: -0.3 },
  subtitle: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  actionText: { fontSize: 13, fontWeight: '800' },
});