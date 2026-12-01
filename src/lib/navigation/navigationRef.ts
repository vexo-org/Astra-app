import { createNavigationContainerRef } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

// Vega parity: a single root navigation ref so any module can navigate without
// a hook (e.g. services, deep links). The container is mounted in App.tsx.
export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export type RootStackParamList = {
  TabStack: { screen?: string; params?: any } | undefined;
  Player: { [key: string]: any };
  Webview: { link: string };
};

export type TabStackParamList = {
  HomeStack: { screen?: string; params?: any } | undefined;
  SearchStack: { screen?: string; params?: any } | undefined;
  WatchListStack: { screen?: string; params?: any } | undefined;
  DownloadsStack: { screen?: string; params?: any } | undefined;
  SettingsStack: { screen?: string; params?: any } | undefined;
};

export type HomeStackParamList = {
  Home: undefined;
  Info: { link?: string; id?: string; provider?: string; poster?: string; title?: string };
  ScrollList: { filter?: string; title?: string; provider?: string; providerValue?: string; isSearch?: boolean; searchQuery?: string; initialLinks?: string };
  Webview: { link: string };
};

export type SearchStackParamList = {
  Search: undefined;
  ScrollList: { filter?: string; title?: string; provider?: string; providerValue?: string; isSearch?: boolean; searchQuery?: string; initialLinks?: string };
  Info: { link?: string; id?: string; provider?: string; poster?: string; title?: string };
  SearchResults: { filter: string; availableProviders?: string[] };
};

export type WatchListStackParamList = {
  WatchList: undefined;
  LocalContent: { editId?: string; collectionId?: string } | undefined;
  Info: { link?: string; id?: string; provider?: string; poster?: string; title?: string };
};

export type DownloadsStackParamList = {
  Downloads: undefined;
  DownloadedDetails: { groupId: string; localTitleId?: never } | { localTitleId: string; groupId?: never };
  Info: { link?: string; id?: string; provider?: string; poster?: string; title?: string };
};

export type SettingsStackParamList = {
  Settings: undefined;
  Appearance: undefined;
  About: undefined;
  Preferences: undefined;
  PlayerSettings: undefined;
  PlayerControlSettings: undefined;
  DataManagement: undefined;
  Extensions: { addSource?: string; requestId?: number } | undefined;
  SubTitlesPreferences: undefined;
};

export type AppScreenProps<T extends keyof RootStackParamList> =
  NativeStackScreenProps<RootStackParamList, T>;

// Minimal expo-router-compatible singleton on top of the native navigation ref.
// Lets non-hook modules (services, legacy `router` imports) navigate without a
// hook. `push`/`replace` fall back to `navigate` (native-stack has no push).
export const router = {
  navigate: (screen: never, params?: any) =>
    (navigationRef as any).navigate(screen, params),
  push: (screen: never, params?: any) =>
    (navigationRef as any).navigate(screen, params),
  replace: (screen: never, params?: any) =>
    (navigationRef as any).navigate(screen, params),
  back: () => navigationRef.goBack(),
  canGoBack: () => navigationRef.canGoBack(),
  setParams: (params: any) =>
    (navigationRef as any).setParams(params),
};