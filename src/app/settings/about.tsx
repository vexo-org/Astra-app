import Constants from 'expo-constants';
import { useCallback, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, ToastAndroid, View, Modal } from 'react-native';
import * as RNFS from '@dr.pogodin/react-native-fs';
import { useApp, useTheme } from '../../context/AppContext';
import { AppScreen } from '../../components/common/AppScreen';
import { SettingsGroup } from '../../components/SettingsGroup';
import { SettingRow } from '../../components/SettingRow';
import { TVFocusable } from '../../components/tv';
import { M3_TYPE, radii, spacing } from '../../theme';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { selectUpdate, type AppRelease } from '../../lib/services/appUpdateReleases';
import { clearLogs, isDetailedLoggingEnabled, setDetailedLogging, shareLogs } from '../../lib/services/appLog';
import {
  checkForOtaUpdate,
  downloadAndApplyOta,
  formatOtaProvenance,
  getInstalledOtaMetadata,
  openOtaOnGitHub,
  type OtaCheckResult,
} from '../../lib/services/otaUpdateService';
import { isInAppUpdateSupported } from '../../lib/services/updateInstaller';
import { notificationService } from '../../lib/services/Notification';
import { useAppDialogStore, showAppDialog } from '../../lib/zustand/appDialogStore';

const REPO = 'vexo-org/Astra-app';

const CHANNELS = [
  { value: 'stable' as const, label: 'Stable', description: 'Receive stable releases only.' },
  { value: 'beta' as const, label: 'Beta', description: 'Receive stable releases and prereleases.' },
];

const Toast = {
  SHORT: ToastAndroid.SHORT,
  LONG: ToastAndroid.LONG,
  show(message: string, duration = ToastAndroid.SHORT) {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, duration);
    } else {
      alert(message);
    }
  },
};

const deletePartialFile = async (filePath: string) => {
  try {
    if (await RNFS.exists(filePath)) {
      await RNFS.unlink(filePath);
    }
  } catch {}
};

