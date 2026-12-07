import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { SettingsStackParamList } from '../../lib/navigation/navigationRef';
import { StyleSheet, Text, View } from 'react-native';
import { useApp, useTheme } from '../../context/AppContext';
import { AppScreen } from '../../components/common/AppScreen';
import { SettingsGroup } from '../../components/SettingsGroup';
import { SettingRow } from '../../components/SettingRow';
import { OptionChipRow } from '../../components/OptionChipRow';
import { SettingsSliderRow } from '../../components/SettingsSliderRow';
import { DropdownField } from '../../components/DropdownField';
import { TVFocusable } from '../../components/tv';
import { ExternalAppPreference } from '../../components/ExternalAppPreference';
import { syncParallelStreaming } from '../../lib/parallelStreaming';
import { supportsVideoIntents } from '../../lib/services/videoIntent';
import { M3_TYPE, spacing } from '../../theme';

const controlStyles = ['Default', 'Minimal', 'Compact'];
const controlTimeouts = [3, 5, 10];
const subtitleFontSizes = [12, 14, 16, 18, 20, 24];
const subtitleColors = ['#FFFFFF', '#FFFF00', '#00FFFF', '#00FF00', '#FF00FF', '#FFD700'];
const subtitleOpacities = [0, 0.35, 0.6, 0.8, 1];
const subtitlePaddings = [0, 10, 20, 30, 40];
const subtitleStyles = ['Default', 'Large', 'High contrast', 'Outline'];
const fitOptions: { key: NonNullable<import('../../types').AppSettings['playerContentFit']>; label: string }[] = [
  { key: 'none', label: 'Original' },
  { key: 'cover', label: 'Fill' },
  { key: 'contain', label: 'Fit' },
  { key: 'stretch', label: 'Stretch' },
];

