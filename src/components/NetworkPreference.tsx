import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, ToastAndroid, View } from 'react-native';
import { useApp, useTheme } from '../context/AppContext';
import { DropdownField } from './DropdownField';
import { M3_TYPE, radii, spacing } from '../theme';
import { toggleWarp, getWarpStatus } from '../lib/services/warpService';
import { toggleByeDpi, getByeDpiStatus, DEFAULT_BYEDPI_ARGS, BYEDPI_PRESETS } from '../lib/services/byeDpiService';
import { setWebViewProxyEnabled, setExternalPlayerProxyEnabled } from '../lib/services/dohService';

const DOH_PROVIDERS = [
  { label: 'Cloudflare (1.1.1.1)', value: 'cloudflare' },
  { label: 'Google (8.8.8.8)', value: 'google' },
  { label: 'AdGuard', value: 'adguard' },
  { label: 'Custom', value: 'custom' },
  { label: 'Off', value: 'off' },
];

export function NetworkPreference() {
  const { colors, accent } = useTheme();
  const { data, updateSettings } = useApp();
  const settings = data.settings;
  const [customUrl, setCustomUrl] = useState(settings.dohCustomUrl ?? '');
  const [showArgs, setShowArgs] = useState(false);
  const [args, setArgs] = useState(settings.byeDpiArgs || DEFAULT_BYEDPI_ARGS);
  const [warpPort, setWarpPort] = useState<number | undefined>(undefined);
  const [byeDpiPort, setByeDpiPort] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (settings.byeDpiEnabled) {
      void toggleByeDpi(true, settings.byeDpiArgs || DEFAULT_BYEDPI_ARGS);
    } else if (settings.warpEnabled) {
      void toggleWarp(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const [warp, dpi] = await Promise.all([getWarpStatus(), getByeDpiStatus()]);
        if (!active) return;
        setWarpPort(warp.running ? warp.port : undefined);
        setByeDpiPort(dpi.running ? dpi.port : undefined);
      } catch {
        if (active) {
          setWarpPort(undefined);
          setByeDpiPort(undefined);
        }
      }
    };
    void refresh();
    const interval = setInterval(refresh, 1500);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [settings.warpEnabled, settings.byeDpiEnabled]);

  return (
    <>
      <ConnectionToggleRow
        title="WARP Mode"
        description="Bypass ISP restrictions with Cloudflare WARP VPN"
        icon="cloud-outline"
        value={settings.warpEnabled}
        port={warpPort}
        onValueChange={async (value) => {
          updateSettings({ warpEnabled: value, ...(value ? { byeDpiEnabled: false } : {}) });
          try {
            if (value) ToastAndroid.show('Connecting to Cloudflare WARP...', ToastAndroid.SHORT);
            const res = await toggleWarp(value);
            if (value && res.running) {
              setWarpPort(res.port);
              ToastAndroid.show(`WARP connected (Port ${res.port})`, ToastAndroid.SHORT);
            } else if (!value) {
              setWarpPort(undefined);
              ToastAndroid.show('WARP disconnected', ToastAndroid.SHORT);
            } else {
              ToastAndroid.show('WARP failed to connect', ToastAndroid.SHORT);
            }
          } catch (e: any) {
            updateSettings({ warpEnabled: false });
            setWarpPort(undefined);
            ToastAndroid.show(`WARP error: ${e?.message || 'Failed to connect'}`, ToastAndroid.LONG);
          }
        }}
      />
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <ConnectionToggleRow
        title="AntiDPI Mode"
        description="Bypass ISP blocking without VPN"
        icon="shield-half-outline"
        value={settings.byeDpiEnabled}
        port={byeDpiPort}
        onValueChange={async (value) => {
          updateSettings({ byeDpiEnabled: value, ...(value ? { warpEnabled: false } : {}) });
          try {
            if (value) ToastAndroid.show('Starting ByeDPI...', ToastAndroid.SHORT);
            const res = await toggleByeDpi(value, args);
            if (value && res.running) {
              setByeDpiPort(res.port);
              ToastAndroid.show(`ByeDPI connected (Port ${res.port})`, ToastAndroid.SHORT);
            } else if (!value) {
              setByeDpiPort(undefined);
              ToastAndroid.show('ByeDPI stopped', ToastAndroid.SHORT);
            } else {
              ToastAndroid.show('ByeDPI failed to start', ToastAndroid.SHORT);
            }
          } catch (e: any) {
            updateSettings({ byeDpiEnabled: false });
            setByeDpiPort(undefined);
            ToastAndroid.show(`ByeDPI error: ${e?.message || 'Failed to start'}`, ToastAndroid.LONG);
          }
        }}
      />
      <View style={styles.argsToggleWrap}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={showArgs ? 'Hide parameters' : 'Configure parameters'}
          onPress={() => setShowArgs((value) => !value)}
          style={styles.argsToggle}>
          <Text style={[M3_TYPE.labelSmall, { color: accent.color }]}>
            {showArgs ? 'Hide parameters' : 'Configure parameters'}
          </Text>
          <Ionicons name={showArgs ? 'chevron-up' : 'chevron-down'} size={16} color={accent.color} />
        </Pressable>
        {showArgs ? (
          <View style={styles.argsBox}>
            <View style={styles.argsLabelRow}>
              <Text style={[M3_TYPE.labelMedium, { color: colors.textMuted }]}>Command Line Arguments</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Reset default"
                onPress={() => {
                  setArgs(DEFAULT_BYEDPI_ARGS);
                  updateSettings({ byeDpiArgs: DEFAULT_BYEDPI_ARGS });
                }}>
                <Text style={[M3_TYPE.labelSmall, { color: accent.color }]}>Reset default</Text>
              </Pressable>
            </View>

            <View style={styles.presetRow}>
              {BYEDPI_PRESETS.map((preset) => {
                const isSelected = (args || DEFAULT_BYEDPI_ARGS) === preset.args;
                return (
                  <Pressable
                    key={preset.id}
                    accessibilityRole="button"
                    accessibilityLabel={preset.name}
                    onPress={() => {
                      setArgs(preset.args);
                      updateSettings({ byeDpiArgs: preset.args });
                      if (settings.byeDpiEnabled) void toggleByeDpi(true, preset.args);
                    }}
                    style={[
                      styles.presetChip,
                      {
                        backgroundColor: isSelected ? accent.soft : colors.surfaceContainerHigh,
                        borderColor: isSelected ? accent.color : 'transparent',
                      },
                    ]}>
                    <Text
                      style={[
                        M3_TYPE.labelSmall,
                        { color: isSelected ? accent.color : colors.textMuted, fontWeight: isSelected ? '600' : '400' },
                      ]}>
                      {preset.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.argsInputRow}>
              <TextInput
                value={args}
                onChangeText={setArgs}
                multiline
                style={[styles.argsInput, { backgroundColor: colors.surfaceContainerHigh, borderColor: colors.border, color: colors.text }]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Save parameters"
                onPress={() => {
                  updateSettings({ byeDpiArgs: args });
                  if (settings.byeDpiEnabled) void toggleByeDpi(true, args);
                }}
                style={[styles.saveBtn, { backgroundColor: accent.color }]}>
                <Text style={[M3_TYPE.labelMedium, { color: '#08080F', fontWeight: '700' }]}>Save</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <View style={{ opacity: settings.warpEnabled ? 0.45 : 1 }}>
        <View style={styles.dohHeader}>
          <View style={[styles.dohIcon, { backgroundColor: accent.soft }]}>
            <Ionicons name="shield-checkmark-outline" size={21} color={accent.color} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[M3_TYPE.bodyLarge, { color: colors.text }]}>DNS over HTTPS</Text>
            <Text style={[M3_TYPE.bodySmall, { color: colors.textMuted, marginTop: 2 }]}>
              {settings.warpEnabled
                ? 'Managed by Cloudflare WARP (resolved remotely)'
                : settings.byeDpiEnabled
                  ? 'Works in synergy with ByeDPI for DNS privacy'
                  : 'Encrypt DNS queries with secure resolver'}
            </Text>
          </View>
        </View>

        <DropdownField
          value={settings.dohProvider}
          options={DOH_PROVIDERS}
          onChange={(value) => updateSettings({ dohProvider: value })}
        />

        {settings.dohProvider === 'custom' && !settings.warpEnabled ? (
          <View style={[styles.customWrap, { borderTopColor: colors.border }]}>
            <Text style={[M3_TYPE.labelMedium, { color: colors.textMuted, marginBottom: 8 }]}>Custom DoH URL</Text>
            <View style={styles.customRow}>
              <TextInput
                value={customUrl}
                onChangeText={(value) => {
                  setCustomUrl(value);
                  updateSettings({ dohCustomUrl: value });
                }}
                placeholder="https://dns.example.com/dns-query"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                style={[styles.input, { backgroundColor: colors.surfaceContainerHighest, borderColor: colors.border, color: colors.text }]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Apply"
                onPress={() => updateSettings({ dohCustomUrl: customUrl })}
                style={[styles.applyBtn, { backgroundColor: accent.color }]}>
                <Text style={[M3_TYPE.labelMedium, { color: '#08080F', fontWeight: '700' }]}>Apply</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <ConnectionToggleRow
        title="WebView Proxy"
        description="Route in-app WebView traffic through DoH, WARP, or ByeDPI"
        icon="globe-outline"
        value={settings.webViewProxyEnabled ?? true}
        onValueChange={async (value) => {
          updateSettings({ webViewProxyEnabled: value });
          await setWebViewProxyEnabled(value);
        }}
      />
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <ConnectionToggleRow
        title="External Player Proxy"
        description="Relay external player streams through DoH, WARP, or ByeDPI"
        icon="play-circle-outline"
        value={settings.externalPlayerProxyEnabled ?? true}
        onValueChange={async (value) => {
          updateSettings({ externalPlayerProxyEnabled: value });
          await setExternalPlayerProxyEnabled(value);
        }}
      />
    </>
  );
}

function ConnectionToggleRow({
  title,
  description,
  icon,
  value,
  port,
  onValueChange,
}: {
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  value: boolean;
  port?: number;
  onValueChange: (value: boolean) => void;
}) {
  const { colors, accent } = useTheme();
  return (
    <View style={styles.row}>
      <View style={[styles.iconWrap, { backgroundColor: accent.soft }]}>
        <Ionicons name={icon} size={20} color={accent.color} />
      </View>
      <View style={styles.textWrap}>
        <View style={styles.titleRow}>
          <Text style={[M3_TYPE.titleMedium, { color: colors.text }]}>{title}</Text>
          {value && port ? (
            <View style={[styles.activeBadge, { backgroundColor: accent.soft }]}>
              <Text style={[M3_TYPE.labelSmall, { color: accent.color, fontSize: 10 }]}>
                {`Active :${port}`}
              </Text>
            </View>
          ) : null}
        </View>
        <Text style={[M3_TYPE.bodyMedium, { color: colors.textMuted, marginTop: 2 }]}>{description}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.borderStrong, true: accent.soft }}
        thumbColor={value ? accent.color : colors.textFaint}
        ios_backgroundColor={colors.borderStrong}
      />
    </View>
  );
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
  iconWrap: { width: 38, height: 38, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  textWrap: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  activeBadge: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  input: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: '600',
  },
  divider: { height: 1, marginHorizontal: spacing.md },
  dohHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingTop: spacing.md },
  dohIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  customWrap: { borderTopWidth: 1, marginTop: 14, paddingTop: 14, paddingHorizontal: spacing.md },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  applyBtn: { borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, justifyContent: 'center', alignItems: 'center' },
  argsToggleWrap: { paddingLeft: 62, paddingRight: spacing.md, paddingBottom: spacing.md },
  argsToggle: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  argsBox: { marginTop: spacing.sm },
  argsLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  presetChip: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 4 },
  argsInputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 4 },
  argsInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
    minHeight: 48,
    textAlignVertical: 'top',
  },
  saveBtn: { borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, justifyContent: 'center', alignItems: 'center' },
});