async function downloadUpdate(url: string, name: string): Promise<void> {
  let currentDialog: any;
  let cancelDownload: (() => void) | undefined;

  const show = (dialog: any) => {
    if (currentDialog && useAppDialogStore.getState().dialog !== currentDialog) {
      return;
    }
    currentDialog = dialog;
    showAppDialog(dialog);
  };

  const updateId = `update-${Date.now()}`;
  const filePath = `${RNFS.CachesDirectoryPath}/${updateId}-${name}`;
  const showInstall = (allowed: boolean, error?: string) => {
    let opening = false;
    show({
      title: 'Update downloaded',
      message: error ?? (allowed
        ? 'The update is ready to install.'
        : 'Allow Veda to install unknown apps in Android settings, then return here to install the update.'),
      actions: [
        {label: 'Close'},
        {
          label: allowed ? 'Install' : 'Allow permission',
          variant: 'primary',
          dismissOnPress: false,
          onPress: async () => {
            if (opening || useAppDialogStore.getState().dialog !== currentDialog) {
              return;
            }
            opening = true;
            show({
              title: 'Update downloaded',
              message: allowed ? 'Opening installer…' : 'Opening Android settings…',
              actions: [{label: 'Close'}],
            });
            try {
              const hasPermission = await notificationService.hasUnknownAppSourcesPermission();
              if (useAppDialogStore.getState().dialog !== currentDialog) {
                return;
              }
              if (allowed && hasPermission) {
                await notificationService.launchApkInstaller(filePath);
                showInstall(true);
              } else {
                showInstall(hasPermission || (!allowed &&
                  await notificationService.requestUnknownAppSourcesPermission()));
              }
            } catch (error) {
              console.warn('[update] Install action failed:', error);
              showInstall(allowed, allowed
                ? 'Could not open the installer. Try again.'
                : 'Could not open Android settings. Try again.');
            }
          },
        },
      ],
    });
  };

  let expectedSize = 0;
  let cancelled = false;
  let notificationsAllowed = false;
  let lastNotificationAt = 0;
  let progressNotifications = Promise.resolve();

  const showProgress = (written: number, total: number) => {
    if (cancelled) return;

    const progress = total > 0 ? Math.min(written / total, 1) : null;
    const message = progress === null
      ? written > 0 ? `${(written / 1048576).toFixed(1)} MB downloaded` : 'Preparing download…'
      : `${Math.floor(progress * 100)}% downloaded`;
    show({
      title: 'Downloading update',
      message,
      progress,
      onDismiss: () => {
        cancelled = true;
        cancelDownload?.();
      },
      actions: [{label: 'Cancel'}],
    });

    const now = Date.now();
    if (!notificationsAllowed || now - lastNotificationAt < 1000) return;
    lastNotificationAt = now;
    progressNotifications = progressNotifications
      .then(() => notificationService.displayUpdateNotification({
        id: updateId,
        title: 'Downloading update',
        body: message,
        onlyAlertOnce: true,
        progress: {current: Math.floor((progress ?? 0) * 100), max: 100, indeterminate: progress === null},
      }))
      .catch(error => console.warn('[update] Progress notification failed:', error));
  };

  showProgress(0, 0);
  try {
    notificationsAllowed = await notificationService.requestPermission().catch(() => false);
    if (cancelled || useAppDialogStore.getState().dialog !== currentDialog) return;
    showProgress(0, 0);
    const {jobId, promise} = RNFS.downloadFile({
      fromUrl: url,
      progressInterval: 250,
      toFile: filePath,
      begin: (res: { contentLength: number }) => {
        expectedSize = res.contentLength;
        showProgress(0, expectedSize);
      },
      progress: (res: { bytesWritten: number; contentLength: number }) => showProgress(res.bytesWritten, res.contentLength),
    });
    cancelDownload = () => {
      RNFS.stopDownload(jobId);
    };

    const res = await promise;
    if (res.statusCode !== 200 || res.bytesWritten <= 0 ||
        (expectedSize > 0 && res.bytesWritten !== expectedSize)) {
      throw new Error(`Incomplete APK download (HTTP ${res.statusCode})`);
    }
    cancelDownload = undefined;
    if (cancelled || useAppDialogStore.getState().dialog !== currentDialog) {
      await deletePartialFile(filePath);
      return;
    }
  } catch (error) {
    await deletePartialFile(filePath);
    if (!cancelled) {
      console.warn('[update] Download failed:', error);
      show({
        title: 'Update download failed',
        message: 'Check your connection and try again.',
        variant: 'error',
        actions: [
          {label: 'Close'},
          {
            label: 'Retry',
            variant: 'primary',
            dismissOnPress: false,
            onPress: () => void downloadUpdate(url, name),
          },
        ],
      });
    }
    return;
  } finally {
    if (notificationsAllowed && lastNotificationAt > 0) {
      void progressNotifications
        .then(() => notificationService.cancelNotification(updateId))
        .catch(error => console.warn('[update] Could not clear progress notification:', error));
    }
  }

  if (notificationsAllowed) {
    void notificationService.displayUpdateNotification({
      id: 'downloadComplete',
      title: 'Update downloaded',
      body: 'Tap to install',
      data: {filePath, action: 'install'},
    }).catch(error => console.warn('[update] Completion notification failed:', error));
  }

  const allowed = await notificationService.hasUnknownAppSourcesPermission().catch(error => {
    console.warn('[update] Permission check failed:', error);
    return false;
  });
  showInstall(allowed);
}

