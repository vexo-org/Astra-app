import Slider from '@react-native-community/slider';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../context/AppContext';
import { M3_TYPE, spacing } from '../theme';

interface SettingsSliderRowProps {
  title: string;
  description?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  value: number;
  min: number;
  max: number;
  step?: number;
  valueDisplay?: string | number;
  widestValue?: string;
  onValueChange: (value: number) => void;
  onValueChangeFinished?: (value: number) => void;
  divider?: boolean;
}

export function SettingsSliderRow({
  title,
  description,
  icon,
  value,
  min,
  max,
  step = 1,
  valueDisplay,
  widestValue,
  onValueChange,
  onValueChangeFinished,
  divider = true,
}: SettingsSliderRowProps) {
  const { colors, accent } = useTheme();
  const display = valueDisplay !== undefined ? valueDisplay : value;
  // Reserve room for the widest value so the chip does not resize as it changes.
  const chipMinWidth = widestValue ? Math.max(48, widestValue.length * 8) : undefined;

  return (
    <View style={[styles.row, divider && styles.divider, { borderBottomColor: colors.border }]}>
      <View style={styles.header}>
        {icon ? (
          <Ionicons name={icon} size={20} color={colors.textMuted} style={styles.icon} />
        ) : null}
        <View style={styles.textWrap}>
          <Text style={[M3_TYPE.bodyLarge, { color: colors.text }]}>{title}</Text>
          {description ? (
            <Text style={[M3_TYPE.bodySmall, { color: colors.textMuted, marginTop: 2 }]}>
              {description}
            </Text>
          ) : null}
        </View>
        <View style={[styles.chip, { backgroundColor: colors.surfaceContainerHighest, minWidth: chipMinWidth, alignItems: 'center' }]}>
          <Text style={[M3_TYPE.titleSmall, { color: accent.color, fontWeight: '700' }]}>{display}</Text>
        </View>
      </View>
      <Slider
        style={styles.slider}
        minimumValue={min}
        maximumValue={max}
        step={step}
        value={value}
        minimumTrackTintColor={accent.color}
        maximumTrackTintColor={colors.surfaceContainerHighest}
        thumbTintColor={accent.color}
        onValueChange={onValueChange}
        onSlidingComplete={onValueChangeFinished}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  divider: {
    borderBottomWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  textWrap: { flex: 1, marginRight: spacing.sm },
  icon: { marginRight: spacing.sm },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  slider: {
    width: '100%',
    height: 32,
    marginTop: spacing.sm,
  },
});