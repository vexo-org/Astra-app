import notifee, {
  AndroidForegroundServiceType,
  AndroidGroupAlertBehavior,
  AndroidImportance,
  AndroidLaunchActivityFlag,
  AuthorizationStatus,
  type EventDetail,
  type EventType,
} from '@notifee/react-native';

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
}

const DOWNLOAD_GROUP = 'astra-downloads';
const DOWNLOAD_COMPLETE_GROUP = 'astra-downloads-completed';

function downloadSortKey(downloadId: string): string {
  return downloadId.replace(/_E(\d+)$/, (_, num) => `_E${num.padStart(5, '0')}`);
}

class NotificationService {
  private _defaultChannelId = 'default';
  private _updateChannelId = 'update';
  private _downloadChannelId = 'downloads';
  private initialized = false;
  private permissionRequest?: Promise<boolean>;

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
    await notifee.displayNotification({
      id: options.id,
      title: options.title,
      body: options.body,
      data: options.data,
      android: {
        smallIcon: options.smallIcon || 'ic_notification',
        channelId: channelId || this._defaultChannelId,
        color: options.color || '#FFFFFF',
        pressAction: {
          id: 'default',
          launchActivity: 'app.astra.mobile.MainActivity',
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
  }

  async displayUpdateNotification(options: NotificationOptions): Promise<void> {
    await this.displayNotification(options, this._updateChannelId);
  }

  async displayDownloadNotification(options: NotificationOptions): Promise<void> {
    await this.displayNotification(options, this._downloadChannelId);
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
      onlyAlertOnce: true,
    });
  }

  // ---- Download notifications (Vega parity) ----

  async showDownloadStarting(title: string, downloadId: string): Promise<void> {
    await this.displayDownloadNotification({
      id: downloadId,
      title,
      body: 'Starting download',
      smallIcon: 'ic_download_notification',
      data: { downloadId, navigationTarget: 'downloads' },
      groupId: DOWNLOAD_GROUP,
      sortKey: downloadSortKey(downloadId),
      progress: { max: 100, current: 0, indeterminate: true },
      onlyAlertOnce: true,
    });
  }

  async showDownloadQueued(title: string, downloadId: string): Promise<void> {
    await this.displayDownloadNotification({
      id: downloadId,
      title,
      body: 'Waiting to download',
      smallIcon: 'ic_download_notification',
      data: { downloadId, navigationTarget: 'downloads' },
      groupId: DOWNLOAD_GROUP,
      sortKey: downloadSortKey(downloadId),
      progress: { max: 100, current: 0, indeterminate: true },
      onlyAlertOnce: true,
    });
  }

  async showDownloadProgress(
    title: string,
    downloadId: string,
    progress: number,
    progressText: string,
    action: 'pause' | 'resume' | 'none' = 'none',
  ): Promise<void> {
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
      smallIcon: 'ic_download_notification',
      color: '#4CAF50',
      data: { downloadId, navigationTarget: 'downloads' },
      groupId: DOWNLOAD_GROUP,
      sortKey: downloadSortKey(downloadId),
      progress: { max: 100, current, indeterminate: false },
      actions,
      onlyAlertOnce: true,
    });
  }

  async showDownloadPaused(
    title: string,
    downloadId: string,
    progress: number,
    progressText: string,
  ): Promise<void> {
    const current = Math.min(Math.max(progress * 100, 0), 100);
    await this.displayDownloadNotification({
      id: downloadId,
      title,
      body: progressText ? `Paused - ${progressText}` : 'Paused',
      smallIcon: 'ic_download_notification',
      color: '#4CAF50',
      data: { downloadId, navigationTarget: 'downloads' },
      groupId: DOWNLOAD_GROUP,
      sortKey: downloadSortKey(downloadId),
      progress: { max: 100, current, indeterminate: false },
      actions: [
        { title: 'Resume', pressAction: { id: 'resume-download' } },
        { title: 'Cancel', pressAction: { id: 'cancel-download' } },
      ],
      onlyAlertOnce: true,
    });
  }

  async showDownloadComplete(title: string, downloadId: string): Promise<void> {
    await this.cancelNotification(downloadId);
    await this.displayDownloadNotification({
      id: `downloadComplete${downloadId}`,
      title: 'Download complete',
      body: title,
      smallIcon: 'ic_download_notification',
      data: { downloadId, navigationTarget: 'downloads' },
      groupId: DOWNLOAD_COMPLETE_GROUP,
      sortKey: downloadSortKey(downloadId),
    });
  }

  async showDownloadFailed(title: string, downloadId: string): Promise<void> {
    await this.cancelNotification(downloadId);
    await this.displayDownloadNotification({
      id: `downloadFailed${downloadId}`,
      title: 'Download failed',
      body: title,
      smallIcon: 'ic_download_notification',
      data: { downloadId, navigationTarget: 'downloads' },
    });
  }

  /** Group summary card showing the number of active downloads. */
  async updateDownloadSummary(count: number): Promise<void> {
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
  }

  async cancelNotification(notificationId: string): Promise<void> {
    await this.ensureInitialized();
    await notifee.cancelNotification(notificationId);
  }

  async cancelAllNotifications(): Promise<void> {
    await this.ensureInitialized();
    await notifee.cancelAllNotifications();
  }
}

export const notificationService = new NotificationService();