import { useSyncExternalStore } from 'react';
import { useApp } from '../../context/AppContext';
import { AppScreen } from '../../components/common/AppScreen';
import { SettingsGroup } from '../../components/SettingsGroup';
import { SettingRow } from '../../components/SettingRow';
import { OptionChipRow } from '../../components/OptionChipRow';
import TmdbApiKeyPreference from '../../screens/settings/components/TmdbApiKeyPreference';
import {
  getVerificationWindowPolicy,
  setVerificationWindowPolicy,
  subscribeConsent,
  type VerificationWindowPolicy,
} from '../../lib/services/verificationConsentStore';

const concurrencyOptions = [1, 2, 3, 4];
const verificationPolicyOptions: readonly VerificationWindowPolicy[] = ['ask', 'allow', 'block'];

export default function PreferencesSettings() {
  const { data, updateSettings } = useApp();
  const settings = data.settings;
  const verificationPolicy = useSyncExternalStore(
    subscribeConsent,
    getVerificationWindowPolicy,
    getVerificationWindowPolicy,
  );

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

      <SettingsGroup title="Provider verification windows">
        <OptionChipRow
          label="Open provider website"
          options={verificationPolicyOptions}
          value={verificationPolicy}
          format={(value) =>
            value === 'ask' ? 'Ask' : value === 'allow' ? 'Allow' : 'Block'
          }
          accessibilityLabel={(value) => `${value} provider verification windows`}
          onChange={(value) => setVerificationWindowPolicy(value)}
        />
      </SettingsGroup>

      <TmdbApiKeyPreference />
    </AppScreen>
  );
}