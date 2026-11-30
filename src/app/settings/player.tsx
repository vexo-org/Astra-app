import { Ionicons } from '@expo/vector-icons';
import { useRouter } from '../../lib/navigation/navShim';
import { StyleSheet, Text, View } from 'react-native';
import { useApp, useTheme } from '../../context/AppContext';
import { AppScreen } from '../../components/common/AppScreen';
import { SettingsGroup } from '../../components/SettingsGroup';
import { SettingRow } from '../../components/SettingRow';
import { OptionChipRow } from '../../components/OptionChipRow';
import { SettingsSliderRow } from '../../components/SettingsSliderRow';
import { TVFocusable } from '../../components/tv';
import { M3_TYPE, spacing } from '../../theme';

const controlStyles = ['Default', 'Minimal', 'Compact'];
const subtitleStyles = ['Default', 'Large', 'High contrast', 'Outline'];
const controlTimeouts = [3, 5, 10];
const subtitleFontSizes = [12, 14, 16, 18, 20, 24];
const subtitleColors = ['#FFFFFF', '#FFFF00', '#00FFFF', '#00FF00', '#FF00FF', '#FFD700'];
const subtitleOpacities = [0, 0.35, 0.6, 0.8, 1];
const subtitlePaddings = [0, 10, 20, 30, 40];
const fitOptions: { key: NonNullable<import('../../types').AppSettings['playerContentFit']>; label: string }[] = [
  { key: 'none', label: 'Original' },
  { key: 'cover', label: 'Fill' },
  { key: 'contain', label: 'Fit' },
  { key: 'stretch', label: 'Stretch' },
];

