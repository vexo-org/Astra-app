import { extensionStorage, ProviderExtension } from '../storage/extensionStorage';
import { extensionManager } from './ExtensionManager';
import { settingsStorage } from '../storage/ProvidersStorage';
import { scheduleWhenIdle } from '../performance/idleWork';
import { notificationService } from './Notification';

export interface UpdateInfo {
  provider: ProviderExtension;
  currentVersion: string;
  newVersion: string;
  hasUpdate: boolean;
}

class UpdateProvidersService {
  private isUpdating = false;
  private updateCheckInterval: ReturnType<typeof setInterval> | null = null;
  private readonly updateCheckIntervalMs = 6 * 60 * 60 * 1000;

  private ensureInstalledProvidersHaveSource(
    providers: ProviderExtension[],
  ): ProviderExtension[] {
    const defaultSource = extensionStorage.getProviderSource();
    if (!defaultSource) {
      return providers;
    }

    let hasChanges = false;
    const normalized = providers.map(provider => {
      if (provider.source?.author && provider.source?.url) {
        return provider;
      }

      hasChanges = true;
      return {
        ...provider,
        source: {
          author: defaultSource.author,
          url: defaultSource.url,
        },
      };
    });

    if (hasChanges) {
      extensionStorage.setInstalledProviders(normalized);
    }

    return normalized;
  }

  async checkForUpdates(force = true): Promise<UpdateInfo[]> {
    try {
      await extensionManager.initialize();

      const installedProviders = this.ensureInstalledProvidersHaveSource(
        extensionStorage.getInstalledProviders(),
      );
      const sources = new Map<string, ProviderExtension[]>();
      const sourceByAuthor = new Map<string, { author: string; url: string }>();

      for (const provider of installedProviders) {
        if (provider.source) {
          const author = provider.source.author || 'unknown';
          if (!sourceByAuthor.has(author)) {
            sourceByAuthor.set(author, provider.source);
          }
        }
      }

      for (const [author, source] of sourceByAuthor.entries()) {
        try {
          const availableProviders =
            await extensionManager.fetchManifest(source, force);
          sources.set(author, availableProviders);
        } catch (error) {
          const isRateLimit =
            error instanceof Error &&
            error.message.includes('rate limit');
          if (isRateLimit) {
            throw error;
          }
          console.warn(`Failed to fetch source ${author} for updates:`, error);
          sources.set(author, []);
        }
      }

      const updateInfos: UpdateInfo[] = [];

      for (const installed of installedProviders) {
        const available = sources
          .get(installed.source?.author || 'unknown')
          ?.find(p => p.value === installed.value);

        if (
          available &&
          this.isNewerVersion(available.version, installed.version)
        ) {
          updateInfos.push({
            provider: available,
            currentVersion: installed.version,
            newVersion: available.version,
            hasUpdate: true,
          });
        } else {
          updateInfos.push({
            provider: installed,
            currentVersion: installed.version,
            newVersion: installed.version,
            hasUpdate: false,
          });
        }
      }

      return updateInfos;
    } catch (error) {
      console.error('Error checking for updates:', error);
      if (
        error instanceof Error &&
        error.message.includes('rate limit')
      ) {
        throw error;
      }
      return [];
    }
  }

  async updateProvider(provider: ProviderExtension, options?: { automatic?: boolean; throwOnError?: boolean }): Promise<boolean> {
    try {
      if (options?.automatic && !settingsStorage.isProviderAutoUpdateEnabled()) return false;
      return await extensionManager.updateProvider(provider, options?.automatic ? () => settingsStorage.isProviderAutoUpdateEnabled() : undefined);
    } catch (error) {
      const isRateLimit =
        error instanceof Error &&
        error.message.includes('rate limit');
      if (isRateLimit) {
        throw error;
      }
      console.error('Error updating provider:', error);
      if (options?.throwOnError) throw error;
      return false;
    }
  }

  async updateProviders(
    providers: ProviderExtension[],
    options?: { showNotifications?: boolean; automatic?: boolean },
  ): Promise<{
    updated: ProviderExtension[];
    failed: ProviderExtension[];
  }> {
    if (this.isUpdating || providers.length === 0) {
      return { updated: [], failed: [] };
    }

    this.isUpdating = true;
    const updated: ProviderExtension[] = [];
    const failed: ProviderExtension[] = [];

    try {
      // Vega parity: show a progress notification while auto-updating.
      if (options?.automatic && providers.length > 0) {
        notificationService
          .showUpdateProgress(
            'Updating Providers',
            `Updating ${providers.length} provider${providers.length > 1 ? 's' : ''}...`,
            { max: 100, current: 0, indeterminate: true },
          )
          .catch(() => {});
      }

      for (const provider of providers) {
        if (options?.automatic && !settingsStorage.isProviderAutoUpdateEnabled()) break;
        const success = await this.updateProvider(provider, options);
        if (options?.automatic && !settingsStorage.isProviderAutoUpdateEnabled() && !success) break;
        if (success) {
          updated.push(provider);
        } else {
          failed.push(provider);
        }
      }

      // Vega parity: surface an automatic-update result as a system
      // notification (progress cancelled, completion posted).
      if (options?.automatic) {
        notificationService.cancelNotification('updateProgress').catch(() => {});
        if (updated.length > 0 || failed.length > 0) {
          let title = '';
          let body = '';
          if (updated.length > 0 && failed.length === 0) {
            title = 'Providers Updated Successfully';
            body = `${updated.length} provider${updated.length > 1 ? 's' : ''} updated: ${updated
              .map((p) => p.display_name)
              .join(', ')}`;
          } else if (updated.length > 0 && failed.length > 0) {
            title = 'Providers Update Complete';
            body = `${updated.length} updated, ${failed.length} failed`;
          } else {
            title = 'Provider Update Failed';
            body = `Failed to update ${failed.length} provider${failed.length > 1 ? 's' : ''}`;
          }
          notificationService
            .displayUpdateNotification({ id: 'providers-updated', title, body })
            .catch(() => {});
        }
      }

      return { updated, failed };
    } finally {
      this.isUpdating = false;
    }
  }

  isNewerVersion(latest: string, current: string): boolean {
    if (latest === current) return false;
    const latestParts = latest.split('.').map(Number);
    const currentParts = current.split('.').map(Number);
    for (let i = 0; i < Math.max(latestParts.length, currentParts.length); i++) {
      const l = latestParts[i] || 0;
      const c = currentParts[i] || 0;
      if (l > c) return true;
      if (l < c) return false;
    }
    return false;
  }

  private runAutoUpdate(): void {
    if (!settingsStorage.isProviderAutoUpdateEnabled()) return;
    scheduleWhenIdle(() => {
      this.checkForUpdates()
        .then((updates) => {
          const available = updates.filter((u) => u.hasUpdate);
          if (available.length === 0) return;
          return this.updateProviders(
            available.map((u) => u.provider),
            { automatic: true },
          );
        })
        .catch(() => {});
    });
  }

  startPeriodicUpdateCheck(): void {
    if (this.updateCheckInterval) return;
    // Vega parity: check immediately on startup, then every 6h in the
    // background. Without the immediate call the first check was 6h away.
    this.runAutoUpdate();
    this.updateCheckInterval = setInterval(() => {
      this.runAutoUpdate();
    }, this.updateCheckIntervalMs);
  }

  stopPeriodicUpdateCheck(): void {
    if (this.updateCheckInterval) {
      clearInterval(this.updateCheckInterval);
      this.updateCheckInterval = null;
    }
  }
}

export const updateProvidersService = new UpdateProvidersService();