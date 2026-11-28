import AsyncStorage from '@react-native-async-storage/async-storage';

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
 * High-performance storage service backed by AsyncStorage with an in-memory
 * synchronous mirror for instant reads and background writes.
 */
export class StorageService implements IStorageService {
  private readonly store = new Map<string, string | boolean | number>();
  private readonly keyRevisions = new Map<string, number>();
  private revision = 0;
  private clearedAt = 0;
  private hydrated = false;
  private readonly prefix: string;

  constructor(instanceId?: string) {
    this.prefix = instanceId ? `astra_${instanceId}:` : 'astra_main:';
    void this.hydrate();
  }

  async hydrate(): Promise<void> {
    if (this.hydrated) return;
    try {
      const keys = await AsyncStorage.getAllKeys();
      const scopedKeys = keys.filter((k) => k.startsWith(this.prefix));
      if (scopedKeys.length > 0) {
        const entries = await AsyncStorage.multiGet(scopedKeys);
        for (const [fullKey, value] of entries) {
          if (value != null) {
            this.store.set(fullKey.slice(this.prefix.length), value);
          }
        }
      }
    } catch (error) {
      console.warn('StorageService hydrate failed:', error);
    } finally {
      this.hydrated = true;
    }
  }

  getRevision(key: string): number {
    return this.keyRevisions.get(key) ?? this.clearedAt;
  }

  private didWrite(key: string): void {
    this.keyRevisions.set(key, ++this.revision);
  }

  private persist(key: string, value: string | boolean | number | null): void {
    const fullKey = `${this.prefix}${key}`;
    if (value === null) {
      AsyncStorage.removeItem(fullKey).catch(() => {});
    } else {
      AsyncStorage.setItem(fullKey, String(value)).catch(() => {});
    }
  }

  getString(key: string): string | undefined {
    const val = this.store.get(key);
    return typeof val === 'string' ? val : undefined;
  }

  setString(key: string, value: string): void {
    this.store.set(key, value);
    this.persist(key, value);
    this.didWrite(key);
  }

  getBool(key: string, defaultValue?: boolean): boolean {
    const val = this.store.get(key);
    if (typeof val === 'boolean') return val;
    if (typeof val === 'string') return val === 'true';
    return defaultValue ?? false;
  }

  setBool(key: string, value: boolean): void {
    this.store.set(key, value);
    this.persist(key, value);
    this.didWrite(key);
  }

  getNumber(key: string): number | undefined {
    const val = this.store.get(key);
    if (typeof val === 'number') return val;
    if (typeof val === 'string') {
      const parsed = Number(val);
      return Number.isFinite(parsed) ? parsed : undefined;
    }
    return undefined;
  }

  setNumber(key: string, value: number): void {
    this.store.set(key, value);
    this.persist(key, value);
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
    this.store.delete(key);
    this.persist(key, null);
    this.didWrite(key);
  }

  contains(key: string): boolean {
    return this.store.has(key);
  }

  hasKey(key: string): boolean {
    return this.store.has(key);
  }

  clearAll(): void {
    const scopedKeys = Array.from(this.store.keys());
    for (const k of scopedKeys) {
      this.delete(k);
    }
    this.keyRevisions.clear();
    this.clearedAt = ++this.revision;
  }

  async getKeys(): Promise<string[]> {
    return Array.from(this.store.keys());
  }
}

export const mainStorage: IStorageService = new StorageService();
export const cacheStorage: IStorageService = new StorageService('cache');
export const providerKvStorage: IStorageService = new StorageService('provider_kv');
export const providerCookieStorage: IStorageService = new StorageService('provider_cookies');