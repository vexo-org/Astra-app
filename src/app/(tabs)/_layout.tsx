import { Tabs } from 'expo-router';
import { useTheme } from '../../context/AppContext';
import { navigationWorkListeners } from '../../lib/performance/idleWork';

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenListeners={navigationWorkListeners}
      tabBar={() => null}
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        lazy: false,
        freezeOnBlur: false,
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="search" options={{ title: 'Search' }} />
      <Tabs.Screen name="library" options={{ title: 'Library' }} />
      <Tabs.Screen name="downloads" options={{ title: 'Downloads' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}