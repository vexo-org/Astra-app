import { NativeModules, Platform } from 'react-native';
import { pickLocalFolder as pickAstraFolder } from '../../services/media';
import { takePersistableUriPermission } from '../../lib/uriPermission';
import type { LocalEntry } from './model';

// Vega-style: persist read access so the folder stays readable across app
// restarts, then list its children via the native UriPermissionModule.
export async function pickLocalFolder(): Promise<{ uri: string; name: string } | undefined> {
  if (Platform.OS !== 'android') return pickAstraFolder();
  const result = await (async () => {
    // Reuse Astra's SAF picker for the directory URI.
    return pickAstraFolder();
  })();
  if (!result) return undefined;
  await takePersistableUriPermission(result.uri);
  return result;
}

export async function listLocalFolder(uri: string): Promise<LocalEntry[]> {
  if (Platform.OS === 'android') {
    const module = NativeModules.UriPermissionModule;
    if (!module?.listDirectory) throw new Error('Folder imports require the updated Android build.');
    const result = await module.listDirectory(uri);
    return (result as any[]).map((e) => ({
      uri: e.uri,
      name: e.name,
      directory: !!e.directory,
    }));
  }
  return [];
}