export default function PlayerSettings() {
  const router = useRouter();
  const { colors } = useTheme();
  const { data, updateSettings } = useApp();
  const settings = data.settings;

  return (
    <AppScreen>
      <View style={styles.header}>
        <TVFocusable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          borderRadius={22}
          style={styles.backButton}>
          <Ionicons name="arrow-back" size={28} color={colors.text} />
        </TVFocusable>
        <Text style={[M3_TYPE.headlineLargeEmphasized, { color: colors.text }]}>Player settings</Text>
      </View>
      <Text style={[M3_TYPE.bodyLarge, { color: colors.textMuted, marginBottom: spacing.xl }]}>
        Playback, controls, appearance, and subtitles
      </Text>

      <SettingsGroup title="Customize player">
        <OptionChipRow
          label="Control style"
          options={controlStyles}
          value={settings.controlStyle}
          onChange={(value) => updateSettings({ controlStyle: value })}
        />
        <OptionChipRow
          label="Control timeout"
          options={controlTimeouts}
          value={settings.controlTimeout}
          format={(value) => `${value}s`}
          onChange={(value) => updateSettings({ controlTimeout: value })}
        />
        <SettingRow
          title="Double-tap seek"
          description="Double-tap left or right to seek by the configured step."
          value={settings.doubleTapSeek}
          onValueChange={(value) => updateSettings({ doubleTapSeek: value })}
          divider={false}
        />
      </SettingsGroup>

      <SettingsGroup title="Playback">
        <OptionChipRow
          label="Default video fit"
          options={fitOptions.map((option) => option.key)}
          value={settings.playerContentFit ?? 'none'}
          format={(value) => fitOptions.find((option) => option.key === value)?.label ?? value}
          onChange={(value) => updateSettings({ playerContentFit: value })}
        />
        <SettingsSliderRow
          title="Playback speed"
          value={settings.defaultPlaybackSpeed}
          min={0.5}
          max={2}
          step={0.25}
          valueDisplay={`${settings.defaultPlaybackSpeed.toFixed(2)}x`}
          onValueChange={(value) => updateSettings({ defaultPlaybackSpeed: value })}
        />
        <SettingsSliderRow
          title="Seek interval"
          description="Used by double tap and the seek buttons."
          value={settings.skipForwardSeconds}
          min={5}
          max={60}
          step={5}
          valueDisplay={`${settings.skipForwardSeconds} seconds`}
          onValueChange={(value) => updateSettings({ skipForwardSeconds: value, skipBackwardSeconds: value })}
        />
        <SettingRow
          title="Autoplay next"
          description="Start the next episode after a short countdown."
          value={settings.autoplayNext}
          onValueChange={(value) => updateSettings({ autoplayNext: value })}
        />
        <SettingRow
          title="Show remaining time"
          description="Display time remaining instead of total duration on the timeline."
          value={settings.showTimeRemaining}
          onValueChange={(value) => updateSettings({ showTimeRemaining: value })}
        />
        <SettingRow
          title="Swipe gestures"
          description="Adjust playback with gestures over the video."
          value={settings.swipeGestures}
          onValueChange={(value) => updateSettings({ swipeGestures: value })}
        />
        <SettingRow
          title="Volume boost"
          description="Allow volume up to 200% in the built-in player."
          value={settings.volumeBoost}
          onValueChange={(value) => updateSettings({ volumeBoost: value })}
        />
        <SettingRow
          title="Background playback"
          description="Keep audio playing when ASTRA is in the background."
          value={settings.backgroundPlayback}
          onValueChange={(value) => updateSettings({ backgroundPlayback: value })}
        />
        <SettingRow
          title="Picture-in-picture"
          description="Let video float over other apps where supported."
          value={settings.pictureInPicture}
          onValueChange={(value) => updateSettings({ pictureInPicture: value })}
          divider={false}
        />
      </SettingsGroup>

      <SettingsGroup title="Ambient">
        <SettingRow
          title="Ambient lighting"
          description="Soft video colors in the black bars around the picture."
          value={settings.ambientEnabled}
          onValueChange={(value) => updateSettings({ ambientEnabled: value })}
        />
        {settings.ambientEnabled ? (
          <SettingsSliderRow
            title="Ambient intensity"
            value={Math.round(settings.ambientIntensity * 100)}
            min={0}
            max={100}
            step={5}
            valueDisplay={`${Math.round(settings.ambientIntensity * 100)}%`}
            onValueChange={(value) => updateSettings({ ambientIntensity: value / 100 })}
            divider={false}
          />
        ) : null}
      </SettingsGroup>

      <SettingsGroup title="Subtitles">
        <OptionChipRow
          label="Font size"
          options={subtitleFontSizes}
          value={settings.subtitleFontSize}
          accessibilityLabel={(value) => `${value} sp subtitles`}
          onChange={(value) => updateSettings({ subtitleFontSize: value })}
        />
        <View style={styles.block}>
          <Text style={[styles.label, { color: colors.text }]}>Text color</Text>
          <View style={styles.row}>
            {subtitleColors.map((color) => {
              const active = settings.subtitleTextColor.toLowerCase() === color.toLowerCase();
              return (
                <TVFocusable
                  key={color}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`Subtitle color ${color}`}
                  onPress={() => updateSettings({ subtitleTextColor: color })}
                  borderRadius={16}
                  focusBorderColor={colors.text}
                  style={[styles.dot, { backgroundColor: color, borderColor: active ? colors.text : 'transparent' }]}>
                  {active ? <Ionicons name="checkmark" size={14} color={color === '#FFFFFF' ? '#08080F' : '#FFFFFF'} /> : null}
                </TVFocusable>
              );
            })}
          </View>
        </View>
        <OptionChipRow
          label="Background opacity"
          options={subtitleOpacities}
          value={settings.subtitleOpacity}
          format={(value) => `${Math.round(value * 100)}%`}
          onChange={(value) => updateSettings({ subtitleOpacity: value })}
        />
        <OptionChipRow
          label="Bottom padding"
          options={subtitlePaddings}
          value={settings.subtitleBottomPadding}
          onChange={(value) => updateSettings({ subtitleBottomPadding: value })}
        />
        <OptionChipRow
          label="Subtitle style"
          options={subtitleStyles}
          value={settings.subtitleStyle}
          onChange={(value) => updateSettings({ subtitleStyle: value })}
        />
      </SettingsGroup>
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
  block: { paddingHorizontal: 12, paddingVertical: 12 },
  label: { fontSize: 14, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 12, marginTop: 12, flexWrap: 'wrap' },
  dot: { width: 36, height: 36, borderRadius: 18, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
});