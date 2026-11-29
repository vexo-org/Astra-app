import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { forwardRef } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useTheme } from '../../context/AppContext';
import { TVFocusable } from '../tv';
import { M3_TYPE, radii } from '../../theme';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: Variant;
  disabled?: boolean;
  compact?: boolean;
  hasTVPreferredFocus?: boolean;
  style?: ViewStyle;
}

export const AppButton = forwardRef<View, AppButtonProps>(function AppButton({
  label,
  onPress,
  icon,
  variant = 'primary',
  disabled,
  compact,
  hasTVPreferredFocus,
  style,
}, ref) {
  const { colors, accent, isDark } = useTheme();
  let foreground = isDark ? '#08080F' : '#FFFFFF';
  if (variant === 'secondary') foreground = colors.text;
  if (variant === 'danger') foreground = '#FFFFFF';
  if (variant === 'ghost') foreground = accent.color;

  const content = (
    <View style={styles.content}>
      {icon ? <Ionicons name={icon} size={compact ? 18 : 20} color={foreground} /> : null}
      <Text style={[styles.label, compact && styles.compactLabel, { color: foreground }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );

  const press = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    onPress();
  };

  if (variant === 'primary') {
    return (
      <TVFocusable
        ref={ref}
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        hasTVPreferredFocus={hasTVPreferredFocus}
        onPress={press}
        borderRadius={radii.pill}
        focusBorderColor={accent.color}
        style={[
          styles.base,
          compact && styles.compact,
          { opacity: disabled ? 0.5 : 1 },
          style,
        ]}>
        <LinearGradient
          colors={accent.gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.gradient, compact && styles.compact, style]}>
          {content}
        </LinearGradient>
      </TVFocusable>
    );
  }

  let backgroundColor = colors.surfaceAlt;
  if (variant === 'danger') backgroundColor = colors.danger;
  if (variant === 'ghost') backgroundColor = 'transparent';

  return (
    <TVFocusable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hasTVPreferredFocus={hasTVPreferredFocus}
      onPress={press}
      borderRadius={radii.pill}
      focusBorderColor={variant === 'danger' ? colors.danger : accent.color}
      style={[
        styles.base,
        compact && styles.compact,
        variant === 'ghost' && styles.ghost,
        variant === 'secondary' && { borderWidth: 1, borderColor: colors.border },
        { backgroundColor, opacity: disabled ? 0.5 : 1 },
        style,
      ]}>
      {content}
    </TVFocusable>
  );
});

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: radii.pill,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  compact: { minHeight: 40, paddingHorizontal: 16 },
  gradient: {
    minHeight: 48,
    borderRadius: radii.pill,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { ...M3_TYPE.labelLargeEmphasized, letterSpacing: 0.1 },
  compactLabel: { fontSize: 13 },
  ghost: { paddingHorizontal: 8 },
});