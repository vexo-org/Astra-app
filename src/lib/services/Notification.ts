import notifee, {
  AndroidForegroundServiceType,
  AndroidGroupAlertBehavior,
  AndroidImportance,
  AndroidLaunchActivityFlag,
  AuthorizationStatus,
  type EventDetail,
  type EventType,
} from '@notifee/react-native';
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { mainStorage } from '../storage/storageService';

export interface NotificationAction {
  title: string;
  pressAction: { id: string };
}

export interface NotificationOptions {
  id: string;
  title: string;
  body: string;
  smallIcon?: string;
  color?: string;
  data?: Record<string, string | number | object>;
  progress?: {
    max: number;
    current: number;
    indeterminate?: boolean;
  };
  onlyAlertOnce?: boolean;
  actions?: NotificationAction[];
  groupId?: string;
  sortKey?: string;
  groupSummary?: boolean;
  groupAlertBehavior?: AndroidGroupAlertBehavior;
  asForegroundService?: boolean;
}

const DOWNLOAD_GROUP = 'veda-downloads';
const DOWNLOAD_QUEUED_GROUP = 'veda-downloads-queued';
const DOWNLOAD_COMPLETE_GROUP = 'veda-downloads-completed';

function downloadSortKey(downloadId: string): string {
  return downloadId.replace(/_E(\d+)$/, (_, num) => `_E${num.padStart(5, '0')}`);
}

const LAUNCHER_ICON_COLORS: Record<string, string> = {
  white: '#FFFFFF',
  tomato: '#FF6347',
  gray: '#9E9E9E',
  blue: '#2196F3',
  lavender: '#B2A4D4',
};

class NotificationService {
  private _defaultChannelId = 'default';
  private _updateChannelId = 'update';
  private _downloadChannelId = 'download';
  private _downloadForegroundId = 'downloadForegroundService';
  private initialized = false;
  private permissionRequest?: Promise<boolean>;
  private readonly notificationOperations = new Map<string, Promise<void>>();
  private readonly _activeForegroundTasks = new Set<string>();

  private getLauncherIconColor(): string {
    try {
      const raw = mainStorage.getString('veda.app-data.v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        const icon = parsed?.settings?.launcherIcon || 'white';
        return LAUNCHER_ICON_COLORS[icon] || '#FFFFFF';
      }
    } catch {}
    return '#FFFFFF';
  }

  constructor() {
    this.initialize();
  }

  private async initialize() {
    if (this.initialized) return;
    try {
      await notifee.createChannel({
        id: this._defaultChannelId,
        name: 'Default Notifications',
        importance: AndroidImportance.DEFAULT,
      });
      await notifee.createChannel({
        id: this._updateChannelId,
        name: 'Update Notifications',
        importance: AndroidImportance.DEFAULT,
        description: 'Notifications for provider updates',
      });
      await notifee.createChannel({
        id: this._downloadChannelId,
        name: 'Downloads',
        importance: AndroidImportance.HIGH,
        description: 'Download progress and completion',
      });
      this.initialized = true;
    } catch (error) {
      console.error('Failed to initialize notification service:', error);
    }
  }

  private async ensureInitialized() {
    if (!this.initialized) {
      await this.initialize();
    }
  }

  async requestPermission(): Promise<boolean> {
    if (this.permissionRequest) return this.permissionRequest;
    this.permissionRequest = (async () => {
      await this.ensureInitialized();
      const current = await notifee.getNotificationSettings();
      if (
        current.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
        current.authorizationStatus === AuthorizationStatus.PROVISIONAL
      ) {
        return true;
      }
      const requested = await notifee.requestPermission();
      return (
        requested.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
        requested.authorizationStatus === AuthorizationStatus.PROVISIONAL
      );
    })();
    try {
      return await this.permissionRequest;
    } finally {
      this.permissionRequest = undefined;
    }
  }

