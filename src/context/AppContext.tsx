import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import { DownloadTask, File } from 'expo-file-system';
import {
  accents,
  darkColors,
  lightColors,
  type ThemeColors,
} from '../theme';
import { createCoherentAccentRoles, mixHex, seedForAccent } from '../theme/seeds';
import { getMaterialColors, isDynamicColorAvailable } from '@expo/ui/jetpack-compose';
import {
  clearAppData,
  defaultSettings,
  emptyAppData,
  loadAppData,
  saveAppData,
} from '../services/storage';
import { mergeSyncSnapshots, type SyncSnapshot } from '../services/sync';
import {
  createDownloadDestination,
  createUrlMedia,
  deleteLocalMediaFile,
  importLocalVideo,
  importLocalFolder,
} from '../services/media';
import {
  downloadFileToSaf,
  downloadFileToSafNative,
  getNativeDownloadDestination,
  hasNativeHttpDownloader,
  pauseNativeDownload,
  resumeNativeDownload,
  cancelNativeDownload,
  type NativeDownloadController,
} from '../lib/downloadLocation';
import { notificationService } from '../lib/services/Notification';
import notifee, { type Event, type EventDetail } from '@notifee/react-native';
import {
  mainStorage,
  cacheStorage,
  providerKvStorage,
  providerCookieStorage,
} from '../lib/storage/storageService';
import { extensionStorage } from '../lib/storage/extensionStorage';

import { setLauncherIcon } from '../lib/launcherIcon';
import { providersStorage } from '../lib/storage/ProvidersStorage';
import type {
  AppSettings,
  Collection,
  ContinueWatchingEntry,
  DownloadRecord,
  MediaItem,
  PersistedAppData,
  ProviderConfig,
  WatchProgress,
} from '../types';
import { makeId } from '../utils';
import { scheduleWhenIdle } from '../lib/performance/idleWork';

interface AppContextValue {
  ready: boolean;
  data: PersistedAppData;
  theme: {
    isDark: boolean;
    colors: ThemeColors;
    accent: (typeof accents)[keyof typeof accents];
  };
  importMedia: (fileName: string, sourceUri: string) => Promise<MediaItem>;
  importFolder: (folderUri: string) => Promise<MediaItem[]>;
  addUrlMedia: (input: Parameters<typeof createUrlMedia>[0]) => MediaItem;
  removeMedia: (id: string) => void;
  toggleWatchlist: (id: string) => void;
  isWatchlisted: (id: string) => boolean;
  updateProgress: (mediaId: string, positionSeconds: number, durationSeconds: number) => void;
  clearProgress: (mediaId: string) => void;
  upsertContinueWatching: (item: ContinueWatchingEntry) => void;
  updateContinueWatchingProgress: (id: string, positionSeconds: number, durationSeconds: number) => void;
  removeContinueWatching: (id: string) => void;
  clearContinueWatching: (ids: string[]) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetSettings: () => void;
  enqueueDownload: (input: {
    title: string;
    url: string;
    mediaId?: string;
    posterUri?: string;
    headers?: Record<string, string>;
    fileType?: string;
    downloadLocation?: {
      type: 'saf';
      uri: string;
      label: string;
    };
  }) => string;
  pauseDownload: (id: string) => Promise<void>;
  resumeDownload: (id: string) => void;
  cancelDownload: (id: string) => void;
  retryDownload: (id: string) => void;
  removeDownload: (id: string) => void;
  addProvider: (input: Omit<ProviderConfig, 'id' | 'createdAt'>) => void;
  removeProvider: (id: string) => void;
  toggleProvider: (id: string) => void;
  createCollection: (input: { name: string; icon?: string; color?: string }) => string;
  updateCollection: (id: string, patch: Partial<Omit<Collection, 'id' | 'createdAt'>>) => void;
  deleteCollection: (id: string) => void;
  addToCollection: (mediaId: string, collectionId: string) => void;
  removeFromCollection: (mediaId: string, collectionId: string) => void;
  addSearchHistory: (query: string) => void;
  removeSearchHistory: (query: string) => void;
  clearSearchHistory: () => void;
  exportBackup: () => string;
  importBackup: (json: string) => Promise<void>;
  syncWithSnapshot: (snapshot: SyncSnapshot) => void;
  resetAll: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);



