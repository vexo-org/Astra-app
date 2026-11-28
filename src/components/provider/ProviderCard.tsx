import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useTheme } from '../../context/AppContext';
import { isTV } from '../../lib/tv/constants';
import LoadingIndicator from '../ui/LoadingIndicator';
import { TVFocusable } from '../tv';
import {
  MetadataChip,
  ProviderStatusBadge,
  ProviderTestStatus,
} from './ProviderStatusBadge';
import { ProviderCardActions } from './ProviderCardActions';
import type { ProviderExtension } from '../../lib/storage/extensionStorage';

export type { ProviderTestStatus };

interface ProviderCardProps {
  provider: ProviderExtension;
  itemKey: string;
  installed: boolean;
  active: boolean;
  installing: boolean;
  updating: boolean;
  testStatus: ProviderTestStatus;
  hasUpdate: boolean;
  hasSettings?: boolean;
  primary: string;
  onActivate: () => void;
  onInstall: () => void;
  onUpdate: () => void;
  onTest: () => void;
  onUninstall: () => void;
  onOpenSettings?: () => void;
}

const ProviderCard = ({
  provider,
  itemKey,
  installed,
  active,
  installing,
  updating,
  testStatus,
  hasUpdate,
  hasSettings,
  primary,
  onActivate,
  onInstall,
  onUpdate,
  onTest,
  onUninstall,
  onOpenSettings,
}: ProviderCardProps) => {
  const { colors } = useTheme();
  const [imageFailed, setImageFailed] = useState(false);

  const headerContent = (
    <View
      style={{
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
      }}>
      <View
        style={{
          height: 48,
          width: 48,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          backgroundColor: active ? primary : colors.surfaceContainerHighest,
          borderRadius: 14,
        }}>
        {provider.icon && !imageFailed ? (
          <Image
            source={{ uri: provider.icon }}
            style={{ height: '100%', width: '100%' }}
            resizeMode="cover"
            resizeMethod="resize"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <MaterialCommunityIcons
            name="web"
            size={26}
            color={active ? '#08080F' : colors.textMuted}
          />
        )}
      </View>

      <View style={{ marginLeft: 12, flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text
            style={{
              fontSize: 16,
              fontWeight: '700',
              color: colors.text,
              flexShrink: 1,
            }}
            numberOfLines={1}>
            {provider.display_name || 'Unknown Provider'}
          </Text>
          <Text
            style={{
              marginLeft: 8,
              fontSize: 11,
              fontWeight: '500',
              color: colors.textMuted,
            }}>
            v{provider.version || '1.0'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 2 }}>
          <MetadataChip icon="web" label={provider.type || 'global'} />
          {provider.source?.author && (
            <MetadataChip icon="account" label={provider.source.author} />
          )}
        </View>
      </View>

      {installed && (
        <View style={{ marginLeft: 8, alignItems: 'flex-end', gap: 6 }}>
          {hasUpdate && (
            <Pressable
              testID={`update-provider-${itemKey}`}
              accessibilityRole="button"
              accessibilityLabel={`Update ${provider.display_name}`}
              disabled={updating}
              onPress={onUpdate}
              style={{
                height: 32,
                width: 32,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: primary,
                borderRadius: 10,
              }}>
              {updating ? (
                <LoadingIndicator size={20} color="#08080F" />
              ) : (
                <MaterialCommunityIcons
                  name="update"
                  size={18}
                  color="#08080F"
                />
              )}
            </Pressable>
          )}
          <ProviderStatusBadge status={testStatus} itemKey={itemKey} />
        </View>
      )}
    </View>
  );

  return (
    <View
      style={{
        marginHorizontal: 12,
        marginBottom: 10,
        overflow: 'hidden',
        backgroundColor: colors.surfaceContainerHigh,
        borderColor: active ? primary : colors.border,
        borderRadius: 18,
        borderWidth: active ? 1.5 : 1,
      }}>
      {isTV && installed ? (
        <TVFocusable
          onPress={onActivate}
          borderRadius={18}
          focusScale={1.02}
          style={{ width: '100%' }}>
          {headerContent}
        </TVFocusable>
      ) : (
        <Pressable
          disabled={!installed}
          accessibilityRole="button"
          onPress={onActivate}
          style={({ pressed }) => ({
            width: '100%',
            opacity: installed && pressed ? 0.9 : 1,
          })}>
          {headerContent}
        </Pressable>
      )}

      <View
        style={{
          marginHorizontal: 14,
          height: 1,
          backgroundColor: colors.border,
        }}
      />

      <ProviderCardActions
        provider={provider}
        itemKey={itemKey}
        installed={installed}
        installing={installing}
        testStatus={testStatus}
        hasSettings={hasSettings}
        primary={primary}
        onInstall={onInstall}
        onTest={onTest}
        onUninstall={onUninstall}
        onOpenSettings={onOpenSettings}
      />
    </View>
  );
};

export default React.memo(ProviderCard);