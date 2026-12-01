import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useState } from 'react';
import { Pressable, TextInput, ToastAndroid, View } from 'react-native';
import AppText from '../../../components/ui/Text';
import { SettingsGroup } from '../../../components/SettingsGroup';
import { TVFocusable } from '../../../components/tv';
import { useTheme } from '../../../context/AppContext';
import { getCustomTmdbApiKey, setTmdbApiKey } from '../../../lib/hooks/useTmdbStory';
import { isTV } from '../../../lib/tv/constants';
import { radii, spacing } from '../../../theme';

/**
 * Vega parity: Settings → Preferences → Metadata → Custom TMDB API key.
 * A custom key takes priority over the bundled default; clear to revert.
 */
export default function TmdbApiKeyPreference() {
  const { colors, accent } = useTheme();
  const [savedKey, setSavedKey] = useState(() => getCustomTmdbApiKey());
  const [inputKey, setInputKey] = useState(() => getCustomTmdbApiKey());
  const [showKey, setShowKey] = useState(false);

  const normalizedInput = inputKey.trim();
  const isDirty = normalizedInput !== savedKey;
  const canSave = isDirty && Boolean(normalizedInput);

  const clearKey = () => {
    setTmdbApiKey('');
    setInputKey('');
    setSavedKey('');
    ToastAndroid.show('Using bundled default key', ToastAndroid.SHORT);
  };

  const saveKey = (overrideValue?: string) => {
    const keyToSave = (overrideValue !== undefined ? overrideValue : inputKey).trim();
    if (!keyToSave) {
      clearKey();
      return;
    }
    setTmdbApiKey(keyToSave);
    setInputKey(keyToSave);
    setSavedKey(keyToSave);
    ToastAndroid.show('Custom TMDB API key saved', ToastAndroid.SHORT);
  };

  const handleBlur = () => {
    if (normalizedInput && normalizedInput !== savedKey) {
      saveKey(normalizedInput);
    }
  };

  const actionBtn = (
    label: string,
    accessibilityLabel: string,
    onPress: () => void,
    disabled: boolean,
    bg: string,
    fg: string,
  ) =>
    isTV ? (
      <TVFocusable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        disabled={disabled}
        onPress={onPress}
        borderRadius={radii.lg}
        style={[
          styles.actionBtn,
          { backgroundColor: bg, opacity: disabled ? 0.38 : 1 },
        ]}>
        <AppText role="labelLargeEmphasized" style={{ color: fg }}>
          {label}
        </AppText>
      </TVFocusable>
    ) : (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.actionBtn,
          { backgroundColor: bg, opacity: disabled ? 0.38 : pressed ? 0.72 : 1 },
        ]}>
        <AppText role="labelLargeEmphasized" style={{ color: fg }}>
          {label}
        </AppText>
      </Pressable>
    );

  return (
    <SettingsGroup title="Metadata">
      <View style={{ padding: spacing.lg }}>
        <AppText role="bodyLarge" style={{ color: colors.text }}>
          Custom TMDB API key
        </AppText>
        <AppText
          role="bodySmall"
          style={{ color: colors.textMuted, lineHeight: 19, marginTop: 4 }}>
          A custom TMDB API v3 key takes priority over the key bundled with
          Astra. Clear it to return to the default.
        </AppText>

        <View
          style={[
            styles.inputRow,
            {
              backgroundColor: colors.surfaceContainerHighest,
              borderColor: savedKey ? accent.color : colors.borderStrong,
            },
          ]}>
          <TextInput
            focusable
            autoCapitalize="none"
            autoCorrect={false}
            importantForAutofill="no"
            onBlur={handleBlur}
            onChangeText={setInputKey}
            onSubmitEditing={() => saveKey()}
            placeholder="Enter TMDB API v3 key"
            placeholderTextColor={colors.textMuted}
            returnKeyType="done"
            secureTextEntry={!showKey}
            selectionColor={accent.color}
            style={[styles.input, { color: colors.text }]}
            value={inputKey}
          />
          {isTV ? (
            <TVFocusable
              accessibilityRole="button"
              accessibilityLabel={showKey ? 'Hide API key' : 'Show API key'}
              onPress={() => setShowKey(value => !value)}
              borderRadius={radii.pill}
              style={styles.eyeBtn}>
              <MaterialCommunityIcons
                name={showKey ? 'eye-off-outline' : 'eye-outline'}
                size={23}
                color={accent.color}
              />
            </TVFocusable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showKey ? 'Hide API key' : 'Show API key'}
              onPress={() => setShowKey(value => !value)}
              style={styles.eyeBtn}>
              <MaterialCommunityIcons
                name={showKey ? 'eye-off-outline' : 'eye-outline'}
                size={23}
                color={accent.color}
              />
            </Pressable>
          )}
        </View>

        <View style={styles.actionsRow}>
          {actionBtn('Clear', 'Clear custom TMDB API key', clearKey, !savedKey && !inputKey, colors.surfaceContainerHighest, colors.text)}
          {actionBtn('Save', 'Save custom TMDB API key', () => saveKey(), !canSave, accent.color, colors.onPrimary)}
        </View>

        <View style={styles.statusRow}>
          <MaterialCommunityIcons
            name={
              savedKey
                ? 'check-circle-outline'
                : isDirty
                  ? 'alert-circle-outline'
                  : 'information-outline'
            }
            size={16}
            color={savedKey ? '#22c55e' : isDirty ? accent.color : colors.textMuted}
          />
          <AppText
            role="labelSmall"
            style={{
              color: savedKey ? '#22c55e' : isDirty ? accent.color : colors.textMuted,
            }}>
            {savedKey
              ? `Custom key active (${savedKey.slice(0, 4)}...${savedKey.slice(-4)})`
              : isDirty
                ? 'Unsaved changes — tap Save to apply'
                : 'Using bundled default key'}
          </AppText>
        </View>
      </View>
    </SettingsGroup>
  );
}

const styles = {
  inputRow: {
    alignItems: 'center',
    borderRadius: radii.lg,
    borderWidth: 1,
    flexDirection: 'row',
    marginTop: spacing.lg,
  },
  input: {
    flex: 1,
    fontSize: 15,
    height: 54,
    paddingHorizontal: spacing.lg,
  },
  eyeBtn: {
    alignItems: 'center',
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: spacing.md },
  actionBtn: {
    alignItems: 'center',
    borderRadius: radii.lg,
    flex: 1,
    height: 48,
    justifyContent: 'center',
  },
  statusRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    marginTop: spacing.md,
  },
} as const;
