import { NativeModules, Platform, ToastAndroid } from 'react-native';
import { loadAppData } from '../../services/storage';
import type { ByeDpiModuleSpec, WarpStatus } from './warpService';

const { ByeDpiModule, WarpModule } = NativeModules as {
  ByeDpiModule?: ByeDpiModuleSpec;
  WarpModule?: { stopWarp(): Promise<WarpStatus> };
};

export const DEFAULT_BYEDPI_ARGS = '--split 1 --disorder 1 --auto=torst';

export interface ByeDpiPreset {
  id: string;
  name: string;
  args: string;
  description: string;
}

export const BYEDPI_PRESETS: ByeDpiPreset[] = [
  { id: 'split_disorder', name: 'Split & Disorder', args: '--split 1 --disorder 1 --auto=torst', description: 'Recommended for all networks and CDNs' },
  { id: 'disorder', name: 'Disorder only', args: '--disorder 1 --auto=torst', description: 'Reorders first byte to bypass SNI inspect' },
  { id: 'split', name: 'Split only', args: '--split 1', description: 'Splits TLS handshake into 2 segments' },
  { id: 'fake_oob', name: 'Fake packet (OOB)', args: '-s 1 -q 1 -Y', description: 'Aggressive bypass for strict firewalls' },
];

export interface ByeDpiStatus {
  running: boolean;
  port?: number;
}

export const isByeDpiSupported = (): boolean => Platform.OS === 'android' && Boolean(ByeDpiModule);

export const startByeDpi = async (customArgs?: string): Promise<ByeDpiStatus> => {
  if (!isByeDpiSupported()) return { running: false };
  const args =
    customArgs !== undefined
      ? customArgs
      : (await loadAppData()).settings.byeDpiArgs;
  return ByeDpiModule!.startByeDpi(args || DEFAULT_BYEDPI_ARGS);
};

export const stopByeDpi = async (): Promise<ByeDpiStatus> => {
  if (!isByeDpiSupported()) return { running: false };
  return ByeDpiModule!.stopByeDpi();
};

export const getByeDpiStatus = async (): Promise<ByeDpiStatus> => {
  if (!isByeDpiSupported()) return { running: false };
  return ByeDpiModule!.getStatus();
};

export const toggleByeDpi = async (enabled: boolean, args?: string): Promise<ByeDpiStatus> => {
  try {
    if (enabled) {
      if (WarpModule) {
        WarpModule.stopWarp().catch(() => {});
      }
      return await startByeDpi(args);
    }
    return await stopByeDpi();
  } catch (error) {
    console.warn('[ByeDPI] toggle failed:', error);
    return { running: false };
  }
};

export const syncByeDpiSettings = async (): Promise<void> => {
  if (!isByeDpiSupported()) return;
  const { settings } = await loadAppData();
  if (settings.byeDpiEnabled) {
    try {
      await startByeDpi();
    } catch (e) {
      console.warn('[ByeDPI] Startup initialization warning:', e);
      ToastAndroid.show('Failed to start ByeDPI.', ToastAndroid.SHORT);
    }
  } else {
    await stopByeDpi();
  }
};