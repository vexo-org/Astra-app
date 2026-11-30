import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_700Bold } from '@expo-google-fonts/inter';
import { AppProvider, useApp, useTheme } from './context/AppContext';
import { ProviderLibraryProvider } from './context/ProviderLibraryContext';
import { ProviderSandboxHost } from './components/ProviderSandboxHost';
import { WafWebViewDialog } from './components/WafWebViewDialog';
import { BottomNav } from './components/BottomNav';
import { isTV } from './lib/tv/constants';
import { syncByeDpiSettings } from './lib/services/byeDpiService';
import { updateProvidersService } from './lib/services/UpdateProviders';
import { notificationService } from './lib/services/Notification';
import { navigationWorkListeners, scheduleWhenIdle } from './lib/performance/idleWork';
import { navigationRef } from './lib/navigation/navigationRef';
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
import Settings from './app/(tabs)/settings';
import Details from './app/details';
import SearchResults from './app/search-results';
import Catalog from './app/catalog';
import LocalContent from './app/local-content';
import Providers from './app/providers';
import Player from './app/player';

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
  // Vega parity: transparent stack content lets the black root show through
  // instead of the default white, so fast taps never flash white.
  contentStyle: { backgroundColor: 'transparent' },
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
      <DownloadsStack.Screen name="Info" component={Details} />
    </DownloadsStack.Navigator>
  );
}

function SettingsStackScreen() {
  return (
    <SettingsStack.Navigator screenListeners={navigationWorkListeners} screenOptions={stackScreenOptions}>
      <SettingsStack.Screen name="Settings" component={Settings} />
      <SettingsStack.Screen name="Extensions" component={Providers} />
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
      detachInactiveScreens
      tabBar={(props) => {
        const activeRoute = props.state.routes[props.state.index]?.name ?? 'HomeStack';
        return <BottomNav active={TAB_KEY_MAP[activeRoute] ?? 'index'} />;
      }}
      screenOptions={{
        headerShown: false,
        freezeOnBlur: true,
        // Vega parity: 'fade' (not the default 'shift') so rapid tab taps never
        // slide a blank white scene in. sceneStyle paints the theme background
        // behind every scene, killing the white flash on fast switching.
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

function RootShell() {
  const { ready } = useApp();
  const { isDark, colors } = useTheme();
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_700Bold });

  useEffect(() => {
    if (!ready) return;
    scheduleWhenIdle(() =>
      syncByeDpiSettings().catch((e) =>
        console.warn('[ByeDPI] Failed to sync settings:', e),
      ),
    );
    // Vega parity: start the provider auto-update check (immediate + every 6h).
    updateProvidersService.startPeriodicUpdateCheck();
    // Ensure notification permission so update notifications can be shown.
    notificationService.requestPermission().catch(() => {});
  }, [ready]);

  if (!fontsLoaded || !ready) {
    return <View style={[styles.loading, { backgroundColor: colors.background }]} />;
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ProviderSandboxHost />
      <WafWebViewDialog />
      <NavigationContainer ref={navigationRef}>
        <Stack.Navigator screenListeners={navigationWorkListeners} screenOptions={stackScreenOptions}>
          <Stack.Screen name="TabStack" component={TabStack} />
          <Stack.Screen name="Player" component={Player} options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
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