import { NativeModules, Platform } from 'react-native';

const { DohModule } = NativeModules as {
  DohModule?: {
    setWebViewProxyEnabled?: (enabled: boolean) => Promise<boolean>;
    setExternalPlayerProxyEnabled?: (enabled: boolean) => Promise<boolean>;
  };
};

export const setWebViewProxyEnabled = async (enabled: boolean): Promise<void> => {
  if (Platform.OS !== 'android' || !DohModule?.setWebViewProxyEnabled) return;
  try {
    await DohModule.setWebViewProxyEnabled(enabled);
  } catch {
    // ignore
  }
};

export const setExternalPlayerProxyEnabled = async (enabled: boolean): Promise<void> => {
  if (Platform.OS !== 'android' || !DohModule?.setExternalPlayerProxyEnabled) return;
  try {
    await DohModule.setExternalPlayerProxyEnabled(enabled);
  } catch {
    // ignore
  }
};