export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<PersistedAppData>(emptyAppData);
  const dataRef = useRef<PersistedAppData>(emptyAppData);
  const tasksRef = useRef(new Map<string, DownloadTask>());
  const pumpingRef = useRef(false);
  const systemColorScheme = useColorScheme();

  const commit = useCallback((updater: (previous: PersistedAppData) => PersistedAppData) => {
    const next = updater(dataRef.current);
    dataRef.current = next;
    setData(next);
    return next;
  }, []);

  useEffect(() => {
    let active = true;
    loadAppData().then((loaded) => {
      if (!active) return;
      dataRef.current = loaded;
      setData(loaded);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      void saveAppData(data);
    }, 120);
    return () => clearTimeout(timer);
  }, [data, ready]);

  const isDark =
    data.settings.themeMode === 'dark' ||
    (data.settings.themeMode === 'system' && systemColorScheme === 'dark');
  const colors = isDark ? darkColors : lightColors;
  const baseAccent = accents[data.settings.accent] ?? accents.white;
  const accent = useMemo(() => {
    // Custom source derives the accent from the curated seed so a selection
    // Material You palette (Android 12+), falling back to the seed.
    const seed = seedForAccent(data.settings.accent);
    let color = data.settings.accentSource === 'wallpaper' ? baseAccent.color : seed.color;
    if (data.settings.accentSource === 'wallpaper' && isDynamicColorAvailable) {
      try {
        color = getMaterialColors({ scheme: isDark ? 'dark' : 'light' }).primary;
      } catch {
        color = baseAccent.color;
      }
    }
    return {
      ...baseAccent,
      color,
      soft: mixHex(color, isDark ? '#000000' : '#FFFFFF', isDark ? 0.84 : 0.86),
      gradient: [color, createCoherentAccentRoles(color).inversePrimary] as [string, string],
    };
  }, [baseAccent, data.settings.accent, data.settings.accentSource, isDark]);

  const theme = useMemo(() => ({ isDark, colors, accent }), [isDark, colors, accent]);

  const importMedia = useCallback(
    async (fileName: string, sourceUri: string) => {
      const item = await importLocalVideo(fileName, sourceUri);
      commit((previous) => ({
        ...previous,
        media: [item, ...previous.media],
      }));
      return item;
    },
    [commit],
  );

  const addUrlMedia = useCallback(
    (input: Parameters<typeof createUrlMedia>[0]) => {
      const item = createUrlMedia(input);
      commit((previous) => ({
        ...previous,
        media: [item, ...previous.media],
      }));
      return item;
    },
    [commit],
  );

  const importFolder = useCallback(
    async (folderUri: string) => {
      const items = await importLocalFolder(folderUri);
      if (items.length > 0) {
        commit((previous) => ({
          ...previous,
          media: [...items, ...previous.media],
        }));
      }
      return items;
    },
    [commit],
  );

  const removeMedia = useCallback(
    (id: string) => {
      const item = dataRef.current.media.find((entry) => entry.id === id);
      if (item) deleteLocalMediaFile(item);
      commit((previous) => {
        const progress = { ...previous.progress };
        delete progress[id];
        return {
          ...previous,
          media: previous.media.filter((entry) => entry.id !== id),
          watchlist: previous.watchlist.filter((entry) => entry !== id),
          progress,
          downloads: previous.downloads.map((download) =>
            download.mediaId === id ? { ...download, mediaId: undefined } : download,
          ),
        };
      });
    },
    [commit],
  );

  const toggleWatchlist = useCallback(
    (id: string) => {
      commit((previous) => ({
        ...previous,
        watchlist: previous.watchlist.includes(id)
          ? previous.watchlist.filter((entry) => entry !== id)
          : [id, ...previous.watchlist],
      }));
    },
    [commit],
  );

  const isWatchlisted = useCallback((id: string) => data.watchlist.includes(id), [data.watchlist]);

  const updateProgress = useCallback(
    (mediaId: string, positionSeconds: number, durationSeconds: number) => {
      const safePosition = Math.max(0, Number.isFinite(positionSeconds) ? positionSeconds : 0);
      const safeDuration = Math.max(0, Number.isFinite(durationSeconds) ? durationSeconds : 0);
      if (safeDuration <= 0) return;
      const progress: WatchProgress = {
        mediaId,
        positionSeconds: safePosition,
        durationSeconds: safeDuration,
        updatedAt: Date.now(),
      };
      commit((previous) => ({
        ...previous,
        progress: { ...previous.progress, [mediaId]: progress },
        media: previous.media.map((item) =>
          item.id === mediaId ? { ...item, updatedAt: Date.now(), durationSeconds: safeDuration } : item,
        ),
      }));
    },
    [commit],
  );

  const clearProgress = useCallback(
    (mediaId: string) => {
      commit((previous) => {
        const progress = { ...previous.progress };
        delete progress[mediaId];
        return { ...previous, progress };
      });
    },
    [commit],
  );

  const upsertContinueWatching = useCallback(
    (item: ContinueWatchingEntry) => {
      commit((previous) => {
        const existing = previous.continueWatching.find((entry) => entry.id === item.id);
        // Re-upserting (e.g. switching streams) must not wipe saved progress.
        const resolved =
          existing && item.positionSeconds <= 0 && existing.positionSeconds > 0
            ? {
                ...item,
                positionSeconds: existing.positionSeconds,
                durationSeconds: existing.durationSeconds || item.durationSeconds,
                updatedAt: existing.updatedAt,
              }
            : item;
        const rest = previous.continueWatching
          .filter((entry) => entry.id !== item.id)
          .sort((a, b) => b.updatedAt - a.updatedAt)
          .slice(0, 29);
        const next = [resolved, ...rest].sort((a, b) => b.updatedAt - a.updatedAt);
        return { ...previous, continueWatching: next };
      });
    },
    [commit],
  );

  const updateContinueWatchingProgress = useCallback(
    (id: string, positionSeconds: number, durationSeconds: number) => {
      const safePosition = Math.max(0, Number.isFinite(positionSeconds) ? positionSeconds : 0);
      const safeDuration = Math.max(0, Number.isFinite(durationSeconds) ? durationSeconds : 0);
      if (safeDuration <= 0) return;
      commit((previous) => ({
        ...previous,
        continueWatching: previous.continueWatching
          .map((entry) =>
            entry.id === id
              ? { ...entry, positionSeconds: safePosition, durationSeconds: safeDuration, updatedAt: Date.now() }
              : entry,
          )
          .sort((a, b) => b.updatedAt - a.updatedAt),
      }));
    },
    [commit],
  );

  const removeContinueWatching = useCallback(
    (id: string) => {
      commit((previous) => ({
        ...previous,
        continueWatching: previous.continueWatching.filter((entry) => entry.id !== id),
      }));
    },
    [commit],
  );

  const clearContinueWatching = useCallback(
    (ids: string[]) => {
      const set = new Set(ids);
      commit((previous) => ({
        ...previous,
        continueWatching: previous.continueWatching.filter((entry) => !set.has(entry.id)),
      }));
    },
    [commit],
  );

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      commit((previous) => ({
        ...previous,
        settings: { ...previous.settings, ...patch },
      }));
      if ('launcherIcon' in patch && patch.launcherIcon) {
        void saveAppData(dataRef.current);
        (async () => {
          try { await setLauncherIcon(patch.launcherIcon!); } catch {}
          await notificationService.refreshNotificationColors();
          for (const download of dataRef.current.downloads) {
            const sourceType = download.sourceType ?? 'file';
            const totalBytes = download.totalBytes ?? 0;
            const bytesWritten = download.bytesWritten ?? 0;
            const progress = download.progress / 100;
            const label =
              totalBytes > 0
                ? `${Math.round(bytesWritten / 1048576)} / ${Math.round(totalBytes / 1048576)} MB`
                : 'Downloading';
            switch (download.status) {
              case 'active':
                await notificationService.showDownloadProgress(
                  download.title,
                  download.id,
                  progress,
                  label,
                  sourceType,
                  'pause',
                  undefined,
                  !totalBytes,
                );
                break;
              case 'paused':
                await notificationService.showDownloadPaused(
                  download.title,
                  download.id,
                  progress,
                  label,
                  sourceType,
                  undefined,
                );
                break;
              case 'completed':
                await notificationService.showDownloadComplete(
                  download.title,
                  download.id,
                  sourceType,
                  undefined,
                );
                break;
              case 'failed':
                await notificationService.showDownloadFailed(
                  download.title,
                  download.id,
                  sourceType,
                  undefined,
                );
                break;
              case 'queued':
                await notificationService.showDownloadQueued(
                  download.title,
                  download.id,
                  sourceType,
                  undefined,
                );
                break;
            }
          }
        })().catch(() => undefined);
      }
    },
    [commit],
  );

  const resetSettings = useCallback(() => {
    commit((previous) => ({ ...previous, settings: defaultSettings }));
  }, [commit]);

  const patchDownload = useCallback(
    (id: string, patch: Partial<DownloadRecord>) => {
      commit((previous) => ({
        ...previous,
        downloads: previous.downloads.map((record) =>
          record.id === id ? { ...record, ...patch, updatedAt: Date.now() } : record,
        ),
      }));
    },
    [commit],
  );

  const startDownloadRecord = useCallback(
    async (record: DownloadRecord) => {
      try {
        // Vega parity: start foreground task so Android doesn't kill the download.
        try {
          await notificationService.startForegroundTask(record.id);
        } catch (error) {
          console.warn(
            `[download] Foreground service unavailable for ${record.id}:`,
            error,
          );
        }
        try {
          await notificationService.requestPermission();
        } catch {
          // continue even if permission request fails
        }
        try {
          await notificationService.cancelNotification(record.id);
        } catch {}
        try {
          await notificationService.showDownloadStarting(
            record.title,
            record.id,
            record.sourceType ?? 'file',
          );
        } catch (error) {
          console.warn(`[download] showDownloadStarting failed for ${record.id}:`, error);
        }
        void notificationService
          .updateDownloadSummary(
            dataRef.current.downloads.filter(
              (entry) => entry.status === 'active' || entry.status === 'queued',
            ).length,
          )
          .catch(() => undefined);
        let lastNotifiedAt = 0;
        let previousBytes = record.resumeState ? (record.bytesWritten || 0) : 0;
        let previousTime = Date.now();
        let smoothedSpeed = 0;
        const onProgress = ({ bytesWritten, totalBytes }: { bytesWritten: number; totalBytes: number }) => {
          const active = dataRef.current.downloads.find((entry) => entry.id === record.id);
          if (!active || active.status === 'paused' || active.status === 'cancelled') return;
          const progress = totalBytes > 0 ? Math.min(100, (bytesWritten / totalBytes) * 100) : 0;
          patchDownload(record.id, {
            progress,
            bytesWritten,
            totalBytes,
            status: 'active',
          });
          const now = Date.now();
          const elapsedMilliseconds = now - previousTime;
          if (elapsedMilliseconds > 0) {
            const bytesSincePreviousSample = Math.max(bytesWritten - previousBytes, 0);
            const instantaneousSpeed = (bytesSincePreviousSample * 1000) / elapsedMilliseconds;
            smoothedSpeed =
              smoothedSpeed > 0
                ? smoothedSpeed * 0.35 + instantaneousSpeed * 0.65
                : instantaneousSpeed;
            previousBytes = bytesWritten;
            previousTime = now;
            patchDownload(record.id, { speed: smoothedSpeed });
          }
          if (now - lastNotifiedAt >= 1000) {
            lastNotifiedAt = now;
            const label =
              totalBytes > 0
                ? `${Math.round(bytesWritten / 1048576)} / ${Math.round(totalBytes / 1048576)} MB`
                : 'Downloading';
            void notificationService
              .showDownloadProgress(
                record.title,
                record.id,
                progress / 100,
                label,
                record.sourceType ?? 'file',
                'pause',
                undefined,
                !totalBytes,
              )
              .catch(() => undefined);
          }
        };

        if (record.downloadLocation?.type === 'saf') {
          const fileName = `${record.title.replace(/[^\w.-]+/g, '_')}.${record.fileType || 'mp4'}`;
          patchDownload(record.id, { status: 'active', error: undefined });

          // Prefer native HttpDownloadModule (direct SAF write, native pause/resume).
          if (hasNativeHttpDownloader) {
            try {
              // Resume into the existing partial SAF document (persisted at start or
              // recovered from native metadata) so a paused download continues from its
              // byte offset instead of restarting from 0 after an app restart.
              const resumeDestination =
                record.destinationUri ??
                ((record.bytesWritten ?? 0) > 0 ? await getNativeDownloadDestination(record.id) : undefined);
              const controller = await downloadFileToSafNative({
                recordId: record.id,
                url: record.url,
                headers: record.headers,
                directoryUri: record.downloadLocation.uri!,
                fileName,
                fileType: record.fileType || 'mp4',
                connections: dataRef.current.settings.downloadConcurrency ?? 4,
                existingDestinationUri: resumeDestination,
                onProgress: ({ bytesWritten, totalBytes, speed }) => {
                  const active = dataRef.current.downloads.find((entry) => entry.id === record.id);
                  if (!active || active.status === 'paused' || active.status === 'cancelled') return;
                  const progress = totalBytes > 0 ? Math.min(100, (bytesWritten / totalBytes) * 100) : 0;
                  patchDownload(record.id, {
                    progress,
                    bytesWritten,
                    totalBytes,
                    status: 'active',
                    speed,
                  });
                  // Auto-complete when progress reaches 100% (handles
                  // DOWNLOAD_ACTIVE case where startPromise never resolves).
                  if (totalBytes > 0 && bytesWritten >= totalBytes) {
                    patchDownload(record.id, {
                      status: 'completed',
                      progress: 100,
                      resumeState: undefined,
                    });
                    tasksRef.current.delete(record.id);
                    void notificationService
                      .showDownloadComplete(record.title, record.id, record.sourceType ?? 'file')
                      .catch(() => undefined);
                    return;
                  }
                  const now = Date.now();
                  if (now - lastNotifiedAt >= 1000) {
                    lastNotifiedAt = now;
                    const label =
                      totalBytes > 0
                        ? `${Math.round(bytesWritten / 1048576)} / ${Math.round(totalBytes / 1048576)} MB`
                        : 'Downloading';
                    void notificationService
                      .showDownloadProgress(
                        record.title,
                        record.id,
                        progress / 100,
                        label,
                        record.sourceType ?? 'file',
                        'pause',
                        undefined,
                        !totalBytes,
                      )
                      .catch(() => undefined);
                  }
                },
              });
              tasksRef.current.set(record.id, controller as never);
              if (controller.fileUri) {
                patchDownload(record.id, { destinationUri: controller.fileUri });
              }

                controller.startPromise.then((result) => {
                  const latest = dataRef.current.downloads.find((entry) => entry.id === record.id);
                  if (!latest || latest.status === 'cancelled' || latest.status === 'paused') {
                    void notificationService.cancelNotification(record.id).catch(() => undefined);
                    tasksRef.current.delete(record.id);
                    return;
                  }
                  // totalBytes === 0 means DOWNLOAD_ACTIVE: job already running
                  // via a previous start(). Don't auto-complete; progress events
                  // and the original startPromise handle completion.
                  if (result.totalBytes === 0) return;
                  patchDownload(record.id, {
                    status: 'completed',
                    progress: 100,
                    destinationUri: result.destinationUri,
                    resumeState: undefined,
                  });
                  tasksRef.current.delete(record.id);
                void notificationService
                  .showDownloadComplete(record.title, record.id, record.sourceType ?? 'file')
                  .catch(() => undefined);
                void notificationService
                  .updateDownloadSummary(
                    dataRef.current.downloads.filter(
                      (entry) =>
                        (entry.status === 'active' || entry.status === 'queued') &&
                        entry.id !== record.id,
                    ).length,
                  )
                  .catch(() => undefined);
              }).catch((error) => {
                const latest = dataRef.current.downloads.find((entry) => entry.id === record.id);
                if (!latest || latest.status === 'cancelled' || latest.status === 'paused') {
                  void notificationService.cancelNotification(record.id).catch(() => undefined);
                  return;
                }
                patchDownload(record.id, {
                  status: 'failed',
                  error: error instanceof Error ? error.message : 'Download failed',
                });
                void notificationService
                  .showDownloadFailed(record.title, record.id, record.sourceType ?? 'file')
                  .catch(() => undefined);
                void notificationService
                  .updateDownloadSummary(
                    dataRef.current.downloads.filter(
                      (entry) =>
                        (entry.status === 'active' || entry.status === 'queued') &&
                        entry.id !== record.id,
                    ).length,
                  )
                  .catch(() => undefined);
              });
              return;
            } catch (error) {
              const latest = dataRef.current.downloads.find((entry) => entry.id === record.id);
              if (!latest || latest.status === 'cancelled' || latest.status === 'paused') {
                void notificationService.cancelNotification(record.id).catch(() => undefined);
                tasksRef.current.delete(record.id);
                return;
              }
              patchDownload(record.id, {
                status: 'failed',
                error: error instanceof Error ? error.message : 'Download failed',
              });
              void notificationService
                .showDownloadFailed(record.title, record.id, record.sourceType ?? 'file')
                .catch(() => undefined);
              void notificationService
                .updateDownloadSummary(
                  dataRef.current.downloads.filter(
                    (entry) =>
                      (entry.status === 'active' || entry.status === 'queued') &&
                      entry.id !== record.id,
                  ).length,
                )
                .catch(() => undefined);
              return;
            }
          }

          const safUri = await downloadFileToSaf(
            record.url,
            record.headers,
            record.downloadLocation.uri!,
            fileName,
            record.fileType || 'mp4',
            onProgress,
            (task) => tasksRef.current.set(record.id, task as never),
            record.resumeState,
            record.resumeState ? record.bytesWritten : undefined,
            record.resumeState ? record.totalBytes : undefined,
          );
          const latest = dataRef.current.downloads.find((entry) => entry.id === record.id);
          if (!latest || latest.status === 'cancelled') {
            void notificationService.cancelNotification(record.id).catch(() => undefined);
            return;
          }
          // Paused mid-flight: downloadAsync resolves null. Keep the task so
          // Resume can continue from the same bytes instead of restarting.
          if (!safUri || latest.status === 'paused') {
            const task = tasksRef.current.get(record.id);
            const resumeState = task ? (task as { savable?: () => unknown }).savable?.() : latest.resumeState;
            patchDownload(record.id, { status: 'paused', resumeState });
            return;
          }
          patchDownload(record.id, {
            status: 'completed',
            progress: 100,
            destinationUri: safUri,
            resumeState: undefined,
          });
          void notificationService
            .showDownloadComplete(record.title, record.id, record.sourceType ?? 'file')
            .catch(() => undefined);
          void notificationService
            .updateDownloadSummary(
              dataRef.current.downloads.filter(
                (entry) =>
                  (entry.status === 'active' || entry.status === 'queued') &&
                  entry.id !== record.id,
              ).length,
            )
            .catch(() => undefined);
          return;
        }

        const destination = record.destinationUri
          ? new File(record.destinationUri)
          : createDownloadDestination(record.title);
        if (!record.destinationUri) {
          patchDownload(record.id, { destinationUri: destination.uri });
        }

        const task = record.resumeState
          ? DownloadTask.fromSavable(record.resumeState as never, { onProgress })
          : File.createDownloadTask(record.url, destination, {
              onProgress,
              headers: record.headers,
            });

        tasksRef.current.set(record.id, task);
        patchDownload(record.id, { status: 'active', error: undefined });
        const result = record.resumeState ? await task.resumeAsync() : await task.downloadAsync();
        const latest = dataRef.current.downloads.find((entry) => entry.id === record.id);
        if (!latest || latest.status === 'cancelled' || latest.status === 'paused') {
          void notificationService.cancelNotification(record.id).catch(() => undefined);
          return;
        }

        if (result) {
          patchDownload(record.id, {
            status: 'completed',
            progress: 100,
            destinationUri: result.uri,
            totalBytes: result.size || latest.totalBytes,
            bytesWritten: result.size || latest.bytesWritten,
            resumeState: undefined,
          });
          void notificationService
            .showDownloadComplete(record.title, record.id, record.sourceType ?? 'file')
            .catch(() => undefined);
          void notificationService
            .updateDownloadSummary(
              dataRef.current.downloads.filter(
                (entry) =>
                  (entry.status === 'active' || entry.status === 'queued') &&
                  entry.id !== record.id,
              ).length,
            )
            .catch(() => undefined);
        }
      } catch (error) {
        const latest = dataRef.current.downloads.find((entry) => entry.id === record.id);
        if (!latest || latest.status === 'cancelled' || latest.status === 'paused') {
          void notificationService.cancelNotification(record.id).catch(() => undefined);
          return;
        }
        patchDownload(record.id, {
          status: 'failed',
          error: error instanceof Error ? error.message : 'Download failed',
        });
        void notificationService
          .showDownloadFailed(record.title, record.id, record.sourceType ?? 'file')
          .catch(() => undefined);
        void notificationService
          .updateDownloadSummary(
            dataRef.current.downloads.filter(
              (entry) =>
                (entry.status === 'active' || entry.status === 'queued') &&
                entry.id !== record.id,
            ).length,
          )
          .catch(() => undefined);
      } finally {
        const latest = dataRef.current.downloads.find((entry) => entry.id === record.id);
        const task = tasksRef.current.get(record.id);
        const isNativeController = task && typeof (task as unknown as NativeDownloadController).pause === 'function';
        // Keep the paused task / native controller alive so Resume continues the same transfer.
        // Native controllers manage their own lifecycle via completion/error handlers.
        if (!isNativeController && (!latest || latest.status !== 'paused')) {
          tasksRef.current.delete(record.id);
        }
        void notificationService.stopForegroundTask(record.id).catch(() => undefined);
        scheduleWhenIdle(() => void pumpRef.current());
      }
    },
    [patchDownload],
  );

  const pumpDownloads = useCallback(async () => {
    if (pumpingRef.current) return;
    pumpingRef.current = true;
    try {
      let current = dataRef.current;
      let activeCount = current.downloads.filter((entry) => entry.status === 'active').length;
      const queued = current.downloads
        .filter((entry) => entry.status === 'queued')
        .sort((a, b) => a.createdAt - b.createdAt);
      for (const record of queued) {
        if (activeCount >= current.settings.downloadConcurrency) {
          void notificationService
            .showDownloadQueued(record.title, record.id, record.sourceType ?? 'file')
            .catch(() => undefined);
          continue;
        }
        const latest = dataRef.current.downloads.find((entry) => entry.id === record.id);
        if (!latest || latest.status !== 'queued') continue;
        commit((previous) => ({
          ...previous,
          downloads: previous.downloads.map((entry) =>
            entry.id === record.id ? { ...entry, status: 'active' } : entry,
          ),
        }));
        activeCount += 1;
        void startDownloadRecord({ ...latest, status: 'active' });
        current = dataRef.current;
      }
    } finally {
      pumpingRef.current = false;
    }
  }, [commit, startDownloadRecord]);

  const pumpRef = useRef(pumpDownloads);
  useEffect(() => {
    pumpRef.current = pumpDownloads;
  }, [pumpDownloads]);

  const enqueueDownload = useCallback(
    ({
      title,
      url,
      mediaId,
      posterUri,
      background,
      synopsis,
      episodeName,
      seasonTitle,
      provider,
      infoUrl,
      sourceLink,
      headers,
      fileType,
      downloadLocation,
    }: {
      title: string;
      url: string;
      mediaId?: string;
      posterUri?: string;
      background?: string;
      synopsis?: string;
      episodeName?: string;
      seasonTitle?: string;
      provider?: string;
      infoUrl?: string;
      sourceLink?: string;
      headers?: Record<string, string>;
      fileType?: string;
      downloadLocation?: {
        type: 'saf';
        uri: string;
        label: string;
      };
    }) => {
      const now = Date.now();
      const id = makeId('download');
      const record: DownloadRecord = {
        id,
        mediaId,
        posterUri,
        background,
        synopsis,
        episodeName,
        seasonTitle,
        provider,
        infoUrl,
        sourceLink,
        title: title.trim() || 'Untitled download',
        url: url.trim(),
        headers,
        fileType,
        downloadLocation,
        status: 'queued',
        progress: 0,
        createdAt: now,
        updatedAt: now,
      };
      commit((previous) => ({ ...previous, downloads: [record, ...previous.downloads] }));
      setTimeout(() => void pumpRef.current(), 0);
      return id;
    },
    [commit],
  );

  const pauseDownload = useCallback(
    async (id: string) => {
      const record = dataRef.current.downloads.find((entry) => entry.id === id);
      if (!record || record.status !== 'active') return;
      const pauseProgress =
        record.totalBytes && record.totalBytes > 0
          ? (record.bytesWritten || 0) / record.totalBytes
          : 0;
      const pauseLabel =
        record.totalBytes && record.totalBytes > 0
          ? `${Math.round((record.bytesWritten || 0) / 1048576)} / ${Math.round(record.totalBytes / 1048576)} MB`
          : 'Downloading';
      void notificationService
        .showDownloadPaused(
          record.title,
          record.id,
          pauseProgress,
          pauseLabel,
          record.sourceType ?? 'file',
        )
        .catch(() => undefined);
      const task = tasksRef.current.get(id);
      if (task) {
        // Native HttpDownloadModule controller
        if (typeof (task as unknown as NativeDownloadController).pause === 'function') {
          try {
            await (task as unknown as NativeDownloadController).pause();
            const latest = dataRef.current.downloads.find((entry) => entry.id === id);
            if (!latest || latest.status !== 'active') return;
            patchDownload(id, { status: 'paused', speed: 0 });
          } catch (error) {
            const latest = dataRef.current.downloads.find((entry) => entry.id === id);
            if (!latest || latest.status !== 'active') return;
            patchDownload(id, {
              status: 'failed',
              error: error instanceof Error ? error.message : 'Pause failed',
            });
          }
        } else {
          try {
            await task.pauseAsync();
            const resumeState = task.savable();
            patchDownload(id, { status: 'paused', resumeState, speed: 0 });
          } catch (error) {
            const latest = dataRef.current.downloads.find((entry) => entry.id === id);
            if (!latest || latest.status !== 'active') return;
            patchDownload(id, {
              status: 'failed',
              error: error instanceof Error ? error.message : 'Pause failed',
            });
          }
        }
      } else {
        patchDownload(id, { status: 'paused', speed: 0 });
      }
      setTimeout(() => void pumpRef.current(), 0);
    },
    [patchDownload],
  );

  const resumeDownload = useCallback(
    (id: string) => {
      const record = dataRef.current.downloads.find((entry) => entry.id === id);
      if (!record || record.status !== 'paused') return;
      void notificationService
        .showDownloadStarting(record.title, record.id, record.sourceType ?? 'file')
        .catch(() => undefined);
      const task = tasksRef.current.get(id);
      if (task) {
        // Native HttpDownloadModule controller
        if (typeof (task as unknown as NativeDownloadController).resume === 'function') {
          patchDownload(id, { status: 'active' });
          void (task as unknown as NativeDownloadController).resume().catch((error) => {
            const latest = dataRef.current.downloads.find((entry) => entry.id === id);
            if (!latest || latest.status !== 'active') return;
            patchDownload(id, {
              status: 'failed',
              error: error instanceof Error ? error.message : 'Resume failed',
            });
          });
          return;
        }
        patchDownload(id, { status: 'active' });
        void task.resumeAsync().catch((error) => {
          const latest = dataRef.current.downloads.find((entry) => entry.id === id);
          if (!latest || latest.status !== 'active') return;
          patchDownload(id, {
            status: 'failed',
            error: error instanceof Error ? error.message : 'Resume failed',
          });
        });
        return;
      }
      patchDownload(id, { status: 'queued' });
      setTimeout(() => void pumpRef.current(), 0);
    },
    [patchDownload],
  );

  const cancelDownload = useCallback(
    (id: string) => {
      const task = tasksRef.current.get(id);
      if (task) {
        // Native HttpDownloadModule controller
        if (typeof (task as unknown as NativeDownloadController).cancel === 'function') {
          void (task as unknown as NativeDownloadController).cancel();
          tasksRef.current.delete(id);
        } else {
          task.cancel();
          tasksRef.current.delete(id);
        }
      }
      patchDownload(id, { status: 'cancelled', error: undefined });
      void notificationService.cancelNotification(id).catch(() => undefined);
      void notificationService
        .updateDownloadSummary(
          dataRef.current.downloads.filter(
            (entry) =>
              (entry.status === 'active' || entry.status === 'queued') &&
              entry.id !== id,
          ).length,
        )
        .catch(() => undefined);
      setTimeout(() => void pumpRef.current(), 0);
    },
    [patchDownload],
  );

  // Vega parity: handle download notification action buttons (Pause/Resume/Cancel).
  useEffect(() => {
    const handleAction = async (event: Event) => {
      const detail = event.detail as EventDetail;
      const actionId = detail?.pressAction?.id;
      const downloadId = detail?.notification?.data?.downloadId;
      if (!actionId || typeof downloadId !== 'string') return;
      if (actionId === 'cancel-download') cancelDownload(downloadId);
      else if (actionId === 'pause-download') await pauseDownload(downloadId);
      else if (actionId === 'resume-download') resumeDownload(downloadId);
    };
    notifee.onForegroundEvent(handleAction);
    notifee.onBackgroundEvent(handleAction);
  }, [cancelDownload, pauseDownload, resumeDownload]);

  const retryDownload = useCallback(
    (id: string) => {
      patchDownload(id, { status: 'queued', error: undefined, progress: 0 });
      setTimeout(() => void pumpRef.current(), 0);
    },
    [patchDownload],
  );

  const removeDownload = useCallback(
    (id: string) => {
      const task = tasksRef.current.get(id);
      if (task) {
        task.cancel();
        tasksRef.current.delete(id);
      }
      commit((previous) => ({
        ...previous,
        downloads: previous.downloads.filter((entry) => entry.id !== id),
      }));
      setTimeout(() => void pumpRef.current(), 0);
    },
    [commit],
  );

  const addProvider = useCallback(
    (input: Omit<ProviderConfig, 'id' | 'createdAt'>) => {
      commit((previous) => ({
        ...previous,
        providers: [
          ...previous.providers,
          { ...input, id: makeId('provider'), createdAt: Date.now() },
        ],
      }));
    },
    [commit],
  );

  const removeProvider = useCallback(
    (id: string) => {
      commit((previous) => ({
        ...previous,
        providers: previous.providers.filter((entry) => entry.id !== id),
      }));
    },
    [commit],
  );

  const toggleProvider = useCallback(
    (id: string) => {
      commit((previous) => ({
        ...previous,
        providers: previous.providers.map((entry) =>
          entry.id === id ? { ...entry, enabled: !entry.enabled } : entry,
        ),
      }));
    },
    [commit],
  );

  const createCollection = useCallback(
    (input: { name: string; icon?: string; color?: string }) => {
      const id = makeId('collection');
      commit((previous) => ({
        ...previous,
        collections: [
          ...previous.collections,
          {
            id,
            name: input.name.trim() || 'New collection',
            icon: input.icon,
            color: input.color,
            createdAt: Date.now(),
          },
        ],
      }));
      return id;
    },
    [commit],
  );

  const updateCollection = useCallback(
    (id: string, patch: Partial<Omit<Collection, 'id' | 'createdAt'>>) => {
      commit((previous) => ({
        ...previous,
        collections: previous.collections.map((entry) =>
          entry.id === id ? { ...entry, ...patch } : entry,
        ),
      }));
    },
    [commit],
  );

  const deleteCollection = useCallback(
    (id: string) => {
      commit((previous) => ({
        ...previous,
        collections: previous.collections.filter((entry) => entry.id !== id),
        media: previous.media.map((item) =>
          item.collectionIds?.includes(id)
            ? {
                ...item,
                collectionIds: item.collectionIds.filter((entry) => entry !== id),
              }
            : item,
        ),
      }));
    },
    [commit],
  );

  const addToCollection = useCallback(
    (mediaId: string, collectionId: string) => {
      commit((previous) => ({
        ...previous,
        media: previous.media.map((item) => {
          if (item.id !== mediaId) return item;
          const ids = item.collectionIds ?? [];
          if (ids.includes(collectionId)) return item;
          return { ...item, collectionIds: [...ids, collectionId] };
        }),
      }));
    },
    [commit],
  );

  const removeFromCollection = useCallback(
    (mediaId: string, collectionId: string) => {
      commit((previous) => ({
        ...previous,
        media: previous.media.map((item) =>
          item.id === mediaId
            ? {
                ...item,
                collectionIds: (item.collectionIds ?? []).filter(
                  (entry) => entry !== collectionId,
                ),
              }
            : item,
        ),
      }));
    },
    [commit],
  );

  const addSearchHistory = useCallback(
    (query: string) => {
      const value = query.trim();
      if (!value) return;
      commit((previous) => ({
        ...previous,
        searchHistory: [value, ...previous.searchHistory.filter((entry) => entry !== value)].slice(0, 30),
      }));
    },
    [commit],
  );

  const clearSearchHistory = useCallback(() => {
    commit((previous) => ({ ...previous, searchHistory: [] }));
  }, [commit]);

  const removeSearchHistory = useCallback(
    (query: string) => {
      const value = query.trim();
      if (!value) return;
      commit((previous) => ({
        ...previous,
        searchHistory: previous.searchHistory.filter((entry) => entry !== value),
      }));
    },
    [commit],
  );

  const exportBackup = useCallback(() => JSON.stringify(dataRef.current, null, 2), []);

  const importBackup = useCallback(
    async (json: string) => {
      const parsed = JSON.parse(json) as PersistedAppData;
      const imported: PersistedAppData = {
        ...emptyAppData,
        ...parsed,
        settings: { ...defaultSettings, ...(parsed.settings ?? {}) },
        media: Array.isArray(parsed.media) ? parsed.media : [],
        watchlist: Array.isArray(parsed.watchlist) ? parsed.watchlist : [],
        downloads: Array.isArray(parsed.downloads) ? parsed.downloads : [],
        providers: Array.isArray(parsed.providers) ? parsed.providers : [],
        collections: Array.isArray(parsed.collections) ? parsed.collections : [],
        searchHistory: Array.isArray(parsed.searchHistory) ? parsed.searchHistory : [],
        progress: parsed.progress ?? {},
        continueWatching: Array.isArray(parsed.continueWatching) ? parsed.continueWatching : [],
      };
      commit(() => imported);
      await saveAppData(imported);
    },
    [commit],
  );

  const syncWithSnapshot = useCallback(
    (snapshot: SyncSnapshot) => {
      const merged = mergeSyncSnapshots(dataRef.current, snapshot);
      commit(() => merged);
      void saveAppData(merged);
    },
    [commit],
  );

  const resetAll = useCallback(async () => {
    for (const task of tasksRef.current.values()) {
      try {
        task.cancel();
      } catch {
        // ignore
      }
    }
    tasksRef.current.clear();
    mainStorage.clearAll();
    cacheStorage.clearAll();
    providerKvStorage.clearAll();
    providerCookieStorage.clearAll();
    extensionStorage.clearAll();
    providersStorage.setActiveProvider(null);
    providersStorage.setProviderOrder([]);
    commit(() => ({
      ...emptyAppData,
      settings: defaultSettings,
      media: [],
      watchlist: [],
      downloads: [],
      providers: [],
      collections: [],
      searchHistory: [],
      progress: {},
      continueWatching: [],
    }));
    await clearAppData();
  }, [commit]);

  const value: AppContextValue = {
    ready,
    data,
    theme,
    importMedia,
    importFolder,
    addUrlMedia,
    removeMedia,
    toggleWatchlist,
    isWatchlisted,
    updateProgress,
    clearProgress,
    upsertContinueWatching,
    updateContinueWatchingProgress,
    removeContinueWatching,
    clearContinueWatching,
    updateSettings,
    resetSettings,
    enqueueDownload,
    pauseDownload,
    resumeDownload,
    cancelDownload,
    retryDownload,
    removeDownload,
    addProvider,
    removeProvider,
    toggleProvider,
    createCollection,
    updateCollection,
    deleteCollection,
    addToCollection,
    removeFromCollection,
    addSearchHistory,
    removeSearchHistory,
    clearSearchHistory,
    exportBackup,
    importBackup,
    syncWithSnapshot,
    resetAll,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}

export function useTheme() {
  return useApp().theme;
}