  async displayNotification(
    options: NotificationOptions,
    channelId?: string,
  ): Promise<void> {
    await this.ensureInitialized();
    const asForegroundService = options.asForegroundService || false;
    const effectiveSmallIcon = options.smallIcon || 'ic_notification';
    const isDownloadNotification = channelId === this._downloadChannelId;
    const notificationColor =
      options.color || (isDownloadNotification ? this.getLauncherIconColor() : '#FFFFFF');
    try {
      console.log('[Notification] displayNotification id:', options.id, 'smallIcon:', effectiveSmallIcon, 'color:', notificationColor);
      await notifee.displayNotification({
        id: options.id,
        title: options.title,
        body: options.body,
        data: options.data,
android: {
            smallIcon: effectiveSmallIcon,
            channelId: channelId || this._defaultChannelId,
            color: notificationColor,
            pressAction: {
            id: 'default',
            launchActivity: 'app.veda.mobile.MainActivity',
            launchActivityFlags: [
              AndroidLaunchActivityFlag.NEW_TASK,
              AndroidLaunchActivityFlag.CLEAR_TOP,
              AndroidLaunchActivityFlag.SINGLE_TOP,
            ],
          },
          ...(options.progress ? { progress: options.progress } : {}),
          ...(options.actions ? { actions: options.actions } : {}),
          ...(options.groupId ? { groupId: options.groupId } : {}),
          ...(options.sortKey ? { sortKey: options.sortKey } : {}),
          ...(options.groupSummary !== undefined
            ? { groupSummary: options.groupSummary }
            : {}),
          ...(options.groupAlertBehavior !== undefined
            ? { groupAlertBehavior: options.groupAlertBehavior }
            : {}),
          onlyAlertOnce: options.onlyAlertOnce || false,
          asForegroundService,
          ...(asForegroundService
            ? {
                foregroundServiceTypes: [
                  AndroidForegroundServiceType.FOREGROUND_SERVICE_TYPE_DATA_SYNC,
                ],
              }
            : {}),
        },
      });
    } catch (error) {
      if (!asForegroundService) {
        console.warn('[Notification] displayNotification failed:', error);
        return;
      }
      try {
        await notifee.displayNotification({
          id: options.id,
          title: options.title,
          body: options.body,
          data: options.data,
          android: {
smallIcon: effectiveSmallIcon,
          channelId: channelId || this._defaultChannelId,
          color: notificationColor,
            pressAction: {
              id: 'default',
              launchActivity: 'app.veda.mobile.MainActivity',
              launchActivityFlags: [
                AndroidLaunchActivityFlag.NEW_TASK,
                AndroidLaunchActivityFlag.CLEAR_TOP,
                AndroidLaunchActivityFlag.SINGLE_TOP,
              ],
            },
            ...(options.progress ? { progress: options.progress } : {}),
            ...(options.actions ? { actions: options.actions } : {}),
            ...(options.groupId ? { groupId: options.groupId } : {}),
            ...(options.sortKey ? { sortKey: options.sortKey } : {}),
            ...(options.groupSummary !== undefined
              ? { groupSummary: options.groupSummary }
              : {}),
            ...(options.groupAlertBehavior !== undefined
              ? { groupAlertBehavior: options.groupAlertBehavior }
              : {}),
            onlyAlertOnce: options.onlyAlertOnce || false,
          },
        });
      } catch (retryError) {
        console.warn('[Notification] displayNotification retry failed:', retryError);
      }
    }
  }

  async displayUpdateNotification(options: NotificationOptions): Promise<void> {
    await this.displayNotification(options, this._updateChannelId);
  }

  async displayDownloadNotification(options: NotificationOptions): Promise<void> {
    await this.enqueueNotificationOperation(options.id, () =>
      this.displayNotification(options, this._downloadChannelId),
    );
  }

  async showDownloadStarting(
    title: string,
    downloadId: string,
    sourceType: string,
    color?: string,
  ): Promise<void> {
    try {
      await this.displayDownloadNotification({
        id: downloadId,
        title,
        body: 'Starting download',
        smallIcon: 'ic_download_notification',
        color,
        data: { downloadId, sourceType, navigationTarget: 'downloads' },
        groupId: DOWNLOAD_GROUP,
        sortKey: downloadSortKey(downloadId),
        progress: { max: 100, current: 0, indeterminate: true },
        onlyAlertOnce: true,
      });
    } catch (error) {
      console.warn('[Notification] showDownloadStarting failed:', error);
    }
  }

  async showDownloadQueued(
    title: string,
    downloadId: string,
    sourceType: string,
    color?: string,
  ): Promise<void> {
    try {
      await this.displayDownloadNotification({
        id: downloadId,
        title,
        body: 'Queued',
        smallIcon: 'ic_download_notification',
        color,
        data: { downloadId, sourceType, navigationTarget: 'downloads' },
        groupId: DOWNLOAD_QUEUED_GROUP,
        sortKey: downloadSortKey(downloadId),
        actions: [
          { title: 'Start now', pressAction: { id: 'start-now-download' } },
          { title: 'Cancel', pressAction: { id: 'cancel-download' } },
        ],
        onlyAlertOnce: true,
      });
    } catch (error) {
      console.warn('[Notification] showDownloadQueued failed:', error);
    }
  }

