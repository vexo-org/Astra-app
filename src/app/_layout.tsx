import { Stack, usePathname, useSegments } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_700Bold } from '@expo-google-fonts/inter';
import { AppProvider, useApp, useTheme } from '../context/AppContext';
import { ProviderLibraryProvider } from '../context/ProviderLibraryContext';
import { ProviderSandboxHost } from '../components/ProviderSandboxHost';
import { WafWebViewDialog } from '../components/WafWebViewDialog';
import { BottomNav } from '../components/BottomNav';
import { isTV } from '../lib/tv/constants';

function PersistentBottomNav() {
  const segments = useSegments();
  const pathname = usePathname();
  // Full-screen player has no bottom nav.
  if (pathname === '/player') return null;
  let active: 'index' | 'search' | 'library' | 'downloads' | 'settings' = 'index';
  if (segments[0] === '(tabs)') {
    active = (segments[1] as typeof active) || 'index';
  } else if (pathname.startsWith('/search-results')) {
    active = 'search';
  } else if (pathname.startsWith('/providers')) {
    active = 'settings';
  }
  // A single, always-mounted instance: only the screen content changes, the
  // nav stays fixed (Vega behavior).
  return <BottomNav active={active} />;
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <AppProvider>
        <ProviderLibraryProvider>
          <RootShell />
        </ProviderLibraryProvider>
      </AppProvider>
    </GestureHandlerRootView>
  );
}

function RootShell() {
  const { ready } = useApp();
  const { isDark, colors } = useTheme();
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_700Bold });

  if (!fontsLoaded || !ready) {
    // Vega parity: no JS loading spinner on startup. Hold on the app
    // background until fonts + store are ready, then render directly.
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]} />
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ProviderSandboxHost />
      <WafWebViewDialog />
      {isTV ? (
        // TV: left navigation rail + content to its right (Vega parity).
        <View style={styles.row}>
          <PersistentBottomNav />
          <View style={styles.content}>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
                animation: 'slide_from_right',
              }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="details" options={{ headerShown: false }} />
              <Stack.Screen name="search-results" options={{ headerShown: false }} />
              <Stack.Screen name="catalog" options={{ headerShown: false }} />
              <Stack.Screen name="local-content" options={{ headerShown: false }} />
              <Stack.Screen name="providers" options={{ headerShown: false }} />
              <Stack.Screen name="player" options={{ headerShown: false, animation: 'slide_from_bottom', gestureEnabled: false }} />
            </Stack>
          </View>
        </View>
      ) : (
        <>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
              animation: 'slide_from_right',
            }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="details" options={{ headerShown: false }} />
            <Stack.Screen name="search-results" options={{ headerShown: false }} />
            <Stack.Screen name="catalog" options={{ headerShown: false }} />
            <Stack.Screen name="local-content" options={{ headerShown: false }} />
            <Stack.Screen name="providers" options={{ headerShown: false }} />
            <Stack.Screen name="player" options={{ headerShown: false, animation: 'slide_from_bottom', gestureEnabled: false }} />
          </Stack>
          <PersistentBottomNav />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  row: { flex: 1, flexDirection: 'row' },
  content: { flex: 1 },
});