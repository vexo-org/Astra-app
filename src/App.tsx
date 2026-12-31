import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { enableFreeze, enableScreens } from 'react-native-screens';
import Orientation from 'react-native-orientation-locker';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_700Bold } from '@expo-google-fonts/inter';
import { AppProvider, useApp, useTheme } from './context/AppContext';
import { ProviderLibraryProvider } from './context/ProviderLibraryContext';
import { ProviderSandboxHost } from './components/ProviderSandboxHost';
import { WafWebViewDialog } from './components/WafWebViewDialog';
import AppDialogHost from './components/AppDialogHost';
import VerificationConsentDialog from './components/VerificationConsentDialog';
import { showAppDialog } from './lib/zustand/appDialogStore';
import { loadVerificationWindowPolicy } from './lib/services/verificationConsentStore';
import { BottomNav } from './components/BottomNav';
import { isTV } from './lib/tv/constants';
import { syncByeDpiSettings } from './lib/services/byeDpiService';
import { syncParallelStreaming } from './lib/parallelStreaming';
import { installAppLog } from './lib/services/appLog';
import { updateProvidersService } from './lib/services/UpdateProviders';
import { notificationService } from './lib/services/Notification';
import { navigationWorkListeners, scheduleWhenIdle } from './lib/performance/idleWork';
import { navigationRef } from './lib/navigation/navigationRef';
import Constants from 'expo-constants';
import { Platform, AppState } from 'react-native';
import { isPlayStoreBuild } from './lib/appBuildConfig';
import { STORAGE_KEY, loadAppData, saveAppData, isOtaUpdatesEnabled, getOtaDismissedId, setOtaDismissedId } from './services/storage';
import { checkForOtaUpdate, downloadAndApplyOta } from './lib/services/otaUpdateService';
import { hideBootSplash, SPLASH_FALLBACK_HIDE_MS } from './lib/utils/bootSplash';
import {
  getInitialVideoIntent,
  subscribeVideoIntent,
  setVideoIntentsEnabled,
  supportsVideoIntents,
  videoIntentPlayerParams,
  type VideoIntentPayload,
} from './lib/services/videoIntent';
import type {
  RootStackParamList,
  TabStackParamList,
  HomeStackParamList,
  SearchStackParamList,
  WatchListStackParamList,
  DownloadsStackParamList,
  SettingsStackParamList,
} from './lib/navigation/navigationRef';

import Home from './app/(tabs)/index';
import Search from './app/(tabs)/search';
import Library from './app/(tabs)/library';
import Downloads from './app/(tabs)/downloads';
import DownloadedDetails from './app/downloaded-details';
import Settings from './app/(tabs)/settings';
import Details from './app/details';
import SearchResults from './app/search-results';
import Catalog from './app/catalog';
import LocalContent from './app/local-content';
import Providers from './app/providers';
import Player from './app/player';
import WebviewScreen from './app/webview';
import SettingsAbout, { checkForAppUpdate } from './app/settings/about';
import SettingsAppearance from './app/settings/appearance';
import SettingsData from './app/settings/data';
import SettingsPlayer from './app/settings/player';
import SettingsSubtitles from './app/settings/subtitles';
import SettingsControl from './app/settings/control';
import SettingsPreferences from './app/settings/preferences';
import SettingsWatchHistory from './app/settings/watchhistory';

// (JS paused) instead of running in the background. Without this, freezeOnBlur
// is a no-op and background tabs keep re-rendering/timers → tab-switch jank.
enableScreens(true);
enableFreeze(true);

const Tab = createBottomTabNavigator<TabStackParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();
const HomeStack = createNativeStackNavigator<HomeStackParamList>();
const SearchStack = createNativeStackNavigator<SearchStackParamList>();
const WatchListStack = createNativeStackNavigator<WatchListStackParamList>();
const DownloadsStack = createNativeStackNavigator<DownloadsStackParamList>();
const SettingsStack = createNativeStackNavigator<SettingsStackParamList>();

const stackScreenOptions = {
  headerShown: false,
  animation: 'ios_from_right' as const,
  animationDuration: 200,
  freezeOnBlur: true,
  // instead of the default white, so fast taps never flash white.
  contentStyle: { backgroundColor: 'transparent' },
};

// Vega parity (lib/services/videoIntent + App.tsx): a video opened from another
// app is pushed onto the Player. If navigation is not ready yet, the payload is
// kept until the navigator mounts.
let pendingVideo: VideoIntentPayload | undefined;
let videoIntentsEnabled = true;
const openVideoIntent = (payload: VideoIntentPayload): void => {
  if (!videoIntentsEnabled) return;
  if (!navigationRef.isReady()) {
    pendingVideo = payload;
    return;
  }
  pendingVideo = undefined;
  navigationRef.dispatch({
    type: navigationRef.getCurrentRoute()?.name === 'Player' ? 'REPLACE' : 'PUSH',
    payload: { name: 'Player', params: videoIntentPlayerParams(payload) },
  } as any);
};