export default function PlayerSettings() {
  const navigation = useNavigation<NativeStackNavigationProp<SettingsStackParamList>>();
  const { colors } = useTheme();
  const { data, updateSettings } = useApp();
  const settings = data.settings;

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
        <Text style={[M3_TYPE.headlineLargeEmphasized, { color: colors.text }]}>Player settings</Text>
      </View>
      <Text style={[M3_TYPE.bodyLarge, { color: colors.textMuted, marginBottom: spacing.xl }]}>
        Playback, controls, appearance, and subtitles
      </Text>

      <SettingsGroup title="Customize player">
        <SettingRow
          title="Control layout"
          description="Arrange, move, and hide controls"
          onPress={() => navigation.navigate('PlayerControlSettings')}
        />
        <SettingRow
          title="Subtitle style"
          description="Font, colors, background, placement, and more"
          onPress={() => navigation.navigate('SubTitlesPreferences')}
          divider={false}
        />
      </SettingsGroup>

      <SettingsGroup title="Control appearance">
        <OptionChipRow
          label="Control style"
          options={controlStyles}
          value={settings.controlStyle}
          onChange={(value) => updateSettings({ controlStyle: value })}
        />
      </SettingsGroup>

      <SettingsGroup title="Opening videos">
        {supportsVideoIntents ? (
          <SettingRow
            title="Open videos from other apps"
            description="Show ASTRA in Android's Open with and video sharing options."
            value={settings.openVideosFromOtherApps}
            onValueChange={(value) => updateSettings({ openVideosFromOtherApps: value })}
          />
        ) : null}
        <SettingRow
          title="Ask for local file first"
          description="Before loading online streams, offer to play a video file from this device."
          value={settings.askLocalFileFirst}
          onValueChange={(value) => updateSettings({ askLocalFileFirst: value })}
        />
        <SettingRow
          title="Always cast mode"
          description="Stream directly to TV instead of opening the local phone player."
          value={settings.alwaysCast}
          onValueChange={(value) => updateSettings({ alwaysCast: value })}
          divider={false}
        />
      </SettingsGroup>

      <SettingsGroup title="Playback">
        <View style={styles.fitBlock}>
          <Text style={[M3_TYPE.bodyLarge, { color: colors.text }]}>Default video fit</Text>
          <Text style={[M3_TYPE.bodySmall, { color: colors.textMuted, marginTop: 3 }]}>
            How videos fill the screen when playback starts
          </Text>
          <View style={styles.fitDropdown}>
            <DropdownField
              value={settings.playerContentFit ?? 'none'}
              options={fitOptions.map((option) => ({ label: option.label, value: option.key }))}
              onChange={(value) => updateSettings({ playerContentFit: value })}
              placeholder="Default video fit"
            />
          </View>
        </View>
        <SettingRow
          title="Auto-rotate"
          description="Rotate the player when you turn your device"
          value={settings.playerAutoRotate}
          onValueChange={(value) => updateSettings({ playerAutoRotate: value })}
        />
        <SettingsSliderRow
          title="Playback speed"
          value={settings.defaultPlaybackSpeed}
          min={0.5}
          max={2}
          step={0.05}
          valueDisplay={`${settings.defaultPlaybackSpeed.toFixed(2)}x`}
          widestValue="2.00x"
          onValueChange={(value) => updateSettings({ defaultPlaybackSpeed: value })}
        />
        <SettingRow
          title="Ambient lighting"
          description="Soft video colors in the black bars around the picture."
          value={settings.ambientEnabled}
          onValueChange={(value) => updateSettings({ ambientEnabled: value })}
        />
        {settings.ambientEnabled ? (
          <>
            <SettingsSliderRow
              title="Ambient intensity"
              value={Math.round(settings.ambientIntensity * 100)}
              min={0}
              max={100}
              step={5}
              valueDisplay={`${Math.round(settings.ambientIntensity * 100)}%`}
              widestValue="100%"
              onValueChange={(value) => updateSettings({ ambientIntensity: value / 100 })}
            />
            <SettingsSliderRow
              title="Ambient spread"
              description="Above 100%, the glow retains more color at the screen edges."
              value={Math.round(settings.ambientSpread * 100)}
              min={10}
              max={300}
              step={5}
              valueDisplay={`${Math.round(settings.ambientSpread * 100)}%`}
              widestValue="300%"
              onValueChange={(value) => updateSettings({ ambientSpread: value / 100 })}
            />
            <SettingsSliderRow
              title="Ambient responsiveness"
              description="Lower values follow the video faster and use more power. Higher values are smoother and use less power."
              value={settings.ambientResponseMs}
              min={16}
              max={1000}
              step={2}
              valueDisplay={`${settings.ambientResponseMs} ms`}
              widestValue="1000 ms"
              onValueChange={(value) => updateSettings({ ambientResponseMs: value })}
            />
          </>
        ) : null}
        <SettingRow
          title="External player"
          description="Open streams in your preferred video app"
          value={settings.useExternalPlayer}
          onValueChange={(value) => updateSettings({ useExternalPlayer: value })}
        />
        <ExternalAppPreference kind="player" />
        <SettingRow
          title="Notification media controls"
          value={settings.showMediaControls}
          onValueChange={(value) => updateSettings({ showMediaControls: value })}
        />
        <SettingRow
          title="Hide seek buttons"
          value={settings.hideSeekButtons}
          onValueChange={(value) => updateSettings({ hideSeekButtons: value })}
        />
        <SettingsSliderRow
          title="Seek interval"
          description="Used by double tap, seek buttons and the TV remote."
          value={settings.skipForwardSeconds}
          min={5}
          max={90}
          step={5}
          valueDisplay={`${settings.skipForwardSeconds} seconds`}
          widestValue="90 seconds"
          onValueChange={(value) => updateSettings({ skipForwardSeconds: value, skipBackwardSeconds: value })}
        />
        <SettingRow
          title="Auto play next episode"
          description="Start the next episode after a short countdown."
          value={settings.autoplayNext}
          onValueChange={(value) => updateSettings({ autoplayNext: value })}
        />
        <SettingRow
          title="Show remaining time"
          description="Display time remaining instead of total duration on the timeline (tap time to toggle)."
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
          description="Allow volume up to 200% in the built-in Android player."
          value={settings.volumeBoost}
          onValueChange={(value) => updateSettings({ volumeBoost: value })}
        />
        <SettingRow
          title="Download full torrent"
          description={
            settings.torrentFullDownload
              ? 'Keep downloading the whole video while it plays'
              : 'Download only about 1 minute ahead of playback'
          }
          value={settings.torrentFullDownload}
          onValueChange={(value) => updateSettings({ torrentFullDownload: value })}
          divider={false}
        />
      </SettingsGroup>

      <SettingsGroup title="Buffering">
        <SettingsSliderRow
          title="Forward buffer"
          description="Memory for video loaded ahead of playback."
          icon="play-forward"
          value={settings.forwardBufferMB ?? 64}
          min={16}
          max={256}
          step={16}
          valueDisplay={`${settings.forwardBufferMB ?? 64} MB`}
          widestValue="256 MB"
          onValueChange={(value) => updateSettings({ forwardBufferMB: value })}
        />
        <SettingsSliderRow
          title="Back buffer"
          description="Memory for already-played video, for instant rewind."
          icon="play-back"
          value={settings.backBufferMB ?? 0}
          min={0}
          max={128}
          step={16}
          valueDisplay={(settings.backBufferMB ?? 0) === 0 ? 'Off' : `${settings.backBufferMB} MB`}
          widestValue="128 MB"
          onValueChange={(value) => updateSettings({ backBufferMB: value })}
          divider={false}
        />
        <SettingRow
          title="Faster playback on slow servers"
          description="When one connection is slower than 1.5 MB/s, loads the next part of the video over up to 4 connections. Direct video links only, not HLS"
          value={settings.parallelStreaming}
          onValueChange={(value) => {
            updateSettings({ parallelStreaming: value });
            syncParallelStreaming(value);
          }}
          divider={false}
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
  fitBlock: { paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)' },
  fitDropdown: { width: '100%', minHeight: 56, marginTop: 12 },
  label: { fontSize: 14, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 12, marginTop: 12, flexWrap: 'wrap' },
  dot: { width: 36, height: 36, borderRadius: 18, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
});