import Constants from 'expo-constants';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import { useCallback, useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp, useTheme } from '../../context/AppContext';
import { AppScreen } from '../../components/common/AppScreen';
import AppDialog, { type AppDialogAction, type AppDialogVariant } from '../../components/AppDialog';
import { SettingsGroup } from '../../components/SettingsGroup';
import { SettingRow } from '../../components/SettingRow';
import { TVFocusable } from '../../components/tv';
import { M3_TYPE, radii, spacing } from '../../theme';
import { selectUpdate, type AppRelease } from '../../lib/services/appUpdateReleases';
import { clearLogs, isDetailedLoggingEnabled, setDetailedLogging, shareLogs } from '../../lib/services/appLog';
import {
  canInstallApk,
  isInAppUpdateSupported,
  launchApkInstaller,
  requestInstallPermission,
} from '../../lib/services/updateInstaller';
import { notificationService } from '../../lib/services/Notification';
import { settingsStorage } from '../../lib/storage/ProvidersStorage';

import { showAppDialog } from '../../lib/zustand/appDialogStore';

const REPO = 'vexo-org/Astra-app';

const CHANNELS = [
  { value: 'stable' as const, label: 'Stable', description: 'Receive stable releases only.' },
  { value: 'beta' as const, label: 'Beta', description: 'Receive stable releases and prereleases.' },
];

export async function checkForAppUpdate(params: {
  version: string;
  settings: {
    updateChannel: 'stable' | 'beta';
    autoDownloadUpdates: boolean;
  };
}): Promise<boolean> {
  console.log('[checkForAppUpdate] Starting check with params:', params);
  const beta = params.settings.updateChannel === 'beta';
  const endpoint = beta ? 'releases?per_page=100' : 'releases/latest';
  const res = await fetch(`https://api.github.com/repos/${REPO}/${endpoint}`);
  console.log('[checkForAppUpdate] GitHub response status:', res.status);
  if (res.status === 403 || res.status === 429) {
    throw new Error('GitHub API rate limit exceeded. Please wait a few minutes.');
  }
  if (!res.ok) {
    throw new Error(`Update check failed (${res.status}).`);
  }
  const json = await res.json();
  console.log('[checkForAppUpdate] GitHub response:', json);
  const releases: AppRelease[] = beta ? json : [json];
  const found = selectUpdate(releases, params.version, beta);
  console.log('[checkForAppUpdate] selectUpdate result:', found);
  if (!found) {
    console.log('[checkForAppUpdate] No update found');
    return false;
  }
  console.log('[checkForAppUpdate] Update found:', found.tag_name);
  const withV = (v: string) => (v.startsWith('v') ? v : `v${v}`);
  const apkAsset = found.assets?.find((a) => a.name?.toLowerCase().endsWith('.apk'));
  const githubAction = {
    label: 'Open GitHub release',
    onPress: () => void Linking.openURL(found.html_url).catch(() => {}),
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
            onPress: () => void Linking.openURL(apkAsset!.browser_download_url).catch(() => {}),
          },
        ]
      : [{ label: 'Cancel' }, { ...githubAction, variant: 'primary' }],
  });
  return true;
}

interface DialogState {
  title: string;
  message: string;
  messageFormat?: 'plain' | 'markdown';
  progress?: number | null;
  variant?: AppDialogVariant;
  actions: AppDialogAction[];
  onDismiss?: () => void;
}