function HomeStackScreen() {
  return (
    <HomeStack.Navigator screenListeners={navigationWorkListeners} screenOptions={stackScreenOptions}>
      <HomeStack.Screen name="Home" component={Home} />
      <HomeStack.Screen name="Info" component={Details} />
      <HomeStack.Screen name="ScrollList" component={Catalog} />
    </HomeStack.Navigator>
  );
}

function SearchStackScreen() {
  return (
    <SearchStack.Navigator screenListeners={navigationWorkListeners} screenOptions={stackScreenOptions}>
      <SearchStack.Screen name="Search" component={Search} />
      <SearchStack.Screen name="ScrollList" component={Catalog} />
      <SearchStack.Screen name="Info" component={Details} />
      <SearchStack.Screen name="SearchResults" component={SearchResults} />
    </SearchStack.Navigator>
  );
}

function WatchListStackScreen() {
  return (
    <WatchListStack.Navigator screenListeners={navigationWorkListeners} screenOptions={stackScreenOptions}>
      <WatchListStack.Screen name="WatchList" component={Library} />
      <WatchListStack.Screen name="LocalContent" component={LocalContent} />
      <WatchListStack.Screen name="Info" component={Details} />
    </WatchListStack.Navigator>
  );
}

function DownloadsStackScreen() {
  return (
    <DownloadsStack.Navigator screenListeners={navigationWorkListeners} screenOptions={stackScreenOptions}>
      <DownloadsStack.Screen name="Downloads" component={Downloads} />
      <DownloadsStack.Screen name="DownloadedDetails" component={DownloadedDetails} />
      <DownloadsStack.Screen name="Info" component={Details} />
    </DownloadsStack.Navigator>
  );
}

function SettingsStackScreen() {
  return (
    <SettingsStack.Navigator screenListeners={navigationWorkListeners} screenOptions={stackScreenOptions}>
      <SettingsStack.Screen name="Settings" component={Settings} />
      <SettingsStack.Screen name="Extensions" component={Providers} />
      <SettingsStack.Screen name="Appearance" component={SettingsAppearance} />
      <SettingsStack.Screen name="PlayerSettings" component={SettingsPlayer} />
      <SettingsStack.Screen name="SubTitlesPreferences" component={SettingsSubtitles} />
      <SettingsStack.Screen name="PlayerControlSettings" component={SettingsControl} />
      <SettingsStack.Screen name="Preferences" component={SettingsPreferences} />
      <SettingsStack.Screen name="DataManagement" component={SettingsData} />
      <SettingsStack.Screen name="WatchHistory" component={SettingsWatchHistory} />
      <SettingsStack.Screen name="About" component={SettingsAbout} options={{ headerShown: false }} />
    </SettingsStack.Navigator>
  );
}

const TAB_KEY_MAP: Record<string, 'index' | 'search' | 'library' | 'downloads' | 'settings'> = {
  HomeStack: 'index',
  SearchStack: 'search',
  WatchListStack: 'library',
  DownloadsStack: 'downloads',
  SettingsStack: 'settings',
};

