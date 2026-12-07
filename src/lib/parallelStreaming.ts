import { NativeModules, Platform } from 'react-native';

/**
 * Sends the "Faster playback on slow servers" setting to the native player.
 * The player reads it whenever it opens a video (react-native-video's
 * ParallelDataSource). Direct progressive links only, not HLS.
 */
export const syncParallelStreaming = (enabled: boolean): void => {
  if (Platform.OS !== 'android') return;
  NativeModules.HttpDownloadModule?.setParallelStreaming?.(enabled);
};