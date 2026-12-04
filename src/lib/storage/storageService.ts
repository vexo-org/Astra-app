import { MMKVLoader } from 'react-native-mmkv-storage';

/**
 * Interface for the StorageService class
 */
export interface IStorageService {
  getRevision?(key: string): number;
  getString(key: string): string | undefined;
  setString(key: string, value: string): void;
  getBool(key: string, defaultValue?: boolean): boolean;
  setBool(key: string, value: boolean): void;
  getNumber(key: string): number | undefined;
  setNumber(key: string, value: number): void;
  getObject<T>(key: string): T | undefined;
  setObject<T>(key: string, value: T): void;
  getArray<T>(key: string): T[] | undefined;
  setArray<T>(key: string, value: T[]): void;
  delete(key: string): void;
  contains(key: string): boolean;
  hasKey(key: string): boolean;
  clearAll(): void;
  getKeys(): Promise<string[]>;
  hydrate?(): Promise<void>;
}

/**
 * High-performance storage service backed by MMKV (synchronous native reads and
 * writes) with per-key revision tracking for change detection. Mirrors Vega's
 * StorageService so consumers get instant, synchronous persistence.
 */
export class StorageService implements IStorageService {
  private readonly storage: ReturnType<MMKVLoader['initialize']>;
  private readonly keyRevisions = new Map<string, number>();
  private revision = 0;
  private clearedAt = 0;

  constructor(instanceId?: string) {
    const loader = new MMKVLoader();
    this.storage = instanceId
      ? loader.withInstanceID(instanceId).initialize()
      : loader.initialize();
  }

  // MMKV is synchronous; hydrate is a no-op kept for interface compatibility.
  async hydrate(): Promise<void> {}

  getRevision(key: string): number {
    return this.keyRevisions.get(key) ?? this.clearedAt;
  }

  private didWrite(key: string): void {
    this.keyRevisions.set(key, ++this.revision);
  }

  getString(key: string): string | undefined {
    return this.storage.getString(key) ?? undefined;
  }

  setString(key: string, value: string): void {
    this.storage.setString(key, value);
    this.didWrite(key);
  }

  getBool(key: string, defaultValue?: boolean): boolean {
    const value = this.storage.getBool(key);
    return value == null ? defaultValue ?? false : value;
  }

  setBool(key: string, value: boolean): void {
    this.storage.setBool(key, value);
    this.didWrite(key);
  }

  getNumber(key: string): number | undefined {
    // Numbers are stored as strings to preserve floating-point precision
    // (e.g. playback positions); MMKV only exposes integer accessors.
    const raw = this.storage.getString(key);
    if (raw == null) return undefined;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  setNumber(key: string, value: number): void {
    this.storage.setString(key, String(value));
    this.didWrite(key);
  }

  getObject<T>(key: string): T | undefined {
    const json = this.getString(key);
    if (!json) return undefined;
    try {
      return JSON.parse(json) as T;
    } catch (e) {
      console.error(`Failed to parse stored object for key ${key}:`, e);
      return undefined;
    }
  }

  setObject<T>(key: string, value: T): void {
    this.setString(key, JSON.stringify(value));
  }

  getArray<T>(key: string): T[] | undefined {
    return this.getObject<T[]>(key);
  }

  setArray<T>(key: string, value: T[]): void {
    this.setObject(key, value);
  }

  delete(key: string): void {
    this.storage.removeItem(key);
    this.didWrite(key);
  }

  contains(key: string): boolean {
    return (
      this.storage.getString(key) !== undefined ||
      this.storage.getBool(key) !== undefined
    );
  }

  hasKey(key: string): boolean {
    return this.storage.indexer.hasKey(key);
  }

  clearAll(): void {
    this.storage.clearStore();
    this.keyRevisions.clear();
    this.clearedAt = ++this.revision;
  }

  async getKeys(): Promise<string[]> {
    if (this.storage?.indexer?.getKeys) {
      try {
        const keys = await this.storage.indexer.getKeys();
        return Array.isArray(keys) ? keys : [];
      } catch {
        return [];
      }
    }
    return [];
  }
}

export const mainStorage: IStorageService = new StorageService();
export const cacheStorage: IStorageService = new StorageService('cache');
export const providerKvStorage: IStorageService = new StorageService('provider_kv');
export const providerCookieStorage: IStorageService = new StorageService('provider_cookies');
export const createZustandStorage = (storage = mainStorage) => ({
  getItem: (name: string) => storage.getString(name) ?? null,
  setItem: (name: string, value: string) => storage.setString(name, value),
  removeItem: (name: string) => storage.delete(name),
});