function TabStack() {
  const { colors } = useTheme();
  return (
    <Tab.Navigator
      screenListeners={navigationWorkListeners}
      tabBar={(props) => <BottomNav {...props} />}
      screenOptions={{
        headerShown: false,
        freezeOnBlur: true,
        // Keep every tab mounted (lazy:false) and its native view attached
        // (detachInactiveScreens defaults to false here) so switching is
        // instant — no first-mount or re-attach jank. freezeOnBlur still pauses
        // inactive JS to save CPU/battery.
        lazy: false,
        animation: 'fade',
        popToTopOnBlur: false,
        tabBarHideOnKeyboard: true,
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tab.Screen name="HomeStack" component={HomeStackScreen} />
      <Tab.Screen name="SearchStack" component={SearchStackScreen} />
      <Tab.Screen name="WatchListStack" component={WatchListStackScreen} />
      <Tab.Screen name="DownloadsStack" component={DownloadsStackScreen} />
      <Tab.Screen name="SettingsStack" component={SettingsStackScreen} />
    </Tab.Navigator>
  );
}

// Vega parity: shared OTA update check used on mount and on foreground
async function runOtaCheck(settings: { otaUpdates: boolean; autoCheckUpdates: boolean }): Promise<void> {
  if (!settings.otaUpdates) return;
  try {
    const otaResult = await checkForOtaUpdate({ manual: false });
    console.log('[App] OTA check result:', otaResult.status);
    if (otaResult.status === 'available' && otaResult.manifestId) {
      const dismissedId = getOtaDismissedId();
      if (dismissedId === otaResult.manifestId) {
        console.log('[App] OTA update already dismissed by user');
        return;
      }
      showAppDialog({
        title: 'OTA update available',
        message: otaResult.ota?.releaseNotes || 'A new version of Veda is ready to install.',
        messageFormat: 'markdown',
        actions: [
          {
            label: 'Skip',
            onPress: () => {
              setOtaDismissedId(otaResult.manifestId);
            },
          },
          { label: 'Cancel' },
          {
            label: 'Update',
            variant: 'primary',
            dismissOnPress: false,
            onPress: () => {
              void downloadAndApplyOta();
            },
          },
        ],
      });
    }
  } catch (e) {
    console.warn('[App] OTA check failed:', e);
  }
}

function RootShell() {
  const { ready, data } = useApp();
  const { isDark, colors } = useTheme();
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_700Bold });

  // Vega parity: the app stays portrait everywhere except the player, which
  // opts into auto-rotate/landscape while mounted and restores portrait on exit.
  useEffect(() => {
    Orientation.lockToPortrait();
  }, []);

  // Apply the saved "Faster playback on slow servers" flag to the native player.
  useEffect(() => {
    syncParallelStreaming(data.settings.parallelStreaming);
  }, [data.settings.parallelStreaming]);

  // Vega parity: register for videos opened from other apps and honour the
  // "Open videos from other apps" setting (toggles the manifest alias).
  useEffect(() => {
    videoIntentsEnabled = data.settings.openVideosFromOtherApps;
    if (!supportsVideoIntents) return;
    setVideoIntentsEnabled(data.settings.openVideosFromOtherApps).catch(() => {});
  }, [data.settings.openVideosFromOtherApps]);

  useEffect(() => {
    if (!ready) return;
    const unsubscribe = subscribeVideoIntent(openVideoIntent);
    void (async () => {
      const initialVideo = pendingVideo ?? (await getInitialVideoIntent());
      if (initialVideo) openVideoIntent(initialVideo);
    })();
    return unsubscribe;
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    scheduleWhenIdle(() =>
      syncByeDpiSettings().catch((e) =>
        console.warn('[ByeDPI] Failed to sync settings:', e),
      ),
    );
    updateProvidersService.startPeriodicUpdateCheck();
    // Ensure notification permission so update notifications can be shown.
    notificationService.requestPermission().catch(() => {});
    loadVerificationWindowPolicy().catch(() => {});

    // Vega parity: run full update check (APK then OTA) on mount, and on
    // foreground only re-check OTA (APK dialog would be redundant).
    const checkAllUpdates = async () => {
      try {
        const settings = (await loadAppData()).settings;
        if (!settings.autoCheckUpdates) return;

        const version = Constants.expoConfig?.version ?? '1.0.0';

        // Check APK update (Vega: checkForUpdate on Android non-PlayStore)
        if (Platform.OS === 'android' && !isPlayStoreBuild()) {
          const apkUpdateShown = await checkForAppUpdate({
            version,
            settings: {
              updateChannel: settings.updateChannel,
              autoDownloadUpdates: settings.autoDownloadUpdates,
            },
            showToast: false,
          });

          // If no APK update was shown, check OTA bundle update (Vega parity)
          if (!apkUpdateShown && settings.otaUpdates) {
            await runOtaCheck(settings);
          }
        }
      } catch (e) {
        console.warn('[App] Auto update check failed:', e);
      }
    };

    // Run on mount (Vega: useEffect with empty deps runs every app launch)
    scheduleWhenIdle(checkAllUpdates, 1500);

    // Re-check OTA updates when app comes to foreground (Vega: AppState listener)
    // Vega only re-checks mandatory updates on foreground; for Veda we re-check OTA
    // since it's lightweight and respects dismissed IDs
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void (async () => {
          try {
            const data = await loadAppData();
            if (data.settings.otaUpdates) {
              await runOtaCheck(data.settings);
            }
          } catch (e) {
            console.warn('[App] Foreground OTA check failed:', e);
          }
        })();
      }
    });

    return () => {
      appStateSub.remove();
    };
  }, [ready]);

  // Hide bootsplash once the app is ready, with a hard safety fallback.
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      hideBootSplash({fade: true}).catch(() => {});
    }, SPLASH_FALLBACK_HIDE_MS);
    void hideBootSplash({fade: true}).catch(() => {});
    return () => clearTimeout(timer);
  }, [ready]);

  if (!fontsLoaded || !ready) {
    return <View style={[styles.loading, { backgroundColor: colors.background }]} />;
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ProviderSandboxHost />
      <WafWebViewDialog />
      <VerificationConsentDialog />
      <AppDialogHost />
      <NavigationContainer ref={navigationRef}>
        <Stack.Navigator screenListeners={navigationWorkListeners} screenOptions={stackScreenOptions}>
          <Stack.Screen name="TabStack" component={TabStack} />
          <Stack.Screen name="Player" component={Player} options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
          <Stack.Screen name="Webview" component={WebviewScreen} options={{ animation: 'slide_from_right' }} />
        </Stack.Navigator>
      </NavigationContainer>
    </>
  );
}

const App = () => {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <AppProvider>
          <ProviderLibraryProvider>
            <RootShell />
          </ProviderLibraryProvider>
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

export default App;
