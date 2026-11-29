import { createNavigationContainerRef } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

// Vega parity: a single root navigation ref so any module can navigate without
// a hook (e.g. services, deep links). The container is mounted in _layout.
export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export type RootStackParamList = {
  TabStack: { screen?: string; params?: any } | undefined;
  Player: { linkIndex?: number; [key: string]: any };
};

export type TabStackParamList = {
  HomeStack: undefined;
  SearchStack: undefined;
  WatchListStack: undefined;
  DownloadsStack: undefined;
  SettingsStack: undefined;
};

export type HomeStackParamList = {
  Home: undefined;
  Info: { link: string; provider?: string; poster?: string };
  ScrollList: { filter: string; title?: string; providerValue?: string; isSearch?: boolean };
  Webview: { link: string };
};

export type SearchStackParamList = {
  Search: undefined;
  ScrollList: { filter: string; title?: string; providerValue?: string; isSearch?: boolean };
  Info: { link: string; provider?: string; poster?: string };
  SearchResults: { filter: string; availableProviders?: string[] };
};

export type WatchListStackParamList = {
  WatchList: undefined;
  LocalContent: { editId?: string; collectionId?: string } | undefined;
  Info: { link: string; provider?: string; poster?: string };
};

export type DownloadsStackParamList = {
  Downloads: undefined;
  DownloadedDetails: { groupId: string; localTitleId?: never } | { localTitleId: string; groupId?: never };
  Info: { link: string; provider?: string; poster?: string };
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