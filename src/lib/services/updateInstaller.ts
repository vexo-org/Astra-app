import { NativeModules, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { ResultCode } from 'expo-intent-launcher';

interface ApkInstallerNative {
  haveUnknownAppSourcesPermission(): Promise<boolean>;
  launchApkInstaller(filePath: string): Promise<void>;
}

const native = NativeModules.ApkInstaller as ApkInstallerNative | undefined;

export async function hasUnknownAppSourcesPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  if (!native) return false;
  try {
    return await native.haveUnknownAppSourcesPermission();
  } catch {
    return false;
  }
}

export async function requestUnknownAppSourcesPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  try {
    await IntentLauncher.startActivityAsync(
      IntentLauncher.ActivityAction.MANAGE_UNKNOWN_APP_SOURCES,
      { data: 'package:app.astra.mobile' },
    );
    // After user returns from settings, check again
    return await hasUnknownAppSourcesPermission();
  } catch {
    return false;
  }
}

export async function launchApkInstaller(filePath: string): Promise<void> {
  if (Platform.OS !== 'android') throw new Error('Install iOS updates through your signing service or TestFlight.');
  if (!native) throw new Error('In-app updates are not available on this build.');
  
  await native.launchApkInstaller(filePath);
}

export async function canInstallApk(): Promise<boolean> {
  return hasUnknownAppSourcesPermission();
}

export async function requestInstallPermission(): Promise<boolean> {
  return requestUnknownAppSourcesPermission();
}

export function isInAppUpdateSupported(): boolean {
  return Platform.OS === 'android' && !!native;
}