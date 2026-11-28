import { useApp } from '../../context/AppContext';
import { AppScreen } from '../../components/common/AppScreen';
import { SettingsGroup } from '../../components/SettingsGroup';
import { SettingRow } from '../../components/SettingRow';
import { OptionChipRow } from '../../components/OptionChipRow';

const concurrencyOptions = [1, 2, 3, 4];

export default function PreferencesSettings() {
  const { data, updateSettings } = useApp();
  const settings = data.settings;

  return (
    <AppScreen>
      <SettingsGroup title="Gestures">
        <SettingRow
          title="Swipe gestures"
          description="Adjust playback with gestures over the video."
          value={settings.swipeGestures}
          onValueChange={(value) => updateSettings({ swipeGestures: value })}
        />
        <SettingRow
          title="Show remaining time"
          description="Display time remaining instead of total duration on the timeline."
          value={settings.showTimeRemaining}
          onValueChange={(value) => updateSettings({ showTimeRemaining: value })}
        />
        <SettingRow
          title="Volume boost"
          description="Allow volume up to 200% in the built-in player."
          value={settings.volumeBoost}
          onValueChange={(value) => updateSettings({ volumeBoost: value })}
          divider={false}
        />
      </SettingsGroup>

      <SettingsGroup title="Downloads">
        <OptionChipRow
          label="Concurrent downloads"
          options={concurrencyOptions}
          value={settings.downloadConcurrency}
          accessibilityLabel={(value) => `${value} concurrent downloads`}
          onChange={(value) => updateSettings({ downloadConcurrency: value })}
        />
      </SettingsGroup>
    </AppScreen>
  );
}