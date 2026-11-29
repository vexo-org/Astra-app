import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { useTheme } from '../context/AppContext';
import { TVFocusable } from './tv';
import { M3_TYPE, radii, spacing } from '../theme';

interface SettingRowProps {
  title: string;
  description?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  value?: boolean;
  onValueChange?: (value: boolean) => void;
  right?: ReactNode;
  onPress?: () => void;
  danger?: boolean;
  titleColor?: string;
  divider?: boolean;
}

export function SettingRow({
  title,
  description,
  icon,
  value,
  onValueChange,
  right,
  onPress,
  danger,
  titleColor,
  divider = true,
}: SettingRowProps) {
  const { colors, accent } = useTheme();
  const content = (
    <View style={[styles.row, divider && styles.divider]}>
      {icon ? (
        <View style={[styles.iconWrap, { backgroundColor: accent.soft }]}>
          <Ionicons name={icon} size={20} color={accent.color} />
        </View>
      ) : null}
      <View style={styles.textWrap}>
        <Text style={[M3_TYPE.titleMedium, styles.title, { color: titleColor ?? (danger ? colors.danger : colors.text) }]}>
          {title}
        </Text>
        {description ? (
          <Text style={[M3_TYPE.bodyMedium, styles.description, { color: colors.textMuted }]}>{description}</Text>
        ) : null}
      </View>
      {onValueChange ? (
        <Switch
          value={value}
          onValueChange={onValueChange}
          trackColor={{ false: colors.borderStrong, true: accent.soft }}
          thumbColor={value ? accent.color : colors.textFaint}
          ios_backgroundColor={colors.borderStrong}
        />
      ) : onPress ? (
        <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
      ) : (
        right
      )}
    </View>
  );

  if (onPress) {
    return (
      <TVFocusable accessibilityRole="button" onPress={onPress} borderRadius={8} focusBorderColor={accent.color}>
        {content}
      </TVFocusable>
    );
  }
  return content;
}

const styles = StyleSheet.create({
  row: {
    minHeight: 60,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: { flex: 1 },
  title: { fontWeight: '500' },
  description: { marginTop: 2 },
});