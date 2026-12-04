import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { SettingsStackParamList } from '../../lib/navigation/navigationRef';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp, useTheme } from '../../context/AppContext';
import { AppScreen } from '../../components/common/AppScreen';
import { TVFocusable } from '../../components/tv';
import {
  PLAYER_CONTROL_META,
  defaultPlayerControlLayout,
  movePlayerControl,
  type PlayerControlBar,
  type PlayerControlId,
  type PlayerControlLayout,
} from '../../lib/player/controlLayout';
import { M3_TYPE, spacing } from '../../theme';

const BARS: { key: PlayerControlBar; label: string }[] = [
  { key: 'top', label: 'Top bar' },
  { key: 'bottom', label: 'Bottom bar' },
  { key: 'more', label: 'More menu' },
];

export default function ControlLayoutSettings() {
  const navigation = useNavigation<NativeStackNavigationProp<SettingsStackParamList>>();
  const { colors } = useTheme();
  const { data, updateSettings } = useApp();
  const layout = data.settings.playerControlLayout ?? defaultPlayerControlLayout();

  const setLayout = (next: PlayerControlLayout) => updateSettings({ playerControlLayout: next });

  const move = (id: PlayerControlId, bar: PlayerControlBar, index: number) => {
    setLayout(movePlayerControl(layout, id, bar, index));
  };

  const renderControl = (id: PlayerControlId, bar: PlayerControlBar, index: number, list: PlayerControlId[]) => {
    const meta = PLAYER_CONTROL_META[id];
    return (
      <View key={id} style={[styles.row, { borderBottomColor: colors.border }]}>
        <MaterialCommunityIcons name={meta.icon} size={22} color={colors.text} />
        <Text style={[styles.rowTitle, { color: colors.text }]}>{meta.title}</Text>
        <View style={styles.actions}>
          <Pressable
            disabled={index === 0}
            onPress={() => move(id, bar, index - 1)}
            hitSlop={6}
            style={[styles.iconBtn, index === 0 && styles.iconBtnDisabled]}>
            <Ionicons name="chevron-up" size={20} color={index === 0 ? colors.textMuted : colors.text} />
          </Pressable>
          <Pressable
            disabled={index === list.length - 1}
            onPress={() => move(id, bar, index + 1)}
            hitSlop={6}
            style={[styles.iconBtn, index === list.length - 1 && styles.iconBtnDisabled]}>
            <Ionicons name="chevron-down" size={20} color={index === list.length - 1 ? colors.textMuted : colors.text} />
          </Pressable>
          {BARS.filter((b) => b.key !== bar).map((b) => (
            <Pressable
              key={b.key}
              onPress={() => move(id, b.key, layout[b.key].length)}
              hitSlop={6}
              style={styles.moveBtn}>
              <Text style={[styles.moveText, { color: colors.textMuted }]}>
                {b.key === 'top' ? 'Top' : b.key === 'bottom' ? 'Bottom' : 'More'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    );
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
        <Text style={[M3_TYPE.headlineLargeEmphasized, { color: colors.text }]}>Control layout</Text>
      </View>
      <Text style={[M3_TYPE.bodyLarge, { color: colors.textMuted, marginBottom: spacing.lg }]}>
        Changes save automatically
      </Text>

      {BARS.map((b) => {
        const list = layout[b.key];
        if (list.length === 0) return null;
        return (
          <View key={b.key} style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>{b.label}</Text>
            <View style={[styles.card, { backgroundColor: colors.surfaceContainerHighest }]}>
              {list.map((id, index) => renderControl(id, b.key, index, list))}
            </View>
          </View>
        );
      })}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', flexDirection: 'row', marginBottom: spacing.xl },
  backButton: { alignItems: 'center', height: 44, justifyContent: 'center', marginRight: spacing.sm, width: 44 },
  section: { marginBottom: spacing.lg },
  sectionTitle: { fontSize: 12, fontWeight: '700', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  card: { borderRadius: 16, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  rowTitle: { flex: 1, fontSize: 15, fontWeight: '600' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  iconBtn: { padding: 6 },
  iconBtnDisabled: { opacity: 0.3 },
  moveBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  moveText: { fontSize: 12, fontWeight: '600' },
});