import { NativeModules } from 'react-native';
import { mainStorage } from './storage/storageService';

export type ExternalAppKind = 'player' | 'downloader';
export type ExternalApp = { packageName: string; name: string; icon?: string };

export const externalAppKey = (kind: ExternalAppKind) =>
  kind === 'player' ? 'externalPlayerApp' : 'externalDownloaderApp';

export const getExternalApp = (kind: ExternalAppKind) =>
  mainStorage.getString(externalAppKey(kind)) || 'ask';

export const setExternalApp = (kind: ExternalAppKind, packageName: string) =>
  mainStorage.setString(externalAppKey(kind), packageName);

export async function listExternalApps(kind: ExternalAppKind): Promise<ExternalApp[]> {
  return NativeModules.ExternalApps?.list(kind) || [];
}

export async function openExternalApp(
  kind: ExternalAppKind,
  url: string,
  mime: string | null,
  headers?: Record<string, string>,
  title?: string,
) {
  if (!NativeModules.ExternalApps)
    throw new Error('Rebuild Astra to use external app selection.');
  return NativeModules.ExternalApps.open(
    url,
    mime,
    getExternalApp(kind),
    headers || null,
    title || null,
  );
}