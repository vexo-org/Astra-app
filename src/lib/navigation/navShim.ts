// Vega-parity navigation shim.
//
// Astra used expo-router (file-based). The app now mounts a native React
// Navigation container (App.tsx) for instant, native `navigation.navigate`
// (no URL resolution on the JS thread). expo-router's `useRouter` /
// `useLocalSearchParams` require expo-router's root context, which is gone.
//
// These shims reproduce the small surface the screens actually use
// (`router.push`, `router.navigate`, `router.back`, `router.replace`,
// `useLocalSearchParams`) on top of React Navigation, so call sites keep
// working with native speed. URL strings are mapped to screen names.
import { useMemo } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from './navigationRef';

type NavigateArgs = string | { pathname?: string; params?: Record<string, any> };

const TAB_FOR_PATH: Record<string, string> = {
  '/': 'HomeStack',
  '/index': 'HomeStack',
  '/search': 'SearchStack',
  '/library': 'WatchListStack',
  '/downloads': 'DownloadsStack',
  '/settings': 'SettingsStack',
  '/providers': 'SettingsStack',
  '/local-content': 'WatchListStack',
};

function resolveTarget(args: NavigateArgs): {
  screen: string;
  params?: Record<string, any>;
} {
  if (typeof args === 'string') {
    const path = args.split('?')[0];
    // Settings sub-routes.
    if (path.startsWith('/settings/')) {
      const sub = path.split('/')[2];
      const map: Record<string, string> = {
        appearance: 'Appearance',
        about: 'About',
        preferences: 'Preferences',
        player: 'PlayerSettings',
        subtitles: 'SubTitlesPreferences',
        data: 'DataManagement',
      };
      return {
        screen: 'TabStack',
        params: {
          screen: 'SettingsStack',
          params: { screen: map[sub] ?? 'Settings' },
        },
      };
    }
    if (path === '/providers') {
      return {
        screen: 'TabStack',
        params: { screen: 'SettingsStack', params: { screen: 'Extensions' } },
      };
    }
    if (path === '/local-content') {
      return {
        screen: 'TabStack',
        params: { screen: 'WatchListStack', params: { screen: 'LocalContent' } },
      };
    }
    if (path === '/details') {
      return { screen: 'TabStack', params: { screen: 'HomeStack', params: { screen: 'Info' } } };
    }
    if (path === '/downloaded-details') {
      return { screen: 'TabStack', params: { screen: 'DownloadsStack', params: { screen: 'DownloadedDetails' } } };
    }
    if (path === '/player') {
      return { screen: 'Player' };
    }
    if (path === '/catalog') {
      return { screen: 'TabStack', params: { screen: 'HomeStack', params: { screen: 'ScrollList' } } };
    }
    if (path === '/search-results') {
      return { screen: 'TabStack', params: { screen: 'SearchStack', params: { screen: 'SearchResults' } } };
    }
    const tab = TAB_FOR_PATH[path];
    if (tab) return { screen: 'TabStack', params: { screen: tab } };
    return { screen: 'TabStack', params: { screen: 'HomeStack' } };
  }
  const path = (args.pathname ?? '/').split('?')[0];
  const params = args.params ?? {};
  if (path === '/player') return { screen: 'Player', params };
  if (path === '/details') {
    return { screen: 'TabStack', params: { screen: 'HomeStack', params: { screen: 'Info', params } } };
  }
  if (path === '/downloaded-details') {
    return { screen: 'TabStack', params: { screen: 'DownloadsStack', params: { screen: 'DownloadedDetails', params } } };
  }
  if (path === '/catalog') {
    return { screen: 'TabStack', params: { screen: 'HomeStack', params: { screen: 'ScrollList', params } } };
  }
  if (path === '/search-results') {
    return { screen: 'TabStack', params: { screen: 'SearchStack', params: { screen: 'SearchResults', params } } };
  }
  if (path.startsWith('/settings/')) {
    const sub = path.split('/')[2];
    const map: Record<string, string> = {
      appearance: 'Appearance',
      about: 'About',
      preferences: 'Preferences',
      player: 'PlayerSettings',
      subtitles: 'SubTitlesPreferences',
      data: 'DataManagement',
    };
    return {
      screen: 'TabStack',
      params: { screen: 'SettingsStack', params: { screen: map[sub] ?? 'Settings', params } },
    };
  }
  const tab = TAB_FOR_PATH[path];
  if (tab) return { screen: 'TabStack', params: { screen: tab, params } };
  return { screen: 'TabStack', params: { screen: 'HomeStack', params } };
}

export function useRouter() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return useMemo(
    () => ({
      push: (args: NavigateArgs) => {
        const t = resolveTarget(args);
        (navigation as any).navigate(t.screen, t.params);
      },
      navigate: (args: NavigateArgs) => {
        const t = resolveTarget(args);
        (navigation as any).navigate(t.screen, t.params);
      },
      replace: (args: NavigateArgs) => {
        const t = resolveTarget(args);
        (navigation as any).replace(t.screen, t.params);
      },
      back: () => navigation.goBack(),
      canGoBack: () => navigation.canGoBack(),
      setParams: (params: Record<string, any>) =>
        (navigation as any).setParams(params),
    }),
    [navigation],
  );
}

export function useLocalSearchParams<T = Record<string, any>>(): T {
  const route = useRoute();
  return (route.params ?? {}) as T;
}