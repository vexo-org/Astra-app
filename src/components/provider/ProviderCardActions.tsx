import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import {
  findNodeHandle,
  Pressable,
  Text,
  UIManager,
  View,
} from 'react-native';
import { isTV } from '../../lib/tv/constants';
import LoadingIndicator from '../ui/LoadingIndicator';
import { TVFocusable, TVFocusGuide } from '../tv';
import type { ProviderExtension } from '../../lib/storage/extensionStorage';
import type { ProviderTestStatus } from './ProviderStatusBadge';

interface ProviderCardActionsProps {
  provider: ProviderExtension;
  itemKey: string;
  installed: boolean;
  installing: boolean;
  testStatus: ProviderTestStatus;
  hasSettings?: boolean;
  primary: string;
  onInstall: () => void;
  onTest: () => void;
  onUninstall: () => void;
  onOpenSettings?: () => void;
}

export const ProviderCardActions: React.FC<ProviderCardActionsProps> = ({
  provider,
  itemKey,
  installed,
  installing,
  testStatus,
  hasSettings,
  primary,
  onInstall,
  onTest,
  onUninstall,
  onOpenSettings,
}) => {
  const testButtonRef = useRef<any>(null);
  const installFocusedRef = useRef(false);

  useEffect(() => {
    if (!isTV || !installed || !installFocusedRef.current) return;
    installFocusedRef.current = false;
    const timer = setTimeout(() => {
      const handle = findNodeHandle(testButtonRef.current);
      if (handle) {
        UIManager.dispatchViewManagerCommand(handle as any, 'requestTVFocus' as any, []);
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [installed]);

  if (!installed) {
    return (
      <View style={{ padding: 12 }}>
        {isTV ? (
          <TVFocusable
            testID={`install-provider-${itemKey}`}
            accessibilityLabel={`Install ${provider.display_name}`}
            disabled={installing}
            onPress={onInstall}
            onFocus={() => {
              installFocusedRef.current = true;
            }}
            onBlur={() => {
              installFocusedRef.current = false;
            }}
            borderRadius={14}
            focusScale={1.04}
            style={{
              height: 44,
              width: '100%',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: primary,
              borderRadius: 14,
            }}>
            {installing ? (
              <LoadingIndicator size={20} color="#FFFFFF" />
            ) : (
              <MaterialCommunityIcons
                name="download"
                size={18}
                color="#FFFFFF"
              />
            )}
            <Text
              style={{
                marginLeft: 8,
                fontSize: 14,
                fontWeight: '700',
                color: '#FFFFFF',
              }}>
              {installing ? 'Installing' : 'Install'}
            </Text>
          </TVFocusable>
        ) : (
          <Pressable
            testID={`install-provider-${itemKey}`}
            accessibilityRole="button"
            accessibilityLabel={`Install ${provider.display_name}`}
            disabled={installing}
            onPress={onInstall}
            style={({ pressed }) => ({
              height: 44,
              width: '100%',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: primary,
              opacity: pressed ? 0.85 : 1,
              borderRadius: 14,
            })}>
            {installing ? (
              <LoadingIndicator size={20} color="#FFFFFF" />
            ) : (
              <MaterialCommunityIcons
                name="download"
                size={18}
                color="#FFFFFF"
              />
            )}
            <Text
              style={{
                marginLeft: 8,
                fontSize: 14,
                fontWeight: '700',
                color: '#FFFFFF',
              }}>
              {installing ? 'Installing' : 'Install'}
            </Text>
          </Pressable>
        )}
      </View>
    );
  }

  const actions = (
    <View style={{ flexDirection: 'row', gap: 8, padding: 12 }}>
      <Pressable
        ref={testButtonRef}
        testID={`test-provider-${itemKey}`}
        accessibilityRole="button"
        accessibilityLabel={`Test ${provider.display_name}`}
        disabled={testStatus === 'testing'}
        onPress={onTest}
        style={({ pressed }) => ({
          height: 40,
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 6,
          backgroundColor: 'rgba(255, 255, 255, 0.08)',
          opacity: pressed ? 0.8 : 1,
          borderRadius: 12,
        })}>
        {testStatus === 'testing' ? (
          <LoadingIndicator size={20} color={primary} />
        ) : (
          <MaterialCommunityIcons name="flask-outline" size={16} color={primary} />
        )}
        <Text
          numberOfLines={1}
          style={{
            marginLeft: 4,
            fontSize: 12,
            fontWeight: '600',
            color: '#FFFFFF',
          }}>
          {testStatus === 'testing' ? 'Testing' : 'Test'}
        </Text>
      </Pressable>

      {hasSettings && onOpenSettings && (
        <Pressable
          testID={`settings-provider-${itemKey}`}
          accessibilityRole="button"
          accessibilityLabel={`Settings for ${provider.display_name}`}
          onPress={onOpenSettings}
          style={({ pressed }) => ({
            height: 40,
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 6,
            backgroundColor: 'rgba(255, 255, 255, 0.08)',
            opacity: pressed ? 0.8 : 1,
            borderRadius: 12,
          })}>
          <MaterialCommunityIcons name="cog-outline" size={16} color="#E5E7EB" />
          <Text
            numberOfLines={1}
            style={{
              marginLeft: 4,
              fontSize: 12,
              fontWeight: '600',
              color: '#E5E7EB',
            }}>
            Settings
          </Text>
        </Pressable>
      )}

      <Pressable
        testID={`uninstall-provider-${itemKey}`}
        accessibilityRole="button"
        accessibilityLabel={`Uninstall ${provider.display_name}`}
        onPress={onUninstall}
        style={({ pressed }) => ({
          height: 40,
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 6,
          backgroundColor: 'rgba(239, 68, 68, 0.16)',
          opacity: pressed ? 0.8 : 1,
          borderRadius: 12,
        })}>
        <MaterialCommunityIcons name="trash-can-outline" size={16} color="#F87171" />
        <Text
          numberOfLines={1}
          style={{
            marginLeft: 4,
            fontSize: 12,
            fontWeight: '600',
            color: '#F87171',
          }}>
          Uninstall
        </Text>
      </Pressable>
    </View>
  );

  return isTV ? <TVFocusGuide>{actions}</TVFocusGuide> : actions;
};