export async function checkForAppUpdate(params: {
  version: string;
  settings: {
    updateChannel: 'stable' | 'beta';
    autoDownloadUpdates: boolean;
  };
  showToast?: boolean;
}): Promise<boolean> {
  console.log('[checkForAppUpdate] Starting check with params:', params);
  const beta = params.settings.updateChannel === 'beta';
  const endpoint = beta ? 'releases?per_page=100' : 'releases/latest';
  const res = await fetch(`https://api.github.com/repos/${REPO}/${endpoint}`);
  console.log('[checkForAppUpdate] GitHub response status:', res.status);
  if (res.status === 403 || res.status === 429) {
    if (params.showToast !== false) Toast.show('GitHub API rate limit exceeded. Please wait a few minutes.', Toast.LONG);
    throw new Error('GitHub API rate limit exceeded. Please wait a few minutes.');
  }
  if (!res.ok) {
    if (params.showToast !== false) Toast.show('Failed to check for update', Toast.SHORT);
    throw new Error(`Update check failed (${res.status}).`);
  }
  const json = await res.json();
  console.log('[checkForAppUpdate] GitHub response:', json);
  const releases: AppRelease[] = beta ? json : [json];
  const found = selectUpdate(releases, params.version, beta);
  console.log('[checkForAppUpdate] selectUpdate result:', found);
  if (!found) {
    console.log('[checkForAppUpdate] No update found');
    if (params.showToast !== false) Toast.show('App is up to date', Toast.SHORT);
    return false;
  }
  console.log('[checkForAppUpdate] Update found:', found.tag_name);
  const withV = (v: string) => (v.startsWith('v') ? v : `v${v}`);
  const apkAsset = found.assets?.find((a) => a.name?.toLowerCase().endsWith('.apk'));
  const githubAction = {
    label: 'Open GitHub release',
    onPress: () => void Linking.openURL(found.html_url).catch(() => {
      Toast.show('Could not open the GitHub release', Toast.SHORT);
    }),
  };
  const inApp = isInAppUpdateSupported() && params.settings.autoDownloadUpdates && !!apkAsset;
  showAppDialog({
    title: `Update ${withV(params.version)} -> ${withV(found.tag_name)}`,
    message: found.body ?? found.name ?? 'No release notes.',
    messageFormat: 'markdown',
    primary: '#FFB4A8', // primary color for AppDialog
    actions: inApp
      ? [
        githubAction,
        {
          label: 'Download',
          variant: 'primary',
          dismissOnPress: false,
          onPress: () => void downloadUpdate(apkAsset!.browser_download_url, apkAsset!.name),
        },
      ]
      : [{ label: 'Cancel' }, { ...githubAction, variant: 'primary' }],
  });
  Toast.show('New update available', Toast.SHORT);
  return true;
}

