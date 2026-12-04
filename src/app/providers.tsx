import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { SettingsStackParamList } from '../lib/navigation/navigationRef';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  findNodeHandle,
  UIManager,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  extensionStorage,
  ProviderExtension,
  ProviderSource,
} from '../lib/storage/extensionStorage';
import { extensionManager } from '../lib/services/ExtensionManager';
import {
  updateProvidersService,
  UpdateInfo,
} from '../lib/services/UpdateProviders';
import {
  ProviderDiagnosticError,
  ProviderDiagnosticProgress,
  testProvider,
} from '../lib/services/providerDiagnostics';
import { providerManager } from '../lib/services/ProviderManager';
import { providersStorage } from '../lib/storage/ProvidersStorage';
import ProviderSourceManager from '../components/provider/ProviderSourceManager';
import ProviderCard, {
  ProviderTestStatus,
} from '../components/provider/ProviderCard';
import ProviderTestProgressDialog, {
  ProviderTestStepState,
} from '../components/provider/ProviderTestProgressDialog';
import { ProviderSettingsModal } from '../components/provider/ProviderSettingsModal';
import { useTheme } from '../context/AppContext';
import LoadingIndicator from '../components/ui/LoadingIndicator';
import { useProviderLibrary } from '../context/ProviderLibraryContext';
import { TVFocusable, TVFocusGuide } from '../components/tv';
import { isTV } from '../lib/tv/constants';

interface DialogState {
  title: string;
  message: string;
  variant: 'info' | 'error' | 'warning';
}

interface ProviderTestState {
  providerName: string;
  steps: ProviderTestStepState;
  resultMessage?: string;
}

const createProviderTestSteps = (): ProviderTestStepState => ({
  catalog: 'pending',
  posts: 'pending',
  metadata: 'pending',
  playback: 'pending',
  streams: 'pending',
});

const isSameProvider = (
  left: ProviderExtension | undefined,
  right: ProviderExtension,
) =>
  left?.value === right.value && left?.source?.author === right?.source?.author;

const providerListKey = (item: ProviderExtension) =>
  `${item.source?.author || ''}:${item.value}`;