export default function AboutSettings() {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const { data, updateSettings } = useApp();
  const settings = data.settings;
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const [checking, setChecking] = useState(false);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [error, setError] = useState('');
  const [channelOpen, setChannelOpen] = useState(false);
  const [detailed, setDetailed] = useState(isDetailedLoggingEnabled());
  const [exporting, setExporting] = useState(false);
  const [clearing, setClearing] = useState(false);

  const downloadUpdate = useCallback(async (url: string, name: string) => {
    let cancelled = false;
    let job: FileSystem.DownloadResumable | undefined;
    let notificationsAllowed = false;
    let lastNotificationAt = 0;
    let progressNotifications: Promise<void> = Promise.resolve();

    const updateId = `update-${Date.now()}`;
    const filePath = `${FileSystem.cacheDirectory}${updateId}-${name}`;

    const deletePartial = async () => {
      try {
        if (await FileSystem.getInfoAsync(filePath)) {
          await FileSystem.deleteAsync(filePath, { idempotent: true });
        }
      } catch {}
    };

    const doInstall = async (allowed: boolean) => {
      setDialog({
        title: 'Update downloaded',
        message: allowed ? 'Opening installer…' : 'Opening Android settings…',
        actions: [{ label: 'Close' }],
      });
      try {
        const hasPermission = await canInstallApk();
        if (hasPermission) {
          await launchApkInstaller(filePath);
          showInstall(true);
        } else {
          // If we had permission before but lost it, or never had it
          const granted = await requestInstallPermission();
          showInstall(granted);
        }
      } catch {
        showInstall(
          allowed,
          allowed ? 'Could not open the installer. Try again.' : 'Could not open Android settings. Try again.',
        );
      }
    };

    const showInstall = (allowed: boolean, err?: string) => {
      setDialog({
        title: 'Update downloaded',
        message:
          err ??
          (allowed
            ? 'The update is ready to install.'
            : 'Allow Astra to install unknown apps in Android settings, then return here to install the update.'),
        actions: [
          { label: 'Close' },
          {
            label: allowed ? 'Install' : 'Allow permission',
            variant: 'primary',
            dismissOnPress: false,
            onPress: () => void doInstall(allowed),
          },
        ],
      });
    };

    const showProgress = (written: number, total: number) => {
      if (cancelled) return;
      const progress = total > 0 ? Math.min(written / total, 1) : null;
      const message =
        progress === null
          ? written > 0
            ? `${(written / 1048576).toFixed(1)} MB downloaded`
            : 'Preparing download…'
          : `${Math.floor(progress * 100)}% downloaded`;
      setDialog({
        title: 'Downloading update',
        message,
        progress,
        actions: [{ label: 'Cancel' }],
        onDismiss: () => {
          cancelled = true;
          try {
            job?.pauseAsync();
          } catch {}
        },
      });

      const now = Date.now();
      if (!notificationsAllowed || now - lastNotificationAt < 1000) return;
      lastNotificationAt = now;
      progressNotifications = progressNotifications
        .then(() =>
          notificationService.displayUpdateNotification({
            id: updateId,
            title: 'Downloading update',
            body: message,
            onlyAlertOnce: true,
            progress: {
              current: Math.floor((progress ?? 0) * 100),
              max: 100,
              indeterminate: progress === null,
            },
          }),
        )
        .catch(() => {});
    };

    showProgress(0, 0);
    try {
      notificationsAllowed = await notificationService.requestPermission().catch(() => false);
      if (cancelled) return;
      showProgress(0, 0);
      job = FileSystem.createDownloadResumable(url, filePath, {}, (p) =>
        showProgress(p.totalBytesWritten, p.totalBytesExpectedToWrite),
      );
      const res = await job.downloadAsync();
      if (!res || res.status !== 200) {
        throw new Error(`Incomplete APK download (HTTP ${res?.status ?? 'error'})`);
      }
      if (cancelled) {
        await deletePartial();
        return;
      }
    } catch {
      await deletePartial();
      if (!cancelled) {
        setDialog({
          title: 'Update download failed',
          message: 'Check your connection and try again.',
          variant: 'error',
          actions: [
            { label: 'Close' },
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
          .catch(() => {});
      }
    }

    if (notificationsAllowed) {
      void notificationService
        .displayUpdateNotification({
          id: 'downloadComplete',
          title: 'Update downloaded',
          body: 'Tap to install',
          data: { filePath, action: 'install' },
        })
        .catch(() => {});
    }

    const allowed = await canInstallApk().catch(() => false);
    showInstall(allowed);
  }, []);

  const checkForUpdate = useCallback(async () => {
    if (checking) return;
    setChecking(true);
    setError('');
    try {
      const beta = settings.updateChannel === 'beta';
      const endpoint = beta ? 'releases?per_page=100' : 'releases/latest';
      const res = await fetch(`https://api.github.com/repos/${REPO}/${endpoint}`);
      if (res.status === 403 || res.status === 429) {
        setError('GitHub API rate limit exceeded. Please wait a few minutes.');
        return;
      }
      if (!res.ok) {
        setError(`Update check failed (${res.status}).`);
        return;
      }
      const json = await res.json();
      const releases: AppRelease[] = beta ? json : [json];
      const found = selectUpdate(releases, version, beta);
      if (!found) {
        setError('App is up to date');
        return;
      }
      const withV = (v: string) => (v.startsWith('v') ? v : `v${v}`);
      const apkAsset = found.assets?.find((a) => a.name?.toLowerCase().endsWith('.apk'));
      const githubAction: AppDialogAction = {
        label: 'Open GitHub release',
        onPress: () => void Linking.openURL(found.html_url).catch(() => {}),
      };
      const inApp = isInAppUpdateSupported() && settings.autoDownloadUpdates && !!apkAsset;
      setDialog({
        title: `Update ${withV(version)} -> ${withV(found.tag_name)}`,
        message: found.body ?? found.name ?? 'No release notes.',
        messageFormat: 'markdown',
        actions: inApp
          ? [
              githubAction,
              {
                label: 'Download',
                variant: 'primary',
                dismissOnPress: false,
                onPress: () => void downloadUpdate(apkAsset!.browser_download_url, apkAsset!.name ?? 'update.apk'),
              },
            ]
          : [{ label: 'Cancel' }, { ...githubAction, variant: 'primary' }],
      });
    } catch (e) {
      setError('Failed to check for update');
    } finally {
      setChecking(false);
    }
  }, [checking, settings.updateChannel, settings.autoDownloadUpdates, version, downloadUpdate]);

  const handleExportLogs = async () => {
    setExporting(true);
    try {
      await shareLogs();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not export logs');
    } finally {
      setExporting(false);
    }
  };

  const handleClearLogs = async () => {
    setClearing(true);
    try {
      await clearLogs();
      setError('Logs cleared');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not clear logs');
    } finally {
      setClearing(false);
    }
  };

  return (
    <AppScreen>
      {/* Header (Vega style) */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
        <TVFocusable
          accessibilityLabel="Go back"
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          borderRadius={22}
          style={{
            alignItems: 'center',
            height: 44,
            justifyContent: 'center',
            marginRight: 10,
            width: 44,
          }}>
          <Ionicons name="arrow-back" size={28} color={colors.text} />
        </TVFocusable>
        <Text style={[M3_TYPE.headlineLargeEmphasized, { color: colors.text }]}>About & updates</Text>
      </View>
      <Text style={[M3_TYPE.bodyLarge, { color: colors.textMuted, marginBottom: spacing.lg }]}>
        App information and updates
      </Text>

      <SettingsGroup title="App">
        <SettingRow title="Version" description={`ASTRA ${version}`} icon="information-outline" divider />
        <SettingRow
          title="Download updates in Astra"
          description="Download releases in Astra when you select Update"
          icon="download-outline"
          value={settings.autoDownloadUpdates}
          onValueChange={(value) => updateSettings({ autoDownloadUpdates: value })}
        />
        <SettingRow
          title="Check on startup"
          description="Look for a new release when Astra opens"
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
        {!!error && (
          <View style={styles.block}>
            <Text style={[M3_TYPE.bodyMedium, { color: colors.textMuted }]}>{error}</Text>
          </View>
        )}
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
          onPress={exporting || clearing ? undefined : () => void handleExportLogs()}
        />
        <SettingRow
          title="Clear logs"
          description="Clear old logs before reproducing a problem."
          icon="trash-outline"
          onPress={exporting || clearing ? undefined : () => void handleClearLogs()}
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

      {/* Update / download dialog (Vega style) */}
      <AppDialog
        visible={!!dialog}
        title={dialog?.title ?? ''}
        message={dialog?.message ?? ''}
        messageFormat={dialog?.messageFormat}
        progress={dialog?.progress}
        variant={dialog?.variant}
        primary={colors.primary}
        actions={dialog?.actions}
        onDismiss={() => {
          const current = dialog;
          setDialog(null);
          current?.onDismiss?.();
        }}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  block: { padding: 12 },
  backdrop: { flex: 1, backgroundColor: '#00000088', justifyContent: 'center', paddingHorizontal: spacing.xl },
  sheet: { borderRadius: radii.lg, padding: spacing.xl },
  option: { minHeight: 56, padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});