  async showDownloadProgress(
    title: string,
    downloadId: string,
    progress: number,
    progressText: string,
    sourceType: string,
    action: 'pause' | 'resume' | 'none' = 'none',
    color?: string,
    indeterminate = false,
  ): Promise<void> {
    try {
      const actions: NotificationAction[] = [];
      if (action === 'pause') {
        actions.push({ title: 'Pause', pressAction: { id: 'pause-download' } });
      } else if (action === 'resume') {
        actions.push({ title: 'Resume', pressAction: { id: 'resume-download' } });
      }
      actions.push({ title: 'Cancel', pressAction: { id: 'cancel-download' } });

      const current = Math.min(Math.max(progress * 100, 0), 100);
      await this.displayDownloadNotification({
        id: downloadId,
        title,
        body: progressText,
        smallIcon:
          action === 'pause'
            ? 'ic_download_notification'
            : 'ic_download_notification',
        color,
        data: { downloadId, sourceType, navigationTarget: 'downloads' },
        groupId: DOWNLOAD_GROUP,
        sortKey: downloadSortKey(downloadId),
        progress: { max: 100, current, indeterminate },
        actions,
        onlyAlertOnce: true,
      });
    } catch (error) {
      console.warn('[Notification] showDownloadProgress failed:', error);
    }
  }

  async showUpdateProgress(
    title: string,
    body: string,
    progress?: { max: number; current: number; indeterminate?: boolean },
  ): Promise<void> {
    await this.displayUpdateNotification({
      id: 'updateProgress',
      title,
      body,
      progress,
    });
  }

  async showDownloadPaused(
    title: string,
    downloadId: string,
    progress: number,
    progressText: string,
    sourceType: string,
    color?: string,
  ): Promise<void> {
    try {
      const current = Math.min(Math.max(progress * 100, 0), 100);
      await this.displayDownloadNotification({
        id: downloadId,
        title,
        body: progressText ? `Paused - ${progressText}` : 'Paused',
        smallIcon: 'ic_download_notification',
        color,
        data: { downloadId, sourceType, navigationTarget: 'downloads' },
        groupId: DOWNLOAD_GROUP,
        sortKey: downloadSortKey(downloadId),
        progress: { max: 100, current, indeterminate: false },
        actions: [
          { title: 'Resume', pressAction: { id: 'resume-download' } },
          { title: 'Cancel', pressAction: { id: 'cancel-download' } },
        ],
        onlyAlertOnce: true,
      });
    } catch (error) {
      console.warn('[Notification] showDownloadPaused failed:', error);
    }
  }

  async showDownloadComplete(
    title: string,
    downloadId: string,
    sourceType: string,
    color?: string,
  ): Promise<void> {
    try {
      await this.cancelNotification(downloadId);
      await this.displayDownloadNotification({
        id: `downloadComplete${downloadId}`,
        title: 'Download complete',
        body: title,
        smallIcon: 'ic_download_notification',
        color,
        data: { downloadId, sourceType, navigationTarget: 'downloads' },
        groupId: DOWNLOAD_COMPLETE_GROUP,
        sortKey: downloadSortKey(downloadId),
      });
    } catch (error) {
      console.warn('[Notification] showDownloadComplete failed:', error);
    }
  }

  async showDownloadFailed(
    title: string,
    downloadId: string,
    sourceType: string,
    color?: string,
  ): Promise<void> {
    try {
      await this.cancelNotification(downloadId);
      await this.displayDownloadNotification({
        id: `downloadFailed${downloadId}`,
        title: 'Download failed',
        body: title,
        smallIcon: 'ic_download_notification',
        color,
        data: { downloadId, sourceType, navigationTarget: 'downloads' },
      });
    } catch (error) {
      console.warn('[Notification] showDownloadFailed failed:', error);
    }
  }

  async updateDownloadSummary(count: number): Promise<void> {
    try {
      if (count <= 0) {
        await this.cancelNotification('download-summary');
        return;
      }
      await this.displayDownloadNotification({
        id: 'download-summary',
        title: count === 1 ? 'Download in progress' : 'Downloads in progress',
        body: count === 1 ? '1 active download' : `${count} active downloads`,
        smallIcon: 'ic_download_notification',
        data: { navigationTarget: 'downloads' },
        groupId: DOWNLOAD_GROUP,
        sortKey: '0000-summary',
        groupSummary: true,
        groupAlertBehavior: AndroidGroupAlertBehavior.CHILDREN,
        onlyAlertOnce: true,
      });
    } catch (error) {
      console.warn('[Notification] updateDownloadSummary failed:', error);
    }
  }

  async startForegroundTask(downloadId: string): Promise<void> {
    if (Platform.OS === 'ios') return;
    this._activeForegroundTasks.add(downloadId);
    try {
      await this.updateDownloadForegroundNotification();
    } catch (error) {
      console.warn('Foreground service unavailable:', error);
    }
  }