export default function ProvidersScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<SettingsStackParamList>>();
  const insets = useSafeAreaInsets();
  const { accent, colors } = useTheme();
  const primary = accent.color;
  const { setActiveProvider: setContextActiveProvider, syncFromStorage } = useProviderLibrary();

  const backButtonRef = useRef<View>(null);
  useFocusEffect(
    useCallback(() => {
      if (!isTV) return;
      const timers = [500, 900].map((delay) =>
        setTimeout(() => {
          const handle = findNodeHandle(backButtonRef.current);
          if (handle) {
            (UIManager.dispatchViewManagerCommand as any)(handle, 'requestTVFocus', []);
          }
        }, delay),
      );
      return () => timers.forEach(clearTimeout);
    }, []),
  );

  const [installedProviders, setInstalledProviders] = useState<ProviderExtension[]>(
    () => providersStorage.getSortedInstalledProviders(),
  );
  const [availableProviders, setAvailableProviders] = useState<ProviderExtension[]>([]);
  const [activeProvider, setActiveProviderState] = useState<ProviderExtension | null>(
    () => providersStorage.getActiveProvider(),
  );
  const [installingProvider, setInstallingProvider] = useState<string | null>(null);
  const [updatingProvider, setUpdatingProvider] = useState<string | null>(null);
  const [updateInfos, setUpdateInfos] = useState<UpdateInfo[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [isAtTop, setIsAtTop] = useState(true);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [providerTest, setProviderTest] = useState<ProviderTestState | null>(null);
  const [settingsProvider, setSettingsProvider] = useState<ProviderExtension | null>(null);
  const [providerToUninstall, setProviderToUninstall] = useState<ProviderExtension | null>(null);
  const [providerTestStatuses, setProviderTestStatuses] = useState<Record<string, ProviderTestStatus>>({});
  const [activeSourceAuthor, setActiveSourceAuthor] = useState<string>(
    extensionStorage.getProviderSource()?.author || '',
  );

  const testAbortControllerRef = useRef<AbortController | null>(null);
  const activeTestProviderKeyRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      testAbortControllerRef.current?.abort();
    };
  }, []);

  const setActiveProvider = useCallback((provider: ProviderExtension | null) => {
    providersStorage.setActiveProvider(provider);
    setActiveProviderState(provider);
    setContextActiveProvider(provider);
  }, [setContextActiveProvider]);

  const showDialog = useCallback(
    (title: string, message: string, variant: 'info' | 'error' | 'warning' = 'info') =>
      setDialog({ title, message, variant }),
    [],
  );

  const loadProviders = useCallback((author?: string) => {
    const selectedAuthor =
      author || extensionStorage.getProviderSource()?.author || '';
    const installed = providersStorage.getSortedInstalledProviders();
    const available = selectedAuthor
      ? extensionStorage.getAvailableProviders(selectedAuthor)
      : [];
    setInstalledProviders(installed);
    setAvailableProviders(available.filter((item) => item && !item.disabled));
    setActiveSourceAuthor(selectedAuthor);
  }, []);

  const checkForUpdates = useCallback(async (force = true) => {
    const source = extensionStorage.getProviderSource();
    if (!source) {
      setUpdateInfos([]);
      return;
    }
    try {
      const updates = await updateProvidersService.checkForUpdates(force);
      setUpdateInfos(updates);
    } catch (err) {
      console.warn('Error checking for updates:', err);
    }
  }, []);

  const refreshProviders = useCallback(
    async (sourceAuthor: string) => {
      setRefreshing(true);
      try {
        if (!sourceAuthor) {
          setAvailableProviders([]);
          return;
        }
        const source = extensionStorage
          .getProviderSources()
          .find((item) => item.author === sourceAuthor);
        if (!source) {
          setAvailableProviders([]);
          return;
        }
        const providers = await extensionManager.fetchManifest(source, true);
        setAvailableProviders(providers);
        loadProviders(sourceAuthor);
        await checkForUpdates();
      } catch (err) {
        showDialog(
          'Refresh error',
          err instanceof Error
            ? err.message
            : 'Failed to refresh providers list. Please check your internet connection.',
          'error',
        );
      } finally {
        setRefreshing(false);
      }
    },
    [checkForUpdates, loadProviders, showDialog],
  );

  useEffect(() => {
    const initialSource = extensionStorage.getProviderSource();
    const initialAuthor = initialSource?.author || '';

    const initializeExtensions = async () => {
      setActiveSourceAuthor(initialAuthor);
      loadProviders(initialAuthor);

      try {
        await extensionManager.initialize();
        const currentSource = extensionStorage.getProviderSource();
        const author = currentSource?.author || '';
        if (author !== initialAuthor) {
          setActiveSourceAuthor(author);
          loadProviders(author);
        }
        await checkForUpdates(false);

        const cachedAvailable = author
          ? extensionStorage.getAvailableProviders(author)
          : [];
        if (author && cachedAvailable.length === 0) {
          await refreshProviders(author);
        }
      } catch (err) {
        console.warn('Background extensions initialization error:', err);
      }
    };

    void initializeExtensions();
  }, [checkForUpdates, loadProviders, refreshProviders, showDialog]);

  const handleUpdateProvider = useCallback(async (provider: ProviderExtension) => {
    if (!provider?.value) {
      showDialog('Error', 'Invalid provider data', 'error');
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    const providerKey = `${provider.source?.author || ''}:${provider.value}`;
    setUpdatingProvider(providerKey);
    try {
      const success = await updateProvidersService.updateProvider(provider, {
        throwOnError: true,
      });
      if (success) {
        loadProviders();
        await checkForUpdates();
        if (isSameProvider(activeProvider ?? undefined, provider)) {
          setActiveProvider(provider);
        }
      } else {
        showDialog('Error', 'Failed to update provider. Please try again.', 'error');
      }
    } catch (err) {
      showDialog(
        'Update error',
        err instanceof Error ? err.message : 'Failed to update provider.',
        'error',
      );
    } finally {
      setUpdatingProvider(null);
    }
  }, [activeProvider, checkForUpdates, loadProviders, setActiveProvider, showDialog]);

  const handleInstallProvider = useCallback(async (provider: ProviderExtension) => {
    if (!provider?.value) {
      showDialog('Error', 'Invalid provider data', 'error');
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    const providerKey = `${provider.source?.author || ''}:${provider.value}`;
    setInstallingProvider(providerKey);
    const hadActiveProvider = !!activeProvider?.value;
    try {
      await extensionManager.installProvider(provider);
      loadProviders();
      const refreshed = extensionStorage.getInstalledProviders() || [];
      setInstalledProviders(refreshed);

      const currentInstalled = refreshed.some((item) =>
        isSameProvider(item, activeProvider ?? item),
      );
      if (!activeProvider?.value || !currentInstalled) {
        setActiveProvider(provider);
      }
      // Force the shared provider library to re-read storage so the Home
      // onboarding gate (which depends on the active provider) updates
      // immediately instead of waiting for an AppState change.
      syncFromStorage();
      // First provider ever installed: take the user straight to Home so the
      // "No provider installed" onboarding screen does not linger.
      if (!hadActiveProvider) {
        (navigation as any).navigate('TabStack', { screen: 'HomeStack' });
      }
    } catch (err) {
      showDialog(
        'Installation error',
        err instanceof Error ? err.message : 'Failed to install provider.',
        'error',
      );
    } finally {
      setInstallingProvider(null);
    }
  }, [activeProvider, loadProviders, setActiveProvider, showDialog, syncFromStorage, navigation]);

  const handleUninstallProvider = useCallback((provider: ProviderExtension) => {
    if (!provider?.value) {
      showDialog('Error', 'Invalid provider data', 'error');
      return;
    }
    setProviderToUninstall(provider);
    showDialog(
      'Uninstall Provider',
      `Are you sure you want to uninstall ${provider.display_name || 'this provider'}?`,
      'warning',
    );
  }, [showDialog]);

  const confirmUninstallProvider = (provider: ProviderExtension) => {
    extensionStorage.uninstallProvider(provider.value, provider.source?.author);
    providerManager.clearProviderState(provider.value);
    providersStorage.clearActiveProviderIfMatches(provider.value, provider.source?.author);
    loadProviders();
    setInstalledProviders(providersStorage.getSortedInstalledProviders());
    setActiveProvider(providersStorage.getActiveProvider());
    syncFromStorage();
    setDialog(null);
  };

  const handleSetActiveProvider = useCallback((provider: ProviderExtension) => {
    if (!provider?.value) {
      showDialog('Error', 'Invalid provider data', 'error');
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setActiveProvider(provider);
  }, [setActiveProvider, showDialog]);

  const handleCloseProviderTest = useCallback(() => {
    if (testAbortControllerRef.current) {
      testAbortControllerRef.current.abort();
      testAbortControllerRef.current = null;
    }
    if (activeTestProviderKeyRef.current) {
      const key = activeTestProviderKeyRef.current;
      setProviderTestStatuses((current) => {
        if (current[key] === 'testing') {
          const next = { ...current };
          delete next[key];
          return next;
        }
        return current;
      });
      activeTestProviderKeyRef.current = null;
    }
    setProviderTest(null);
  }, []);

  const handleTestProvider = useCallback(async (provider: ProviderExtension) => {
    testAbortControllerRef.current?.abort();
    const controller = new AbortController();
    testAbortControllerRef.current = controller;

    const providerKey = `${provider.source?.author || ''}:${provider.value}`;
    activeTestProviderKeyRef.current = providerKey;
    setProviderTestStatuses((current) => ({
      ...current,
      [providerKey]: 'testing',
    }));
    setProviderTest({
      providerName: provider.display_name,
      steps: createProviderTestSteps(),
    });

    const handleProgress = (progress: ProviderDiagnosticProgress) => {
      if (controller.signal.aborted) return;
      setProviderTest((current) =>
        current
          ? {
              ...current,
              steps: {
                ...current.steps,
                [progress.stage]: progress.status,
              },
              resultMessage:
                progress.status === 'failed'
                  ? progress.detail
                  : current.resultMessage,
            }
          : current,
      );
    };

    try {
      const result = await testProvider(
        provider.value,
        handleProgress,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      const playableTitle =
        result.episode?.title || result.directLink?.title || 'Direct stream';
      setProviderTest((current) =>
        current
          ? {
              ...current,
              resultMessage: [
                `Provider: ${provider.display_name}`,
                `Catalog: ${result.catalog.title}`,
                `List: ${result.post.title}`,
                `Metadata: ${result.metadata.title}`,
                `Playback: ${playableTitle}`,
                `Streams: ${result.streams.length}`,
              ].join('\n'),
            }
          : current,
      );
      setProviderTestStatuses((current) => ({
        ...current,
        [providerKey]: 'working',
      }));
    } catch (err) {
      if (controller.signal.aborted) return;
      const stage =
        err instanceof ProviderDiagnosticError ? err.stage : 'unknown';
      const message = err instanceof Error ? err.message : String(err);
      setProviderTest((current) =>
        current
          ? {
              ...current,
              resultMessage: `Stage: ${stage}\n${message}`,
            }
          : current,
      );
      setProviderTestStatuses((current) => ({
        ...current,
        [providerKey]: 'failed',
      }));
    } finally {
      if (testAbortControllerRef.current === controller) {
        testAbortControllerRef.current = null;
        activeTestProviderKeyRef.current = null;
      }
    }
  }, []);

  const handleRefresh = async () => {
    await refreshProviders(activeSourceAuthor);
  };

  const handleScroll = useCallback((event: any) => {
    const offsetY = event.nativeEvent?.contentOffset?.y ?? 0;
    setIsAtTop(offsetY <= 0);
  }, []);

  const currentData = useMemo(() => {
    const allProviders = [
      ...(availableProviders || []),
      ...(installedProviders || []),
    ].filter((item) => item && item.value);

    const providersMap = new Map<string, ProviderExtension>();
    for (const item of allProviders) {
      const key = `${item.source?.author || ''}:${item.value}`;
      const existing = providersMap.get(key);
      providersMap.set(key, {
        ...(existing || {}),
        ...item,
        hasSettings: Boolean(item.hasSettings || existing?.hasSettings),
      });
    }

    return Array.from(providersMap.values());
  }, [availableProviders, installedProviders]);

  const installedKeys = useMemo(
    () => new Set(installedProviders.map(providerListKey)),
    [installedProviders],
  );
  const updatesByKey = useMemo(
    () => new Map(updateInfos.map((info) => [providerListKey(info.provider), info])),
    [updateInfos],
  );

  const renderProviderCard = useCallback(
    ({ item }: { item: ProviderExtension }) => {
      if (!item || !item.value) return null;
      const itemKey = `${item.source?.author || ''}:${item.value}`;
      const isActive = isSameProvider(activeProvider ?? undefined, item);
      const isInstalled = installedKeys.has(itemKey);
      const isInstalling = installingProvider === itemKey;
      const isUpdating = updatingProvider === itemKey;
      const updateInfo = updatesByKey.get(itemKey);
      const hasUpdate = updateInfo?.hasUpdate || false;

      return (
        <ProviderCard
          provider={item}
          itemKey={itemKey}
          installed={isInstalled}
          active={isActive}
          installing={isInstalling}
          updating={isUpdating}
          testStatus={providerTestStatuses[itemKey] || 'untested'}
          hasUpdate={hasUpdate}
          hasSettings={item.hasSettings}
          primary={primary}
          onActivate={() => handleSetActiveProvider(item)}
          onInstall={() => handleInstallProvider(item)}
          onUpdate={() =>
            updateInfo && handleUpdateProvider(updateInfo.provider)
          }
          onTest={() => handleTestProvider(item)}
          onUninstall={() => handleUninstallProvider(item)}
          onOpenSettings={() => setSettingsProvider(item)}
        />
      );
    },
    [
      activeProvider,
      installedKeys,
      installingProvider,
      updatingProvider,
      updatesByKey,
      providerTestStatuses,
      primary,
      handleInstallProvider,
      handleSetActiveProvider,
      handleTestProvider,
      handleUninstallProvider,
      handleUpdateProvider,
    ],
  );

  return (
    <TVFocusGuide
      autoFocus={isTV}
      trapFocusRight={isTV}
      trapFocusDown={isTV}
      style={{ flex: 1 }}>
    <View style={[styles.container, { height: '100%', width: '100%', backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <TVFocusable
          ref={backButtonRef}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hasTVPreferredFocus={isTV}
          onPress={() => navigation.goBack()}
          borderRadius={12}
          focusBorderColor={accent.color}
          style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={accent.color} />
        </TVFocusable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Providers</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>
            Install and test streaming sources
          </Text>
        </View>
        <TVFocusable
          accessibilityRole="button"
          accessibilityLabel="Refresh providers"
          onPress={handleRefresh}
          borderRadius={12}
          focusBorderColor={accent.color}
          style={[
            styles.iconButton,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}>
          {refreshing ? (
            <LoadingIndicator size={20} color={accent.color} />
          ) : (
            <MaterialCommunityIcons
              name="refresh"
              size={20}
              color={accent.color}
            />
          )}
        </TVFocusable>
      </View>

      <View style={{ paddingBottom: 16 }}>
        <ProviderSourceManager
          visible
          primary={primary}
          onSourceChanged={async (source: ProviderSource | undefined) => {
            const author = source?.author || '';
            setActiveSourceAuthor(author);
            loadProviders(author);
            await refreshProviders(author);
          }}
        />
      </View>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Available providers
        </Text>
        <View
          style={[
            styles.countBadge,
            { backgroundColor: accent.soft },
          ]}>
          <Text style={[styles.countText, { color: accent.color }]}>
            {currentData.length}
          </Text>
        </View>
      </View>

      {isTV ? (
        <ScrollView
          focusable={false}
          accessible={false}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 40 }}
          onScroll={handleScroll}
          scrollEventThrottle={32}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[accent.color]}
              tintColor={accent.color}
              progressBackgroundColor={colors.surface}
              enabled={isAtTop || refreshing}
            />
          }>
          {currentData.length === 0 ? (
            <View style={styles.empty}>
              <MaterialCommunityIcons
                name="package-variant"
                size={48}
                color={colors.textFaint}
              />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                No providers available
              </Text>
              <Text
                style={[
                  styles.emptyMessage,
                  { color: colors.textMuted },
                ]}>
                Add or refresh a source to check for available providers
              </Text>
            </View>
          ) : (
            currentData.map((item, index) => (
              <View key={`${item?.source?.author || 'none'}:${item?.value || index}`}>
                {renderProviderCard({ item })}
              </View>
            ))
          )}
        </ScrollView>
      ) : (
      <FlatList
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 40 }}
        data={currentData}
        keyExtractor={providerListKey}
        renderItem={renderProviderCard}
        initialNumToRender={4}
        maxToRenderPerBatch={2}
        windowSize={5}
        onScroll={handleScroll}
        scrollEventThrottle={32}
        ListEmptyComponent={
          <View style={styles.empty}>
            <MaterialCommunityIcons
              name="package-variant"
              size={48}
              color={colors.textFaint}
            />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              No providers available
            </Text>
            <Text
              style={[
                styles.emptyMessage,
                { color: colors.textMuted },
              ]}>
              Add or refresh a source to check for available providers
            </Text>
          </View>
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[accent.color]}
            tintColor={accent.color}
            progressBackgroundColor={colors.surface}
            enabled={isAtTop || refreshing}
          />
        }
      />
      )}

      <ProviderTestProgressDialog
        visible={providerTest !== null}
        providerName={providerTest?.providerName || ''}
        steps={providerTest?.steps || createProviderTestSteps()}
        resultMessage={providerTest?.resultMessage}
        primary={primary}
        onClose={handleCloseProviderTest}
      />

      <ProviderSettingsModal
        visible={settingsProvider !== null}
        provider={settingsProvider}
        primary={primary}
        onClose={() => setSettingsProvider(null)}
        onResetProvider={(provider: ProviderExtension) =>
          showDialog(
            `Reset ${provider.display_name}?`,
            `Are you sure you want to reset all settings and stored data for ${provider.display_name} to defaults?`,
            'warning',
          )
        }
      />

      <Modal
        visible={dialog !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDialog(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.dialogCard}>
            <Text style={[styles.dialogTitle, { color: colors.text }]}>
              {dialog?.title}
            </Text>
            <Text style={[styles.dialogMessage, { color: colors.textMuted }]}>
              {dialog?.message}
            </Text>
            {dialog?.title === 'Uninstall Provider' && providerToUninstall ? (
              <View style={styles.dialogActions}>
                <TVFocusable
                  onPress={() => {
                    setProviderToUninstall(null);
                    setDialog(null);
                  }}
                  borderRadius={12}
                  focusBorderColor={colors.text}
                  style={[styles.dialogButton, { backgroundColor: colors.input }]}>
                  <Text style={{ color: colors.text, fontWeight: '600' }}>
                    Cancel
                  </Text>
                </TVFocusable>
                <TVFocusable
                  onPress={() => {
                    confirmUninstallProvider(providerToUninstall);
                    setProviderToUninstall(null);
                  }}
                  borderRadius={12}
                  focusBorderColor="#F87171"
                  style={[
                    styles.dialogButton,
                    { backgroundColor: 'rgba(239, 68, 68, 0.2)' },
                  ]}>
                  <Text style={{ color: '#F87171', fontWeight: '700' }}>
                    Uninstall
                  </Text>
                </TVFocusable>
              </View>
            ) : (
              <TVFocusable
                onPress={() => setDialog(null)}
                borderRadius={12}
                focusBorderColor={accent.color}
                style={[
                  styles.dialogButton,
                  { backgroundColor: accent.color, marginTop: 16 },
                ]}>
                <Text style={{ color: '#08080F', fontWeight: '700' }}>
                  OK
                </Text>
              </TVFocusable>
            )}
          </View>
        </View>
      </Modal>
    </View>
    </TVFocusGuide>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '500',
  },
  headerSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
  },
  iconButton: {
    height: 42,
    width: 42,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  countBadge: {
    minWidth: 28,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontSize: 12,
    fontWeight: '800',
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
  },
  emptyMessage: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 6,
    paddingHorizontal: 32,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 20,
    padding: 20,
    backgroundColor: '#18181F',
    borderColor: '#2E2E3A',
    borderWidth: 1,
  },
  dialogTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  dialogMessage: {
    fontSize: 13,
    lineHeight: 19,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  dialogButton: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});