export default function AboutSettings({ navigation }: { navigation: any }) {
  const { colors } = useTheme();
  const { data, updateSettings } = useApp();
  const settings = data.settings;
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const [checking, setChecking] = useState(false);
  const [channelOpen, setChannelOpen] = useState(false);
  const [detailed, setDetailed] = useState(isDetailedLoggingEnabled());
  const [exporting, setExporting] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [otaLoading, setOtaLoading] = useState(false);
  const [otaResult, setOtaResult] = useState<OtaCheckResult | null>(null);
  const installedOta = getInstalledOtaMetadata();

  const handleOtaCheck = useCallback(async () => {
    setOtaLoading(true);
    const result = await checkForOtaUpdate({ manual: true, setLoading: setOtaLoading });
    setOtaResult(result);
  }, []);

  const checkForUpdate = useCallback(async () => {
    if (checking) return;
    setChecking(true);
    try {
      await checkForAppUpdate({
        version,
        settings: {
          updateChannel: settings.updateChannel,
          autoDownloadUpdates: settings.autoDownloadUpdates,
        },
        showToast: true,
      });
    } catch (e) {
      // Error toasts are handled inside checkForAppUpdate
    } finally {
      setChecking(false);
    }
  }, [checking, settings.updateChannel, settings.autoDownloadUpdates, version]);

  const handleExportLogs = async () => {
    setExporting(true);
    try {
      await shareLogs();
      Toast.show('Logs exported', Toast.SHORT);
    } catch (e) {
      Toast.show(e instanceof Error ? e.message : 'Could not export logs', Toast.SHORT);
    } finally {
      setExporting(false);
    }
  };

  const handleClearLogs = async () => {
    setClearing(true);
    try {
      await clearLogs();
      Toast.show('Logs cleared', Toast.SHORT);
    } catch (e) {
      Toast.show(e instanceof Error ? e.message : 'Could not clear logs', Toast.SHORT);
    } finally {
      setClearing(false);
    }
  };

  return (
    <AppScreen>
      <View style={styles.headerBlock}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
          <Pressable
            accessibilityLabel="Go back"
            accessibilityRole="button"
            onPress={() => navigation.back()}
            style={{
              alignItems: 'center',
              borderRadius: 22,
              height: 44,
              justifyContent: 'center',
              marginRight: 10,
              width: 44,
            }}>
            <MaterialCommunityIcons name="arrow-left" size={28} color={colors.text} />
          </Pressable>
          <Text style={[M3_TYPE.headlineLarge, { color: colors.text }]}>About & updates</Text>
        </View>
        <Text style={[M3_TYPE.bodyLarge, { color: colors.textMuted, marginTop: 4 }]}>App information and updates</Text>
      </View>

      <SettingsGroup title="App">
        <SettingRow title="Version" description={`VEDA ${version}`} icon="information-outline" divider />
        <SettingRow
          title="Download updates in Veda"
          description="Download releases in Veda when you select Update"
          icon="download-outline"
          value={settings.autoDownloadUpdates}
          onValueChange={(value) => updateSettings({ autoDownloadUpdates: value })}
        />
        <SettingRow
          title="Check on startup"
          description="Look for a new release when Veda opens"
          icon="scan-outline"
          value={settings.autoCheckUpdates}
          onValueChange={(value) => updateSettings({ autoCheckUpdates: value })}
        />
        <SettingRow
          title="Update channel"
          description={settings.updateChannel === 'beta' ? 'Beta' : 'Stable'}
          icon="git-branch-outline"
          onPress={() => setChannelOpen(true)}
        />
        <SettingRow
          title="Check for updates"
          description={checking ? 'Checking…' : 'Compare this build with the latest release'}
          icon="refresh"
          onPress={checking ? undefined : () => void checkForUpdate()}
          divider={false}
        />
      </SettingsGroup>

      <SettingsGroup title="OTA updates">
        <SettingRow
          title="OTA updates"
          description="Check for verified JS & UI updates from GitHub Releases on startup"
          icon="cloud-download-outline"
          value={settings.otaUpdates}
          onValueChange={(value) => updateSettings({ otaUpdates: value })}
        />
        <SettingRow
          title="Check for OTA update"
          description={otaLoading ? 'Checking…' : 'Fetch and verify the latest signed OTA manifest from GitHub'}
          icon="cloud-download-outline"
          value={false}
          onValueChange={() => void handleOtaCheck()}
          divider={false}
        />
        <SettingRow
          title="Current bundle"
          description={
            installedOta
              ? `OTA ${installedOta.shortSha || 'verified'} · Verified from GitHub`
              : `Built-in (v${version})`
          }
          icon="shield-checkmark-outline"
          value={false}
          onValueChange={() =>
            setOtaResult(
              installedOta
                ? { status: 'available', ota: installedOta }
                : { status: 'unavailable', reason: 'Running the built-in bundle' },
            )
          }
          divider={false}
        />
      </SettingsGroup>

      <SettingsGroup title="Troubleshooting">
        <SettingRow
          title="Detailed logging"
          description="Records more detail for bug reports. Keeps up to 2 MB of logs. Turns off after 24 hours."
          icon="bug-outline"
          value={detailed}
          onValueChange={(value) => {
            setDetailed(value);
            setDetailedLogging(value);
          }}
        />
        <SettingRow
          title="Export logs"
          description="Share recent app logs with the developer. Links and sign-in data are removed."
          icon="share-outline"
          value={false}
          onValueChange={() => void handleExportLogs()}
        />
        <SettingRow
          title="Clear logs"
          description="Clear old logs before reproducing a problem."
          icon="trash-outline"
          value={false}
          onValueChange={() => void handleClearLogs()}
          divider={false}
        />
        {exporting || clearing ? (
          <View style={styles.block}>
            <Text style={[M3_TYPE.bodyMedium, { color: colors.textMuted }]}>
              {exporting ? 'Exporting…' : 'Clearing…'}
            </Text>
          </View>
        ) : null}
      </SettingsGroup>

      {/* Update channel chooser */}
      <Modal visible={channelOpen} transparent animationType="fade" onRequestClose={() => setChannelOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setChannelOpen(false)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.surfaceAlt }]} onPress={(e) => e.stopPropagation()}>
            <Text style={[M3_TYPE.titleLarge, { color: colors.text, marginBottom: spacing.md }]}>Update channel</Text>
            {CHANNELS.map((c) => {
              const checked = settings.updateChannel === c.value;
              return (
                <TVFocusable
                  key={c.value}
                  accessibilityRole="radio"
                  accessibilityLabel={c.label}
                  accessibilityState={{ checked }}
                  hasTVPreferredFocus={checked}
                  onPress={() => {
                    updateSettings({ updateChannel: c.value });
                    setChannelOpen(false);
                  }}
                  borderRadius={12}
                  style={[styles.option, { backgroundColor: checked ? colors.surfaceAlt : 'transparent' }]}>
                  <Text style={[M3_TYPE.bodyLarge, { color: checked ? colors.primary : colors.text, flex: 1 }]}>{c.label}</Text>
                  <Text style={[M3_TYPE.bodyMedium, { color: colors.textMuted, flex: 2 }]}>{c.description}</Text>
                </TVFocusable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      {/* OTA result */}
      <Modal visible={!!otaResult} transparent animationType="fade" onRequestClose={() => setOtaResult(null)}>
        <Pressable style={styles.backdrop} onPress={() => setOtaResult(null)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.surfaceAlt }]} onPress={(e) => e.stopPropagation()}>
            <Text style={[M3_TYPE.titleLarge, { color: colors.text, marginBottom: spacing.md }]}>
              {otaResult?.status === 'available'
                ? installedOta
                  ? `Installed OTA (${installedOta.shortSha || 'verified'})`
                  : 'OTA update available'
                : otaResult?.status === 'up-to-date'
                  ? 'App is up to date'
                  : 'OTA updates'}
            </Text>
            <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ gap: spacing.xs }}>
              <Text style={[M3_TYPE.bodyMedium, { color: colors.textMuted, lineHeight: 19 }]}>
                {otaResult?.status === 'available'
                  ? formatOtaProvenance(otaResult.ota) || 'A new version is ready to install.'
                  : otaResult?.status === 'up-to-date'
                    ? 'You are running the latest OTA bundle.'
                    : otaResult?.status === 'unavailable'
                      ? otaResult.reason
                      : ''}
              </Text>
            </ScrollView>
            {otaResult?.status === 'available' && !installedOta ? (
              <View style={styles.actions}>
                <TVFocusable
                  accessibilityRole="button"
                  accessibilityLabel="Open on GitHub"
                  onPress={() => openOtaOnGitHub(otaResult.ota)}
                  borderRadius={12}
                  style={[styles.action, { borderColor: colors.border }]}>
                  <Text style={[M3_TYPE.bodyLarge, { color: colors.text }]}>Open on GitHub</Text>
                </TVFocusable>
                <TVFocusable
                  accessibilityRole="button"
                  accessibilityLabel="Update"
                  onPress={() => {
                    setOtaResult(null);
                    void downloadAndApplyOta();
                  }}
                  borderRadius={12}
                  style={[styles.action, styles.primaryAction, { backgroundColor: colors.primary }]}>
                  <Text style={[M3_TYPE.bodyLarge, { color: colors.onPrimary }]}>Update</Text>
                </TVFocusable>
              </View>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  headerBlock: { marginBottom: spacing.xl },
  block: { padding: 12 },
  backdrop: { flex: 1, backgroundColor: '#00000088', justifyContent: 'center', paddingHorizontal: spacing.xl },
  sheet: { borderRadius: radii.lg, padding: spacing.xl },
  option: { minHeight: 56, padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  action: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
  },
  primaryAction: { borderWidth: 0 },
});