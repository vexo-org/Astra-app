import notifee, {
  AndroidImportance,
  AndroidLaunchActivityFlag,
  AuthorizationStatus,
  type EventDetail,
  type EventType,
} from '@notifee/react-native';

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
}

class NotificationService {
  private _defaultChannelId = 'default';
  private _updateChannelId = 'update';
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
        onlyAlertOnce: options.onlyAlertOnce || false,
      },
    });
  }

  async displayUpdateNotification(options: NotificationOptions): Promise<void> {
    await this.displayNotification(options, this._updateChannelId);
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

  async cancelNotification(notificationId: string): Promise<void> {
    await this.ensureInitialized();
    await notifee.cancelNotification(notificationId);
  }
}

export const notificationService = new NotificationService();