import { NativeModules, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';

const RNApkInstaller =
  Platform.OS === 'android'
    ? (require('@akashsharma91050/react-native-apk-installer').default as
        | {
            haveUnknownAppSourcesPermission(): Promise<unknown>;
            packageName: string;
          }
        | undefined)
    : undefined;

export async function hasUnknownAppSourcesPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  if (!RNApkInstaller) return false;
  try {
    const permission = await RNApkInstaller.haveUnknownAppSourcesPermission();
    if (typeof permission === 'boolean') {
      return permission;
    }
    return typeof permission === 'number' && permission < 26;
  } catch {
    return false;
  }
}

export async function requestUnknownAppSourcesPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  const packageName = RNApkInstaller?.packageName;
  if (!packageName) {
    return false;
  }
  try {
    await IntentLauncher.startActivityAsync(
      IntentLauncher.ActivityAction.MANAGE_UNKNOWN_APP_SOURCES,
      { data: `package:${packageName}` },
    );
    return await hasUnknownAppSourcesPermission();
  } catch {
    return false;
  }
}

export async function launchApkInstaller(filePath: string): Promise<void> {
  if (Platform.OS !== 'android') throw new Error('Install iOS updates through your signing service or TestFlight.');
  const fileUri = filePath.startsWith('file://') ? filePath : `file://${filePath}`;
  const contentUri = await FileSystem.getContentUriAsync(fileUri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    flags: 1, // Intent.FLAG_GRANT_READ_URI_PERMISSION
    type: 'application/vnd.android.package-archive',
  });
}

export async function canInstallApk(): Promise<boolean> {
  return hasUnknownAppSourcesPermission();
}

export async function requestInstallPermission(): Promise<void> {
  await requestUnknownAppSourcesPermission();
}

export function isInAppUpdateSupported(): boolean {
  return Platform.OS === 'android' && !!RNApkInstaller;
}
