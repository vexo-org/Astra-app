import * as FileSystem from 'expo-file-system/legacy';
import * as RNFS from '@dr.pogodin/react-native-fs';
import { NativeModules, NativeEventEmitter, Platform } from 'react-native';
const sanitizeDownloadFileName = (name: string): string =>
  name.replace(/[^\w.-]+/g, '_').slice(0, 120);

export const formatDownloadBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** unitIndex;
  return `${value >= 10 || unitIndex === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`;
};

export const formatDownloadSpeed = (bytesPerSecond: number): string =>
  `${formatDownloadBytes(bytesPerSecond)}/s`;

export const formatDownloadEta = (
  remainingBytes: number,
  bytesPerSecond: number,
): string => {
  if (
    !Number.isFinite(remainingBytes) ||
    !Number.isFinite(bytesPerSecond) ||
    remainingBytes <= 0 ||
    bytesPerSecond <= 0
  ) return '';
  const totalSeconds = Math.ceil(remainingBytes / bytesPerSecond);
  if (totalSeconds < 60) return `${totalSeconds}s left`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes < 60) return seconds > 0 ? `${minutes}m ${seconds}s left` : `${minutes}m left`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m left` : `${hours}h left`;
};

export type PathDownloadLocation = {
  type: 'path';
  path: string;
  label?: string;
};

export type SafDownloadLocation = {
  type: 'saf';
  uri: string;
  label: string;
};

export type DownloadLocationConfig = PathDownloadLocation | SafDownloadLocation;

const DOWNLOAD_LOCATION_PREFIX = 'download-location:';

export const getTVDefaultDownloadLocation = (): PathDownloadLocation => ({
  type: 'path',
  path: `${FileSystem.documentDirectory}Veda Downloads`,
  label: 'Veda app storage',
});

export const serializeDownloadLocation = (config: DownloadLocationConfig): string => {
  return `${DOWNLOAD_LOCATION_PREFIX}${JSON.stringify(config)}`;
};

export const parseDownloadLocation = (storedValue?: string | null): DownloadLocationConfig | null => {
  if (!storedValue) {
    return Platform.isTV ? getTVDefaultDownloadLocation() : null;
  }
  if (!storedValue.startsWith(DOWNLOAD_LOCATION_PREFIX)) {
    if (Platform.OS === 'android') {
      return Platform.isTV ? getTVDefaultDownloadLocation() : null;
    }
    return { type: 'path', path: storedValue, label: storedValue };
  }
  try {
    const parsed = JSON.parse(storedValue.slice(DOWNLOAD_LOCATION_PREFIX.length)) as DownloadLocationConfig;
    if (parsed.type === 'saf' && parsed.uri && parsed.label) return parsed;
    if (parsed.type === 'path' && parsed.path &&
        (Platform.OS !== 'android' || (Platform.isTV && parsed.path === getTVDefaultDownloadLocation().path))) {
      return { type: 'path', path: parsed.path, label: parsed.label || parsed.path };
    }
  } catch (error) {
    console.log('Failed to parse download location:', error);
  }
  return Platform.isTV ? getTVDefaultDownloadLocation() : null;
};

export const isSafDownloadLocation = (config: DownloadLocationConfig): config is SafDownloadLocation => config.type === 'saf';

export const getDownloadLocationDisplayValue = (config?: DownloadLocationConfig | null): string => {
  if (!config) return 'Select a download folder';
  return config.type === 'saf' ? config.label : config.label || config.path;
};

export const getDownloadLocationPath = (config?: DownloadLocationConfig | null): string | null => {
  return config?.type === 'path' ? config.path : null;
};

export const getAndroidDirectoryLabel = (directoryUri: string): string => {
  const treeMarker = '/tree/';
  const treeIndex = directoryUri.indexOf(treeMarker);
  if (treeIndex === -1) return 'Custom folder';
  const documentId = decodeURIComponent(directoryUri.slice(treeIndex + treeMarker.length));
  const [volume, relativePath = ''] = documentId.split(':');
  if (!relativePath) return volume === 'primary' ? 'Internal storage' : volume;
  return `${volume === 'primary' ? 'Internal storage' : volume}/${relativePath}`;
};

export const selectDownloadLocation = async (): Promise<DownloadLocationConfig | undefined> => {
  if (Platform.OS === 'android') {
    const permissions = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
    if (!permissions.granted) return undefined;
    return { type: 'saf', uri: permissions.directoryUri, label: getAndroidDirectoryLabel(permissions.directoryUri) };
  }
  return undefined;
};

export const validateDownloadLocationAccess = async (location?: DownloadLocationConfig | null): Promise<boolean> => {
  if (!location) return false;
  try {
    if (location.type === 'saf') {
      await FileSystem.StorageAccessFramework.readDirectoryAsync(location.uri);
      return true;
    }
    if (Platform.OS === 'android' && (!Platform.isTV || location.path !== getTVDefaultDownloadLocation().path)) return false;
    try { await FileSystem.makeDirectoryAsync(location.path, { intermediates: true }); } catch {}
    return true;
  } catch (error) {
    console.log('Download location is unavailable:', error);
    return false;
  }
};

export const ensureDownloadLocationAccess = async (location?: DownloadLocationConfig | null): Promise<DownloadLocationConfig | undefined> => {
  if (await validateDownloadLocationAccess(location)) return location || undefined;
  const selectedLocation = await selectDownloadLocation();
  return (await validateDownloadLocationAccess(selectedLocation)) ? selectedLocation : undefined;
};

export const getDownloadFileName = (fileName: string, fileType: string) => `${sanitizeDownloadFileName(fileName)}.${fileType}`;

export const getSafEntryName = (entryUri: string): string => {
  const decodedUri = decodeURIComponent(entryUri).replace(/\/+$/, '');
  const lastSlash = decodedUri.lastIndexOf('/');
  const afterSlash = lastSlash !== -1 ? decodedUri.slice(lastSlash + 1) : decodedUri;
  const lastColon = afterSlash.lastIndexOf(':');
  return lastColon !== -1 ? afterSlash.slice(lastColon + 1) : afterSlash;
};

export const getOrCreateSafDirectory = async (parentUri: string, directoryName: string): Promise<string> => {
  const entries = await FileSystem.StorageAccessFramework.readDirectoryAsync(parentUri);
  const existing = entries.find(entry => getSafEntryName(entry) === directoryName);
  return existing || FileSystem.StorageAccessFramework.makeDirectoryAsync(parentUri, directoryName);
};

export const findSafEntryByName = async (parentUri: string, entryName: string): Promise<string | undefined> => {
  const entries = await FileSystem.StorageAccessFramework.readDirectoryAsync(parentUri);
  return entries.find(entry => getSafEntryName(entry) === entryName);
};

export const LEGACY_VIDEO_EXTENSIONS = ['mp4', 'mkv', 'mov', 'avi'];
export const LEGACY_SUBTITLE_EXTENSIONS = ['srt', 'vtt', 'ass'];

const isLegacyDownloadName = (entryName: string, fileName: string, extensions: string[]) =>
  extensions.some(ext => entryName === `${fileName}.${ext}`);

export const findDownloadedFileByBaseName = async (location: DownloadLocationConfig | null, fileName: string, extensions: string[] = LEGACY_VIDEO_EXTENSIONS) => {
  if (!location) return false;
  try {
    const files = await FileSystem.StorageAccessFramework.readDirectoryAsync((location as SafDownloadLocation).uri);
    const file = files.find(fileUri => isLegacyDownloadName(getSafEntryName(fileUri), fileName, extensions));
    return file || false;
  } catch (error) {
    console.log('Error reading download location:', error);
    return false;
  }
};

export const getDownloadMimeType = (fileType: string) => {
  switch (fileType.toLowerCase()) {
    case 'mp4': return 'video/mp4';
    case 'mkv': return 'video/x-matroska';
    case 'mov': return 'video/quicktime';
    case 'avi': return 'video/x-msvideo';
    case 'srt': return 'application/x-subrip';
    case 'vtt': return 'text/vtt';
    case 'ass': return 'text/plain';
    case 'mp3': return 'audio/mpeg';
    default: return 'application/octet-stream';
  }
};

export const copyFileToSaf = async ({ fromPath, directoryUri, fileName, fileType }: { fromPath: string; directoryUri: string; fileName: string; fileType: string }) => {
  const targetFileName = getDownloadFileName(fileName, fileType);
  const fileUri = await FileSystem.StorageAccessFramework.createFileAsync(directoryUri, targetFileName, getDownloadMimeType(fileType));
  const safCopyModule = NativeModules.SafCopyModule as { copyFileToUri: (fromFilePath: string, toFileUri: string) => Promise<void> } | undefined;
  try {
    if (safCopyModule?.copyFileToUri) {
      await safCopyModule.copyFileToUri(fromPath, fileUri);
      return fileUri;
    }
    const localTarget = `${RNFS.CachesDirectoryPath}/${targetFileName}`;
    await RNFS.copyFile(fromPath, localTarget);
    const data = await RNFS.readFile(localTarget, 'base64');
    await FileSystem.writeAsStringAsync(fileUri, data, { encoding: FileSystem.EncodingType.Base64 });
    await RNFS.unlink(localTarget).catch(() => {});
    return fileUri;
  } catch (error) {
    await FileSystem.StorageAccessFramework.deleteAsync(fileUri).catch(() => {});
    throw error;
  }
};

export const deleteDownloadedFileByBaseName = async (location: DownloadLocationConfig | null, fileName: string, extensions: string[] = LEGACY_VIDEO_EXTENSIONS) => {
  const foundFile = await findDownloadedFileByBaseName(location, fileName, extensions);
  if (!foundFile) return false;
  if (location?.type === 'path') { await FileSystem.deleteAsync(foundFile, { idempotent: true }); return true; }
  await FileSystem.StorageAccessFramework.deleteAsync(foundFile);
  return true;
};

type NativeHttpModule = {
  start(downloadId: string, url: string, destinationUri: string, headers: Record<string, string>, connections: number): Promise<{ downloadedBytes: number; totalBytes: number; destinationUri: string }>;
  pause(downloadId: string): Promise<void>;
  resume(downloadId: string): Promise<void>;
  cancel(downloadId: string, deleteDestination: boolean): Promise<void>;
  uriExists(uriString: string): Promise<boolean>;
  getDownloadDestination(downloadId: string): Promise<{ uri: string; total: number } | null>;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
};

const nativeHttpModule = NativeModules.HttpDownloadModule as NativeHttpModule | undefined;
export const hasNativeHttpDownloader = Platform.OS === 'android' && typeof nativeHttpModule?.start === 'function';

type DownloadProgressSample = { bytesWritten: number; totalBytes: number; speed: number };

export const createDownloadProgressReporter = (
  report: (downloaded: number, total: number, speed: number) => void,
  now: () => number = Date.now,
) => {
  let previousBytes = 0;
  let previousTime = now();
  let smoothedSpeed = 0;
  const PROGRESS_UPDATE_INTERVAL_MS = 500;

  return (progress: DownloadProgressSample): void => {
    const currentTime = now();
    const elapsedMilliseconds = currentTime - previousTime;
    const isComplete = progress.totalBytes > 0 && progress.bytesWritten >= progress.totalBytes;

    if (elapsedMilliseconds < PROGRESS_UPDATE_INTERVAL_MS && !isComplete) return;
    if (elapsedMilliseconds <= 0) return;

    const bytesSincePreviousSample = Math.max(progress.bytesWritten - previousBytes, 0);
    const instantaneousSpeed = (bytesSincePreviousSample * 1000) / elapsedMilliseconds;
    smoothedSpeed = smoothedSpeed > 0 ? smoothedSpeed * 0.35 + instantaneousSpeed * 0.65 : instantaneousSpeed;
    previousBytes = progress.bytesWritten;
    previousTime = currentTime;

    report(progress.bytesWritten, Math.max(progress.totalBytes, 0), smoothedSpeed);
  };
};

export type NativeDownloadController = {
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  cancel: () => Promise<void>;
  startPromise: Promise<{ downloadedBytes: number; totalBytes: number; destinationUri: string }>;
  fileUri: string;
};

export const downloadFileToSafNative = async ({
  recordId,
  url,
  headers,
  directoryUri,
  fileName,
  fileType,
  connections,
  existingDestinationUri,
  onProgress,
}: {
  recordId: string;
  url: string;
  headers: Record<string, string> | undefined;
  directoryUri: string;
  fileName: string;
  fileType: string;
  connections?: number;
  existingDestinationUri?: string;
  onProgress: (sample: { bytesWritten: number; totalBytes: number; speed: number }) => void;
}): Promise<NativeDownloadController> => {
  if (!hasNativeHttpDownloader || !nativeHttpModule) {
    throw new Error('Native HttpDownloadModule is not available');
  }

  const targetFileName = getDownloadFileName(fileName, fileType);
  // Reuse the existing SAF document when resuming so the native module opens the
  // partial file (and its persisted metadata) instead of createFileAsync returning
  // a new/truncated document that would restart the download from byte 0.
  let fileUri = existingDestinationUri;
  if (fileUri) {
    try {
      const exists = await nativeHttpModule.uriExists(fileUri);
      if (!exists) fileUri = undefined;
    } catch {
      fileUri = undefined;
    }
  }
  if (!fileUri) {
    fileUri = await FileSystem.StorageAccessFramework.createFileAsync(
      directoryUri,
      targetFileName,
      getDownloadMimeType(fileType),
    );
  }

  const emitter = new NativeEventEmitter(nativeHttpModule);
  const reportProgress = createDownloadProgressReporter(
    (downloaded, total, speed) => onProgress({ bytesWritten: downloaded, totalBytes: total, speed }),
  );

  const progressSubscription = emitter.addListener('VegaHttpDownloadProgress', (event: any) => {
    if (event.downloadId !== recordId) return;
    reportProgress({ bytesWritten: event.downloadedBytes, totalBytes: event.totalBytes, speed: event.speed ?? 0 });
  });

  const stateSubscription = emitter.addListener('VegaHttpDownloadState', (event: any) => {
    if (event.downloadId !== recordId) return;
  });

  const startPromise = nativeHttpModule.start(
    recordId,
    url,
    fileUri,
    headers || {},
    connections ?? 4,
  ).catch((error: any) => {
    // DOWNLOAD_ACTIVE: native job already exists (e.g. controller was lost,
    // download is already running). Treat as already-attached; progress events
    // still arrive via the native event emitter.
    if (error?.code === 'DOWNLOAD_ACTIVE' ||
        error?.message?.includes('already active')) {
      return { downloadedBytes: 0, totalBytes: 0, destinationUri: fileUri };
    }
    throw error;
  });

  // Cleanup the event listeners once the transfer settles. The `.catch` keeps this
  // cleanup chain from surfacing a second unhandled rejection when the native
  // start promise rejects (e.g. the download was cancelled) — the caller still
  // observes the original rejection on `startPromise`.
  startPromise
    .finally(() => {
      progressSubscription.remove();
      stateSubscription.remove();
    })
    .catch(() => undefined);

  return {
    pause: () => nativeHttpModule!.pause(recordId),
    resume: () => nativeHttpModule!.resume(recordId),
    cancel: () => nativeHttpModule!.cancel(recordId, true),
    startPromise,
    fileUri,
  };
};

export const pauseNativeDownload = async (recordId: string): Promise<void> => {
  if (nativeHttpModule) {
    await nativeHttpModule.pause(recordId).catch(() => undefined);
  }
};

export const resumeNativeDownload = async (recordId: string): Promise<void> => {
  if (nativeHttpModule) {
    await nativeHttpModule.resume(recordId).catch(() => undefined);
  }
};

export const cancelNativeDownload = async (recordId: string, deleteDestination: boolean = true): Promise<void> => {
  if (nativeHttpModule) {
    await nativeHttpModule.cancel(recordId, deleteDestination).catch(() => undefined);
  }
};

/**
 * Recover the persisted destination URI of a partial native download (e.g. after the
 * app was killed) so the next start reuses the existing SAF document and resumes from
 * its current byte offset instead of creating a fresh truncated file.
 */
export const getNativeDownloadDestination = async (recordId: string): Promise<string | undefined> => {
  if (!nativeHttpModule) return undefined;
  try {
    const info = await nativeHttpModule.getDownloadDestination(recordId);
    return info?.uri ?? undefined;
  } catch {
    return undefined;
  }
};

// Veda downloadFileToSaf: uses native HttpDownloadModule when available,
// falls back to Expo FileSystem + SAF copy otherwise.
export const downloadFileToSaf = async (
  url: string,
  _headers: Record<string, string> | undefined,
  directoryUri: string,
  fileName: string,
  fileType: string,
  onProgress?: (p: { bytesWritten: number; totalBytes: number }) => void,
  setTask?: (t: any) => void,
  _resumeState?: any,
  initialBytesWritten?: number,
  initialTotalBytes?: number,
): Promise<string> => {
  const target = `${FileSystem.cacheDirectory}${fileName}`;
  let resumeData: string | undefined;
  if (typeof _resumeState === 'string') {
    resumeData = _resumeState;
  } else if (_resumeState && typeof _resumeState === 'object') {
    resumeData = (_resumeState as { resumeData?: string }).resumeData;
  }
  let reportedTotalBytes = initialTotalBytes || 0;
  let notifiedBytesWritten = initialBytesWritten || 0;
  const downloadResumable = FileSystem.createDownloadResumable(
    url,
    target,
    {},
    (progress) => {
      if (onProgress) {
        if (progress.totalBytesExpectedToWrite > 0) {
          if (progress.totalBytesExpectedToWrite >= reportedTotalBytes) {
            reportedTotalBytes = progress.totalBytesExpectedToWrite;
          }
        }
        const isIncremental = progress.totalBytesWritten < notifiedBytesWritten;
        const reportedBytes = isIncremental ? progress.totalBytesWritten + (initialBytesWritten || 0) : progress.totalBytesWritten;
        const cumulativeBytes = Math.max(reportedBytes, notifiedBytesWritten);
        notifiedBytesWritten = cumulativeBytes;
        onProgress({ bytesWritten: cumulativeBytes, totalBytes: reportedTotalBytes });
      }
    },
    resumeData,
  );
  const result = await downloadResumable.downloadAsync();
  if (setTask) setTask(downloadResumable);
  const safUri = await copyFileToSaf({ fromPath: result?.uri || target, directoryUri, fileName, fileType });
  return safUri;
};

import { mainStorage } from './storage/storageService';

export const getStoredDownloadLocation = (): DownloadLocationConfig | null => {
  try {
    const raw = mainStorage.getString('downloadLocation');
    return parseDownloadLocation(raw);
  } catch {
    return null;
  }
};

export const storeDownloadLocation = (config: DownloadLocationConfig | null) => {
  try {
    if (!config) { mainStorage.delete('downloadLocation'); return; }
    mainStorage.setString('downloadLocation', serializeDownloadLocation(config));
  } catch {}
};
