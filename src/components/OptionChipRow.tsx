import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../context/AppContext';
import { TVFocusable } from './tv';
import { M3_TYPE, radii, spacing } from '../theme';

interface OptionChipRowProps<T extends string | number> {
  label: string;
  options: readonly T[];
  value: T;
  format?: (value: T) => string;
  accessibilityLabel?: (value: T) => string;
  onChange: (value: T) => void;
}

export function OptionChipRow<T extends string | number>({
  label,
  options,
  value,
  format,
  accessibilityLabel,
  onChange,
}: OptionChipRowProps<T>) {
  const { colors, accent } = useTheme();
  return (
    <View style={styles.block}>
      <Text style={[M3_TYPE.titleSmall, { color: colors.text }]}>{label}</Text>
      <View style={styles.row}>
        {options.map((option) => {
          const active = option === value;
          return (
            <TVFocusable
              key={String(option)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={accessibilityLabel ? accessibilityLabel(option) : `${option}`}
              onPress={() => onChange(option)}
              borderRadius={radii.pill}
              focusBorderColor={accent.color}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? accent.soft : colors.surfaceContainerHighest,
                  borderColor: active ? accent.color : 'transparent',
                },
              ]}>
              <Text style={[M3_TYPE.labelLarge, { color: active ? accent.color : colors.textMuted }]}>
                {format ? format(option) : String(option)}
              </Text>
            </TVFocusable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', marginTop: spacing.sm },
  chip: {
    minWidth: 44,
    height: 38,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});