import * as FileSystem from 'expo-file-system/legacy';
import { DownloadTask, File } from 'expo-file-system';
import { cacheStorage } from './storage/storageService';

export type SafDownloadLocation = {
  type: 'saf';
  uri: string;
  label: string;
};

export type DownloadLocationConfig = SafDownloadLocation;

const STORAGE_KEY = 'download-location';

const getAndroidDirectoryLabel = (directoryUri: string): string => {
  const treeMarker = '/tree/';
  const treeIndex = directoryUri.indexOf(treeMarker);
  if (treeIndex === -1) {
    return 'Custom folder';
  }
  const documentId = decodeURIComponent(
    directoryUri.slice(treeIndex + treeMarker.length),
  );
  const [volume, relativePath = ''] = documentId.split(':');
  if (!relativePath) {
    return volume === 'primary' ? 'Internal storage' : volume;
  }
  return `${volume === 'primary' ? 'Internal storage' : volume}/${relativePath}`;
};

export const getStoredDownloadLocation = (): DownloadLocationConfig | null => {
  const raw = cacheStorage.getString(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as DownloadLocationConfig;
    if (parsed?.type === 'saf' && parsed.uri && parsed.label) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
};

export const storeDownloadLocation = (
  location: DownloadLocationConfig | null,
): void => {
  if (!location) {
    cacheStorage.setString(STORAGE_KEY, '');
    return;
  }
  cacheStorage.setString(STORAGE_KEY, JSON.stringify(location));
};

export const getDownloadLocationDisplayValue = (
  config?: DownloadLocationConfig | null,
): string => {
  if (!config) return 'Select a download folder';
  return config.label || config.uri;
};

export const selectDownloadLocation = async (): Promise<
  DownloadLocationConfig | undefined
> => {
  const permissions =
    await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!permissions.granted) {
    return undefined;
  }
  return {
    type: 'saf',
    uri: permissions.directoryUri,
    label: getAndroidDirectoryLabel(permissions.directoryUri),
  };
};

export const validateDownloadLocationAccess = async (
  location?: DownloadLocationConfig | null,
): Promise<boolean> => {
  if (!location || location.type !== 'saf') {
    return false;
  }
  try {
    await FileSystem.StorageAccessFramework.readDirectoryAsync(location.uri);
    return true;
  } catch {
    return false;
  }
};

export const ensureDownloadLocationAccess = async (
  location?: DownloadLocationConfig | null,
): Promise<DownloadLocationConfig | undefined> => {
  if (await validateDownloadLocationAccess(location)) {
    return location || undefined;
  }
  const selected = await selectDownloadLocation();
  if (selected && (await validateDownloadLocationAccess(selected))) {
    storeDownloadLocation(selected);
    return selected;
  }
  return undefined;
};

const mimeTypeFor = (fileType?: string): string => {
  const t = (fileType || 'mp4').toLowerCase();
  if (t === 'mkv') return 'video/x-matroska';
  if (t === 'mov') return 'video/quicktime';
  if (t === 'avi') return 'video/x-msvideo';
  if (t === 'webm') return 'video/webm';
  return 'video/mp4';
};

export const downloadFileToSaf = async (
  url: string,
  headers: Record<string, string> | undefined,
  safDirUri: string,
  fileName: string,
  fileType: string | undefined,
  onProgress?: (data: {
    bytesWritten: number;
    totalBytes: number;
  }) => void,
  onTask?: (task: DownloadTask) => void,
  resumeState?: unknown,
): Promise<string | null> => {
  const progress = (p: { bytesWritten: number; totalBytes: number }) => {
    if (onProgress) {
      onProgress({ bytesWritten: p.bytesWritten, totalBytes: p.totalBytes });
    }
  };
  let task: DownloadTask;
  if (resumeState) {
    task = DownloadTask.fromSavable(resumeState as never, { onProgress: progress });
  } else {
    const safUri = await FileSystem.StorageAccessFramework.createFileAsync(
      safDirUri,
      fileName,
      mimeTypeFor(fileType),
    );
    task = File.createDownloadTask(url, new File(safUri), {
      headers,
      onProgress: progress,
    });
  }
  if (onTask) onTask(task);
  // Resolves with the file on completion, or null when the task is paused.
  const result = resumeState ? await task.resumeAsync() : await task.downloadAsync();
  if (!result) {
    return null;
  }
  return result.uri;
};