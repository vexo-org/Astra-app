import type { PersistedAppData } from '../types';

export interface SyncSnapshot {
  version: number;
  data: PersistedAppData;
  exportedAt: number;
  device?: string;
}

export function createSyncSnapshot(data: PersistedAppData): SyncSnapshot {
  return {
    version: 1,
    data,
    exportedAt: Date.now(),
  };
}

export function mergeSyncSnapshots(local: PersistedAppData, remote: SyncSnapshot): PersistedAppData {
  const merged: PersistedAppData = {
    ...local,
    media: mergeById(local.media, remote.data.media, (item) => item.updatedAt),
    watchlist: unique([...local.watchlist, ...remote.data.watchlist]),
    progress: mergeProgress(local.progress, remote.data.progress),
    downloads: mergeById(local.downloads, remote.data.downloads, (item) => item.updatedAt),
    settings: { ...local.settings, ...remote.data.settings },
    providers: mergeById(local.providers, remote.data.providers, (item) => item.createdAt),
    collections: mergeById(local.collections, remote.data.collections, (item) => item.createdAt),
    searchHistory: unique([...remote.data.searchHistory, ...local.searchHistory]).slice(0, 20),
    continueWatching: mergeById(
      local.continueWatching ?? [],
      remote.data.continueWatching ?? [],
      (item) => item.updatedAt,
    ).slice(0, 30),
  };
  return merged;
}

function unique<T>(values: T[]): T[] {
  return Array.from(new Set(values));
}

function mergeById<T extends { id: string }>(
  local: T[],
  remote: T[],
  getTimestamp: (item: T) => number,
): T[] {
  const map = new Map<string, T>();
  for (const item of local) map.set(item.id, item);
  for (const item of remote) {
    const existing = map.get(item.id);
    if (!existing || getTimestamp(item) >= getTimestamp(existing)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

function mergeProgress(
  local: PersistedAppData['progress'],
  remote: PersistedAppData['progress'],
): PersistedAppData['progress'] {
  const merged = { ...local };
  for (const [key, value] of Object.entries(remote)) {
    const existing = merged[key];
    if (!existing || value.updatedAt >= existing.updatedAt) {
      merged[key] = value;
    }
  }
  return merged;
}