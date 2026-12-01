import { MaterialIcons } from '@expo/vector-icons';
import React, { memo, useEffect } from 'react';
import { BackHandler, Text, View } from 'react-native';
import { GestureHandlerRootView, ScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ProviderExtension } from '../lib/storage/extensionStorage';
import { isTV } from '../lib/tv/constants';
import { TVFocusable } from './tv';
import ProviderIcon from './ProviderIcon';
import ReorderableProviderList from './provider/ReorderableProviderList';

interface ProviderDrawerProps {
  onClose: () => void;
  isOpen?: boolean;
  selectedValue?: string;
  primary?: string;
  installedProviders?: ProviderExtension[];
  onSelectProvider?: (provider: ProviderExtension) => void;
  onOrderChange?: (providers: ProviderExtension[]) => void;
}

const ProviderDrawer = ({
  onClose,
  isOpen = true,
  selectedValue = '',
  primary = '#A78BFA',
  installedProviders = [],
  onSelectProvider,
  onOrderChange,
}: ProviderDrawerProps) => {
  const insets = useSafeAreaInsets();
  const [mountTime] = React.useState(() => Date.now());

  const handleClose = React.useCallback(() => {
    if (Date.now() - mountTime < 250) return;
    onClose();
  }, [mountTime, onClose]);

  const handleSelectProvider = React.useCallback(
    (item: ProviderExtension) => {
      if (Date.now() - mountTime < 250) return;
      onSelectProvider?.(item);
      onClose();
    },
    [mountTime, onSelectProvider, onClose],
  );

  useEffect(() => {
    if (!isOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleClose();
      return true;
    });
    return () => sub.remove();
  }, [handleClose, isOpen]);

  // null). Mounting ReorderableProviderList only on open made the first open
  // janky; pre-rendering it makes opening instant.

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View
        style={{
          width: 200,
          flex: 1,
          backgroundColor: 'rgba(0, 0, 0, 0.85)',
          borderRightColor: '#2A2A35',
          borderRightWidth: 1,
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom,
        }}>
        <View
          style={{
            borderBottomColor: 'rgba(255,255,255,0.1)',
            borderBottomWidth: 1,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingBottom: 14,
            paddingHorizontal: 16,
            paddingTop: 8,
          }}>
          <Text
            style={{
              color: '#FFFFFF',
              fontSize: 18,
              fontWeight: '700',
            }}>
            Select Provider
          </Text>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 8, paddingTop: 8 }}>
          {isTV
            ? installedProviders.map((item, index) => {
                const isSelected = selectedValue
                  ? item.value === selectedValue
                  : index === 0;
                return (
                  <TVFocusable
                    key={`${item.source?.author || ''}:${item.value}`}
                    onPress={() => handleSelectProvider(item)}
                    borderRadius={10}
                    focusScale={1.03}
                    style={{
                      alignItems: 'center',
                      backgroundColor: isSelected
                        ? 'rgba(255, 255, 255, 0.12)'
                        : 'transparent',
                      borderRadius: 10,
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      marginVertical: 2,
                      paddingHorizontal: 14,
                      paddingVertical: 12,
                    }}>
                    <View
                      style={{ alignItems: 'center', flexDirection: 'row' }}>
                      <ProviderIcon
                        uri={item.icon}
                        name={item.display_name}
                        size={22}
                        background="rgba(255, 255, 255, 0.08)"
                        color={isSelected ? primary : '#888'}
                      />
                      <Text
                        style={{
                          color: isSelected ? '#FFFFFF' : '#B0B0B0',
                          fontSize: 15,
                          fontWeight: isSelected ? '600' : '500',
                          marginLeft: 10,
                        }}>
                        {item.display_name}
                      </Text>
                    </View>
                    {isSelected && (
                      <MaterialIcons name="check" size={18} color={primary} />
                    )}
                  </TVFocusable>
                );
              })
            : (
              <ReorderableProviderList
                providers={installedProviders}
                selectedValue={selectedValue}
                primary={primary}
                onSelect={handleSelectProvider}
                onOrderChange={onOrderChange}
              />
            )}
          <View style={{ height: 48 }} />
        </ScrollView>
      </View>
    </GestureHandlerRootView>
  );
};

export default memo(ProviderDrawer);
