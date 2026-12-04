import { Ionicons } from '@expo/vector-icons';
import { isDynamicColorAvailable } from '@expo/ui/jetpack-compose';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { SettingsStackParamList } from '../../lib/navigation/navigationRef';
import { useState } from 'react';
import { Platform, StyleSheet, Switch, Text, ToastAndroid, View } from 'react-native';
import { useApp, useTheme } from '../../context/AppContext';
import { AppScreen } from '../../components/common/AppScreen';
import { TVFocusable } from '../../components/tv';
import { M3_TYPE, radii, spacing } from '../../theme';
import { M3_SEEDS } from '../../theme/seeds';
import { setLauncherIcon } from '../../lib/launcherIcon';
import type { AccentName, AccentSource, LauncherIcon } from '../../types';

const LAUNCHER_ICONS: { id: LauncherIcon; label: string; color: string }[] = [
  { id: 'white', label: 'White', color: '#FFFFFF' },
  { id: 'tomato', label: 'Tomato', color: '#FF6347' },
  { id: 'gray', label: 'Gray', color: '#9E9E9E' },
  { id: 'blue', label: 'Blue', color: '#2196F3' },
  { id: 'lavender', label: 'Lavender', color: '#B2A4D4' },
];

export default function AppearanceSettings() {
  const navigation = useNavigation<NativeStackNavigationProp<SettingsStackParamList>>();
  const { colors, accent } = useTheme();
  const { data, updateSettings } = useApp();
  const settings = data.settings;
  const [launcherIcon, setLauncherIconState] = useState<LauncherIcon>(settings.launcherIcon);

  const wallpaperActive = settings.accentSource === 'wallpaper';

  const chooseLauncherIcon = async (id: LauncherIcon) => {
    try {
      await setLauncherIcon(id);
      setLauncherIconState(id);
      updateSettings({ launcherIcon: id });
    } catch {
      ToastAndroid.show('Could not change the launcher icon', ToastAndroid.LONG);
    }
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
        <Text style={[M3_TYPE.headlineLargeEmphasized, { color: colors.text }]}>Appearance</Text>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surfaceContainerHigh, borderColor: colors.border }]}>
        <TVFocusable
          accessibilityRole="button"
          disabled={!isDynamicColorAvailable}
          onPress={() => updateSettings({ accentSource: 'wallpaper' })}
          borderRadius={12}
          focusBorderColor={accent.color}
          style={styles.wallpaperRow}>
          <View style={[styles.wallpaperIcon, { backgroundColor: accent.soft }]}>
            <Ionicons name="color-wand" size={22} color={accent.color} />
          </View>
          <View style={styles.wallpaperText}>
            <Text style={[M3_TYPE.bodyLargeEmphasized, { color: colors.text }]}>Wallpaper colors</Text>
            <Text style={[M3_TYPE.bodySmall, { color: colors.textMuted, marginTop: 2 }]}>
              {isDynamicColorAvailable
                ? 'Match the system Material You palette'
                : 'Requires Android 12 or newer'}
            </Text>
          </View>
          {wallpaperActive && isDynamicColorAvailable ? (
            <Ionicons name="checkmark-circle" size={22} color={accent.color} />
          ) : null}
        </TVFocusable>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <View style={styles.section}>
          <Text style={[M3_TYPE.bodyLargeEmphasized, { color: colors.text }]}>Accent color</Text>
          <Text style={[M3_TYPE.bodySmall, { color: colors.textMuted, marginTop: 2 }]}>
            Choose a curated seed for ASTRA&apos;s dark palette
          </Text>
          <View style={styles.swatches}>
            {M3_SEEDS.map((seed) => {
              const isSelected =
                settings.accentSource === 'custom' &&
                accent.color.toLowerCase() === seed.color.toLowerCase();
              return (
                <TVFocusable
                  key={seed.color}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${seed.name} accent color`}
                  onPress={() =>
                    updateSettings({
                      accentSource: 'custom' as AccentSource,
                      accent: seed.name.toLowerCase() as AccentName,
                    })
                  }
                  borderRadius={20}
                  focusBorderColor={colors.text}
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: seed.color,
                      borderColor: isSelected ? colors.text : colors.borderStrong,
                      borderWidth: isSelected ? 3 : 1,
                    },
                  ]}>
                  <Ionicons
                    name={isSelected ? 'checkmark' : 'color-palette-outline'}
                    size={22}
                    color={isSelected ? colors.background : '#17100F'}
                  />
                </TVFocusable>
              );
            })}
          </View>
        </View>

        {Platform.OS === 'android' ? (
          <>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.section}>
              <Text style={[M3_TYPE.bodyLargeEmphasized, { color: colors.text }]}>Launcher icon</Text>
              <Text style={[M3_TYPE.bodySmall, { color: colors.textMuted, marginTop: 2 }]}>
                Choose the icon color shown on your home screen
              </Text>
              <View style={styles.swatches}>
                {LAUNCHER_ICONS.map((icon) => {
                  const isSelected = launcherIcon === icon.id;
                  return (
                    <TVFocusable
                      key={icon.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`${icon.label} launcher icon`}
                      onPress={() => void chooseLauncherIcon(icon.id)}
                      borderRadius={20}
                      focusBorderColor={colors.text}
                      style={[
                        styles.swatch,
                        {
                          backgroundColor: icon.color,
                          borderColor: isSelected ? colors.text : colors.borderStrong,
                          borderWidth: isSelected ? 3 : 1,
                        },
                      ]}>
                      <Ionicons
                        name={isSelected ? 'checkmark' : 'rocket-outline'}
                        size={22}
                        color={isSelected ? (icon.id === 'white' ? '#211F1E' : '#17100F') : '#17100F'}
                      />
                    </TVFocusable>
                  );
                })}
              </View>
            </View>
          </>
        ) : null}

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <TVFocusable
          accessibilityRole="switch"
          accessibilityState={{ checked: settings.dynamicInfoAccent }}
          onPress={() => updateSettings({ dynamicInfoAccent: !settings.dynamicInfoAccent })}
          borderRadius={12}
          focusBorderColor={accent.color}
          style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text style={[M3_TYPE.bodyLarge, { color: colors.text }]}>Dynamic info accent</Text>
            <Text style={[M3_TYPE.bodySmall, { color: colors.textMuted, marginTop: 3 }]}>
              Match the info page accent to each title&apos;s artwork
            </Text>
          </View>
          <Switch
            pointerEvents="none"
            value={settings.dynamicInfoAccent}
            onValueChange={(value) => updateSettings({ dynamicInfoAccent: value })}
            trackColor={{ false: colors.surfaceContainerHighest, true: accent.color }}
            thumbColor={settings.dynamicInfoAccent ? colors.onPrimary : colors.outline}
          />
        </TVFocusable>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    marginBottom: spacing.xl,
  },
  backButton: {
    alignItems: 'center',
    height: 44,
    justifyContent: 'center',
    marginRight: spacing.sm,
    width: 44,
  },
  card: {
    borderRadius: radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  wallpaperRow: {
    alignItems: 'center',
    flexDirection: 'row',
    padding: spacing.lg,
  },
  wallpaperIcon: {
    alignItems: 'center',
    borderRadius: radii.lg,
    height: 44,
    justifyContent: 'center',
    marginRight: spacing.md,
    width: 44,
  },
  wallpaperText: {
    flex: 1,
  },
  section: {
    padding: spacing.lg,
  },
  divider: {
    height: 1,
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  swatch: {
    alignItems: 'center',
    borderRadius: radii.lg,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  switchRow: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  switchText: {
    flex: 1,
    marginRight: spacing.md,
  },
});