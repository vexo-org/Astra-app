import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useTheme } from '../../context/AppContext';
import { M3_TYPE, radii } from '../../theme';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: Variant;
  disabled?: boolean;
  compact?: boolean;
  style?: ViewStyle;
}

export function AppButton({
  label,
  onPress,
  icon,
  variant = 'primary',
  disabled,
  compact,
  style,
}: AppButtonProps) {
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
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={press}
        style={({ pressed }) => [
          styles.base,
          compact && styles.compact,
          { opacity: disabled ? 0.5 : pressed ? 0.86 : 1 },
          style,
        ]}>
        <LinearGradient
          colors={accent.gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.gradient, compact && styles.compact, style]}>
          {content}
        </LinearGradient>
      </Pressable>
    );
  }

  let backgroundColor = colors.surfaceAlt;
  if (variant === 'danger') backgroundColor = colors.danger;
  if (variant === 'ghost') backgroundColor = 'transparent';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={press}
      style={({ pressed }) => [
        styles.base,
        compact && styles.compact,
        variant === 'ghost' && styles.ghost,
        variant === 'secondary' && { borderWidth: 1, borderColor: colors.border },
        { backgroundColor, opacity: disabled ? 0.5 : pressed ? 0.86 : 1 },
        style,
      ]}>
      {content}
    </Pressable>
  );
}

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