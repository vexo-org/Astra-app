import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../lib/navigation/navigationRef';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/AppContext';
import { TVFocusable } from '../tv';
import { M3_TYPE, radii, spacing } from '../../theme';

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  right?: ReactNode;
  large?: boolean;
}

export function AppHeader({ title, subtitle, showBack, right, large }: AppHeaderProps) {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return (
    <View style={[styles.row, large && styles.large]}>
      {showBack ? (
        <TVFocusable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hasTVPreferredFocus
          onPress={() => navigation.goBack()}
          borderRadius={radii.pill}
          focusBorderColor={colors.text}
          style={[
            styles.back,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </TVFocusable>
      ) : null}
      <View style={styles.titleWrap}>
        <Text style={[styles.title, large && styles.largeTitle, { color: colors.text }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  large: { marginBottom: spacing.xl },
  back: {
    width: 42,
    height: 42,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: { flex: 1 },
  title: { ...M3_TYPE.titleLargeEmphasized, letterSpacing: -0.5 },
  largeTitle: { ...M3_TYPE.headlineMediumEmphasized },
  subtitle: { ...M3_TYPE.bodyMedium, marginTop: 2 },
});