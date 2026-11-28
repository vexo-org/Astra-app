import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import type { ProviderSource } from '../../lib/storage/extensionStorage';
import { sourceTokenStorage } from '../../lib/storage/sourceTokenStorage';

interface SourcePickerModalProps {
  visible: boolean;
  sources: ProviderSource[];
  defaultSource?: ProviderSource;
  onDismiss: () => void;
  onSelectSource: (source: ProviderSource) => void;
  onRequestRemoveSource: (author: string) => void;
}

export const SourcePickerModal: React.FC<SourcePickerModalProps> = ({
  visible,
  sources,
  defaultSource,
  onDismiss,
  onSelectSource,
  onRequestRemoveSource,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}>
      <Pressable
        style={{
          flex: 1,
          backgroundColor: 'rgba(0, 0, 0, 0.75)',
          justifyContent: 'center',
          paddingHorizontal: 16,
        }}
        onPress={onDismiss}>
        <Pressable
          style={{
            backgroundColor: '#18181F',
            borderColor: '#2E2E3A',
            borderWidth: 1,
            borderRadius: 22,
            maxHeight: 500,
            padding: 20,
          }}
          onPress={(e) => e.stopPropagation()}>
          <View
            style={{
              marginBottom: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
            <View>
              <Text
                style={{
                  color: '#FFFFFF',
                  fontSize: 16,
                  fontWeight: '700',
                }}>
                Provider source
              </Text>
              <Text
                style={{
                  color: '#9CA3AF',
                  fontSize: 12,
                  marginTop: 2,
                }}>
                Select or remove a source
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close source picker"
              onPress={onDismiss}
              style={{
                height: 32,
                width: 32,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#252530',
                borderRadius: 10,
              }}>
              <MaterialCommunityIcons
                name="close"
                size={18}
                color="#9CA3AF"
              />
            </Pressable>
          </View>

          <ScrollView>
            {sources.map((source) => {
              const isSelected = source.author === defaultSource?.author;
              return (
                  <View
                    key={source.author}
                    style={{
                      marginBottom: 8,
                      flexDirection: 'row',
                      alignItems: 'center',
                      borderWidth: 1,
                      paddingHorizontal: 12,
                      paddingVertical: 10,
                      backgroundColor: '#20202A',
                      borderColor: isSelected ? '#A78BFA' : '#2E2E3A',
                      borderRadius: 14,
                    }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Use ${source.author} source`}
                    onPress={() => onSelectSource(source)}
                    style={{
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingRight: 8,
                    }}>
                    <View style={{ flex: 1 }}>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                        }}>
                        <Text
                          style={{
                            color: '#FFFFFF',
                            fontSize: 14,
                            fontWeight: '600',
                          }}>
                          {source.author}
                        </Text>
                        {sourceTokenStorage.has(source.author) && (
                          <MaterialCommunityIcons
                            name="lock"
                            size={12}
                            color="#9CA3AF"
                            accessibilityLabel="Private source"
                          />
                        )}
                      </View>
                      <Text
                        style={{
                          color: '#9CA3AF',
                          fontSize: 11,
                          marginTop: 2,
                        }}
                        numberOfLines={1}>
                        {source.url}
                      </Text>
                    </View>
                    {isSelected && (
                      <MaterialCommunityIcons
                        name="check-circle"
                        size={20}
                        color="#A78BFA"
                      />
                    )}
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${source.author} source`}
                    onPress={() => onRequestRemoveSource(source.author)}
                    style={{
                      height: 36,
                      width: 36,
                      marginLeft: 10,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: 'rgba(239, 68, 68, 0.18)',
                      borderRadius: 10,
                    }}>
                    <MaterialCommunityIcons
                      name="trash-can-outline"
                      size={18}
                      color="#F87171"
                    />
                  </Pressable>
                </View>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};