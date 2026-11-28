import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import {
  extensionStorage,
  type ProviderExtension,
} from '../lib/storage/extensionStorage';
import { providersStorage } from '../lib/storage/ProvidersStorage';
import { extensionManager } from '../lib/services/ExtensionManager';
import {
  updateProvidersService,
  type UpdateInfo,
} from '../lib/services/UpdateProviders';
import { providerOrderKey } from '../lib/providerOrder';

interface ProviderLibraryContextValue {
  installedProviders: ProviderExtension[];
  availableProviders: ProviderExtension[];
  activeProvider: ProviderExtension | null;
  activeProviderRevision: number;
  updateInfos: UpdateInfo[];
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  drawerVisible: boolean;
  setDrawerVisible: (visible: boolean) => void;
  setActiveProvider: (provider: ProviderExtension | null) => void;
  setInstalledProviders: (providers: ProviderExtension[]) => void;
  setProviderOrder: (ordered: ProviderExtension[]) => void;
  refreshProviders: (force?: boolean) => Promise<void>;
  syncFromStorage: () => void;
  resetProviderLibrary: () => void;
}

const ProviderLibraryContext =
  createContext<ProviderLibraryContextValue | null>(null);

export function ProviderLibraryProvider({ children }: { children: ReactNode }) {
  const [installedProviders, setInstalledProvidersState] =
    useState<ProviderExtension[]>(() => providersStorage.getSortedInstalledProviders());
  const [availableProviders, setAvailableProviders] =
    useState<ProviderExtension[]>(() => {
      const author = extensionStorage.getProviderSource()?.author;
      return author ? extensionStorage.getAvailableProviders(author) : [];
    });
  const [activeProvider, setActiveProviderState] =
    useState<ProviderExtension | null>(() => providersStorage.getActiveProvider());
  const [activeProviderRevision, setActiveProviderRevision] = useState(0);
  const [updateInfos, setUpdateInfos] = useState<UpdateInfo[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const initializedRef = useRef(false);

  const syncFromStorage = useCallback(() => {
    const sorted = providersStorage.getSortedInstalledProviders();
    const active = providersStorage.getActiveProvider();
    const sourceAuthor = extensionStorage.getProviderSource()?.author;
    const available = sourceAuthor
      ? extensionStorage.getAvailableProviders(sourceAuthor)
      : [];
    setInstalledProvidersState(sorted);
    setActiveProviderState(active);
    setAvailableProviders(available);
  }, []);

  const setActiveProvider = useCallback((provider: ProviderExtension | null) => {
    providersStorage.setActiveProvider(provider);
    setActiveProviderState(provider);
    setActiveProviderRevision(rev => rev + 1);
    setDrawerVisible(false);
  }, []);

  const setInstalledProviders = useCallback((providers: ProviderExtension[]) => {
    extensionStorage.setInstalledProviders(providers);
    syncFromStorage();
  }, [syncFromStorage]);

  const setProviderOrder = useCallback((ordered: ProviderExtension[]) => {
    providersStorage.setProviderOrder(ordered.map(providerOrderKey));
    syncFromStorage();
  }, [syncFromStorage]);

  const refreshProviders = useCallback(
    async (force = false) => {
      setIsRefreshing(true);
      setError(null);
      try {
        const source = extensionStorage.getProviderSource();
        if (!source) {
          setAvailableProviders([]);
          return;
        }
        const needsFetch =
          force || extensionStorage.isManifestCacheExpired(source.author);
        if (needsFetch) {
          try {
            await extensionManager.fetchManifest(source, force);
          } catch (err) {
            console.warn('Failed to fetch provider manifest:', err);
            setError(err instanceof Error ? err.message : String(err));
          }
        }

        syncFromStorage();

        if (providersStorage.isProviderAutoUpdateEnabled()) {
          try {
            const updates = await updateProvidersService.checkForUpdates(force);
            setUpdateInfos(updates);
            const withUpdates = updates.filter(info => info.hasUpdate);
            if (withUpdates.length > 0) {
              await updateProvidersService.updateProviders(
                withUpdates.map(info => info.provider),
                { automatic: true },
              );
              syncFromStorage();
            }
          } catch (err) {
            console.warn('Background provider update check failed:', err);
          }
        }
      } finally {
        setIsRefreshing(false);
      }
    },
    [syncFromStorage],
  );

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    setIsLoading(true);
    void (async () => {
      try {
        await extensionManager.initialize();
        await refreshProviders(false);
      } catch (err) {
        console.warn('ProviderLibraryProvider initialization failed:', err);
      } finally {
        setIsLoading(false);
      }
    })();
  }, [refreshProviders]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        syncFromStorage();
      }
    });
    return () => sub.remove();
  }, [syncFromStorage]);

  const resetProviderLibrary = useCallback(() => {
    extensionStorage.clearAll();
    providersStorage.setActiveProvider(null);
    providersStorage.setProviderOrder([]);
    syncFromStorage();
    setUpdateInfos([]);
    setError(null);
    setActiveProviderRevision(rev => rev + 1);
  }, [syncFromStorage]);

  const value = useMemo<ProviderLibraryContextValue>(
    () => ({
      installedProviders,
      availableProviders,
      activeProvider,
      activeProviderRevision,
      updateInfos,
      isLoading,
      isRefreshing,
      error,
      drawerVisible,
      setDrawerVisible,
      setActiveProvider,
      setInstalledProviders,
      setProviderOrder,
      refreshProviders,
      syncFromStorage,
      resetProviderLibrary,
    }),
    [
      installedProviders,
      availableProviders,
      activeProvider,
      activeProviderRevision,
      updateInfos,
      isLoading,
      isRefreshing,
      error,
      drawerVisible,
      setActiveProvider,
      setInstalledProviders,
      setProviderOrder,
      refreshProviders,
      syncFromStorage,
      resetProviderLibrary,
    ],
  );

  return (
    <ProviderLibraryContext.Provider value={value}>
      {children}
    </ProviderLibraryContext.Provider>
  );
}

export function useProviderLibrary() {
  const context = useContext(ProviderLibraryContext);
  if (!context) {
    throw new Error('useProviderLibrary must be used within ProviderLibraryProvider');
  }
  return context;
}