  async stopForegroundTask(downloadId: string) {
    if (Platform.OS === 'ios') return;
    try {
      this._activeForegroundTasks.delete(downloadId);
      if (this._activeForegroundTasks.size === 0) {
        await this.stopForegroundServiceSafely();
        return;
      }
      await this.updateDownloadForegroundNotification();
    } catch (error) {
      console.warn('[Notification] stopForegroundTask failed:', error);
    }
  }

  async resetDownloadForegroundState(): Promise<void> {
    this._activeForegroundTasks.clear();
    await this.stopForegroundServiceSafely();
  }

  private async updateDownloadForegroundNotification(): Promise<void> {
    try {
      const count = this._activeForegroundTasks.size;
      if (count === 0) {
        return;
      }
      await this.displayDownloadNotification({
        id: this._downloadForegroundId,
        title: count === 1 ? 'Download in progress' : 'Downloads in progress',
        body: count === 1 ? '1 active download' : `${count} active downloads`,
        smallIcon: 'ic_download_notification',
        data: { navigationTarget: 'downloads' },
        onlyAlertOnce: true,
        asForegroundService: true,
        groupId: DOWNLOAD_GROUP,
        sortKey: '0000-summary',
        groupSummary: true,
        groupAlertBehavior: AndroidGroupAlertBehavior.CHILDREN,
      });
    } catch (error) {
      console.warn('[Notification] updateDownloadForegroundNotification failed:', error);
    }
  }

  private async stopForegroundServiceSafely(): Promise<void> {
    try {
      await notifee.stopForegroundService();
    } catch (error) {
      console.warn('stopForegroundService failed:', error);
    }
  }

  async cancelNotification(notificationId: string): Promise<void> {
    try {
      await this.enqueueNotificationOperation(notificationId, async () => {
        await this.ensureInitialized();
        await notifee.cancelNotification(notificationId);
      });
    } catch (error) {
      console.warn('[Notification] cancelNotification failed:', error);
    }
  }

  async cancelAllNotifications(): Promise<void> {
    await this.ensureInitialized();
    await notifee.cancelAllNotifications();
  }

  async refreshNotificationColors(): Promise<void> {
    await this.ensureInitialized();
    await notifee.cancelAllNotifications();
  }

  private async enqueueNotificationOperation(
    notificationId: string,
    operation: () => Promise<void>,
  ): Promise<void> {
    const previous = this.notificationOperations.get(notificationId);
    const current = (previous || Promise.resolve())
      .catch(() => undefined)
      .then(operation);
    this.notificationOperations.set(notificationId, current);
    try {
      await current;
    } finally {
      if (this.notificationOperations.get(notificationId) === current) {
        this.notificationOperations.delete(notificationId);
      }
    }
  }

  async hasUnknownAppSourcesPermission(): Promise<boolean> {
    if (Platform.OS !== 'android') return false;
    const permission = await this.getApkInstaller()?.haveUnknownAppSourcesPermission();
    if (typeof permission === 'boolean') return permission;
    return typeof permission === 'number' && permission < 26;
  }

  async requestUnknownAppSourcesPermission(): Promise<boolean> {
    if (Platform.OS !== 'android') return false;
    const installer = this.getApkInstaller();
    const packageName = installer?.packageName;
    if (!packageName) return false;
    await IntentLauncher.startActivityAsync(
      IntentLauncher.ActivityAction.MANAGE_UNKNOWN_APP_SOURCES,
      { data: `package:${packageName}` },
    );
    return this.hasUnknownAppSourcesPermission();
  }

  async launchApkInstaller(apkPath: string): Promise<void> {
    if (Platform.OS !== 'android') throw new Error('Install iOS updates through your signing service or TestFlight.');
    const fileUri = apkPath.startsWith('file://') ? apkPath : `file://${apkPath}`;
    const contentUri = await FileSystem.getContentUriAsync(fileUri);
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
      data: contentUri,
      flags: 1,
      type: 'application/vnd.android.package-archive',
    });
  }

  private getApkInstaller() {
    if (Platform.OS !== 'android') return undefined;
    try {
      return (require('@akashsharma91050/react-native-apk-installer').default as
        | { haveUnknownAppSourcesPermission(): Promise<unknown>; packageName: string }
        | undefined);
    } catch {
      return undefined;
    }
  }

  getDownloadChannelId(): string {
    return this._downloadChannelId;
  }

  getDefaultChannelId(): string {
    return this._defaultChannelId;
  }
}

export const notificationService = new NotificationService();
