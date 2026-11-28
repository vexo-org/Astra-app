import { NativeModules, Platform } from 'react-native';

const { WarpModule, ByeDpiModule } = NativeModules as {
  WarpModule?: WarpModuleSpec;
  ByeDpiModule?: ByeDpiModuleSpec;
};

export interface WarpStatus {
  running: boolean;
  port?: number;
}

export interface WarpModuleSpec {
  startWarp(): Promise<WarpStatus>;
  stopWarp(): Promise<WarpStatus>;
  getStatus(): Promise<WarpStatus>;
}

export interface ByeDpiModuleSpec {
  startByeDpi(args: string): Promise<WarpStatus>;
  stopByeDpi(): Promise<WarpStatus>;
  getStatus(): Promise<WarpStatus>;
}

export const isWarpSupported = (): boolean => Platform.OS === 'android' && Boolean(WarpModule);

export const startWarp = async (): Promise<WarpStatus> => {
  if (!isWarpSupported()) return { running: false };
  return WarpModule!.startWarp();
};

export const stopWarp = async (): Promise<WarpStatus> => {
  if (!isWarpSupported()) return { running: false };
  return WarpModule!.stopWarp();
};

export const getWarpStatus = async (): Promise<WarpStatus> => {
  if (!isWarpSupported()) return { running: false };
  return WarpModule!.getStatus();
};

export const toggleWarp = async (enabled: boolean): Promise<WarpStatus> => {
  try {
    if (enabled) {
      if (ByeDpiModule) {
        ByeDpiModule.stopByeDpi().catch(() => {});
      }
      return await startWarp();
    }
    return await stopWarp();
  } catch (error) {
    console.warn('[WARP] toggle failed:', error);
    return { running: false };
  }
};