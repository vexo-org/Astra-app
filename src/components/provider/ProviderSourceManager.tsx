import { MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Modal, Text, View } from 'react-native';
import {
  extensionStorage,
  ProviderSource,
  createProviderSource,
} from '../../lib/storage/extensionStorage';
import {
  normalizeSourceToken,
  sourceTokenStorage,
} from '../../lib/storage/sourceTokenStorage';
import { AddSourceModal } from './AddSourceModal';
import { SourcePickerModal } from './SourcePickerModal';
import { TVFocusable } from '../tv';
import { useTheme } from '../../context/AppContext';

const RAW_GITHUB_PREFIX = 'https://raw.githubusercontent.com/';
const INVALID_SOURCE_MESSAGE =
  'Enter a GitHub, Codeberg, Bitbucket or GitLab repo URL, an HTTP or HTTPS link to a manifest.json, or an author name such as author, author@cb, author@bb or author@gl.';

type Props = {
  primary: string;
  visible?: boolean;
  onSourceChanged: (source: ProviderSource | undefined) => void | Promise<void>;
};

const ProviderSourceManager = ({
  primary,
  visible = true,
  onSourceChanged,
}: Props) => {
  const { colors } = useTheme();
  const [sources, setSources] = useState<ProviderSource[]>([]);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showSourcePicker, setShowSourcePicker] = useState(false);
  const [sourceToRemove, setSourceToRemove] = useState<string>();

  const defaultSource = useMemo(() => {
    return sources.find((item) => item.isDefault) || sources[0];
  }, [sources]);

  const reloadSources = () => {
    const nextSources = extensionStorage.getProviderSources();
    setSources(nextSources);
    if (nextSources.length === 0) {
      setShowSourcePicker(false);
      setShowAddDialog(true);
    }
  };

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => {
      const currentSources = extensionStorage.getProviderSources();
      setSources(currentSources);
      if (currentSources.length === 0) {
        setShowAddDialog(true);
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [visible]);

  const closeAddDialog = () => {
    setShowAddDialog(false);
  };

  const handleSelectSource = async (source: ProviderSource) => {
    setShowSourcePicker(false);
    extensionStorage.setDefaultProviderSource(source.author);
    reloadSources();
    await onSourceChanged(extensionStorage.getProviderSource());
  };

  const handleConfirmAdd = async (value: string, token?: string) => {
    try {
      const source = createProviderSource(value);
      if (!source) {
        Alert.alert('Invalid source', INVALID_SOURCE_MESSAGE);
        return;
      }
      if (token !== undefined) {
        const normalizedToken = normalizeSourceToken(token);
        if (!normalizedToken) {
          Alert.alert('Invalid source', 'Enter a valid GitHub token.');
          return;
        }
        if (!source.url.startsWith(RAW_GITHUB_PREFIX) && !source.manifestUrl) {
          Alert.alert(
            'Invalid source',
            'Private sources are supported only on GitHub or a custom manifest URL.',
          );
          return;
        }
        sourceTokenStorage.set(source.author, normalizedToken);
      } else {
        sourceTokenStorage.delete(source.author);
      }
      extensionStorage.addProviderSources(
        source.author,
        source.url,
        source.manifestUrl,
      );
      extensionStorage.setDefaultProviderSource(source.author);
      closeAddDialog();
      reloadSources();
      await onSourceChanged(source);
    } catch (err) {
      Alert.alert(
        'Invalid source',
        err instanceof Error ? err.message : INVALID_SOURCE_MESSAGE,
      );
    }
  };

  const confirmRemoveSource = async () => {
    if (!sourceToRemove) return;
    const targetAuthor = sourceToRemove;
    setSourceToRemove(undefined);

    const installed = extensionStorage.getInstalledProviders();
    const remainingInstalled = installed.filter(
      (item) => item.source?.author !== targetAuthor,
    );
    extensionStorage.setInstalledProviders(remainingInstalled);

    extensionStorage.removeProviderSource(targetAuthor);
    reloadSources();
    await onSourceChanged(extensionStorage.getProviderSource());
  };

  if (!visible) {
    return null;
  }

  return (
    <View style={{ paddingHorizontal: 16 }}>
      <Text
        style={{
          color: colors.textMuted,
          fontSize: 12,
          fontWeight: '600',
          marginBottom: 8,
        }}>
        Provider source
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <TVFocusable
            accessibilityRole="button"
            accessibilityLabel="Select provider source"
            onPress={() => setShowSourcePicker(true)}
            borderRadius={16}
            focusBorderColor={primary}
            style={{
              height: 56,
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 14,
              backgroundColor: colors.surfaceContainerHigh,
              borderColor: colors.border,
              borderRadius: 16,
              borderWidth: 1,
            }}>
            <View
              style={{
                height: 36,
                width: 36,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.surfaceContainerHighest,
                borderColor: colors.border,
                borderRadius: 12,
                borderWidth: 1,
              }}>
              <MaterialCommunityIcons
                name="source-repository"
                size={18}
                color={primary}
              />
            </View>
            <View style={{ marginLeft: 10, flex: 1 }}>
              <Text
                style={{ color: colors.textMuted, fontSize: 11, fontWeight: '500' }}>
                Active source
              </Text>
              <Text
                style={{
                  color: defaultSource ? colors.text : colors.textMuted,
                  fontSize: 14,
                  fontWeight: '700',
                  marginTop: 1,
                }}
                numberOfLines={1}>
                {defaultSource?.author || 'Add a provider source'}
              </Text>
            </View>
            <MaterialIcons name="expand-more" size={22} color={colors.textMuted} />
          </TVFocusable>
        </View>

        <TVFocusable
          accessibilityRole="button"
          accessibilityLabel="Add provider source"
          onPress={() => setShowAddDialog(true)}
          borderRadius={16}
          focusBorderColor={primary}
          style={{
            height: 56,
            width: 56,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.surfaceContainerHigh,
            borderColor: colors.border,
            borderRadius: 16,
            borderWidth: 1,
          }}>
          <MaterialCommunityIcons name="plus" size={24} color={primary} />
        </TVFocusable>
      </View>

      <SourcePickerModal
        visible={showSourcePicker}
        sources={sources}
        defaultSource={defaultSource}
        onDismiss={() => setShowSourcePicker(false)}
        onSelectSource={handleSelectSource}
        onRequestRemoveSource={(author) => setSourceToRemove(author)}
      />

      {showAddDialog && (
        <AddSourceModal
          visible
          onClose={closeAddDialog}
          onAdd={handleConfirmAdd}
        />
      )}

      <Modal
        visible={Boolean(sourceToRemove)}
        transparent
        animationType="fade"
        onRequestClose={() => setSourceToRemove(undefined)}>
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            justifyContent: 'center',
            paddingHorizontal: 20,
          }}>
          <View
            style={{
              backgroundColor: '#18181F',
              borderColor: '#2E2E3A',
              borderWidth: 1,
              borderRadius: 20,
              padding: 20,
              width: '100%',
              maxWidth: 380,
              alignSelf: 'center',
            }}>
            <Text
              style={{
                color: '#FFFFFF',
                fontSize: 16,
                fontWeight: '700',
                marginBottom: 8,
              }}>
              Remove source?
            </Text>
            <Text
              style={{
                color: '#9CA3AF',
                fontSize: 13,
                lineHeight: 19,
                marginBottom: 16,
              }}>
              Remove {sourceToRemove || 'this source'} from provider sources?
              Installed providers from it will also be removed.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TVFocusable
                onPress={() => setSourceToRemove(undefined)}
                borderRadius={12}
                focusBorderColor="#FFFFFF"
                style={{
                  height: 40,
                  flex: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: '#252530',
                  borderRadius: 12,
                }}>
                <Text
                  style={{
                    color: '#FFFFFF',
                    fontSize: 13,
                    fontWeight: '600',
                  }}>
                  Cancel
                </Text>
              </TVFocusable>
              <TVFocusable
                onPress={confirmRemoveSource}
                borderRadius={12}
                focusBorderColor="#F87171"
                style={{
                  height: 40,
                  flex: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'rgba(239, 68, 68, 0.2)',
                  borderRadius: 12,
                }}>
                <Text
                  style={{
                    color: '#F87171',
                    fontSize: 13,
                    fontWeight: '700',
                  }}>
                  Remove
                </Text>
              </TVFocusable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default ProviderSourceManager;