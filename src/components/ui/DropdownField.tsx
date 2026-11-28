import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  View,
} from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useState } from 'react';
import { TVFocusable } from '../tv';

export interface DropdownFieldOption {
  id: string;
  name: string;
}

interface DropdownFieldProps {
  options: DropdownFieldOption[];
  value?: DropdownFieldOption;
  onChange: (option: DropdownFieldOption) => void;
  placeholder?: string;
  style?: any;
}

const DropdownField = ({
  options,
  value,
  onChange,
  placeholder = 'Select',
  style,
}: DropdownFieldProps) => {
  const [expanded, setExpanded] = useState(false);
  const selectedLabel = value?.name ?? placeholder;

  return (
    <View style={[{ width: '100%', minHeight: 56 }, style]}>
      <TVFocusable
        onPress={() => setExpanded(true)}
        borderRadius={16}
        focusScale={1.03}
        style={{
          backgroundColor: '#242424',
          borderRadius: 16,
          paddingHorizontal: 16,
          paddingVertical: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.10)',
          opacity: 1,
        }}>
        <RNText
          numberOfLines={1}
          style={{
            fontSize: 14,
            color: '#FFFFFF',
            fontWeight: value ? '600' : '400',
            flex: 1,
            marginRight: 8,
          }}>
          {selectedLabel}
        </RNText>
        <MaterialCommunityIcons
          name={expanded ? 'menu-up' : 'menu-down'}
          size={24}
          color='#FFFFFF'
        />
      </TVFocusable>

      <Modal
        visible={expanded}
        transparent
        animationType="fade"
        onRequestClose={() => setExpanded(false)}>
        <View
          style={{
            flex: 1,
            backgroundColor: '#0B0B0B',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 24,
          }}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setExpanded(false)} />
          <View
            style={{
              width: '90%',
              maxWidth: 480,
              maxHeight: '80%',
              backgroundColor: '#1E1E1E',
              borderRadius: 20,
              padding: 20,
              borderWidth: 1,
              borderColor: 'rgba(255, 255, 255, 0.12)',
              zIndex: 10,
              overflow: 'hidden',
            }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 16,
                paddingHorizontal: 4,
              }}>
              <RNText
                style={{
                  fontSize: 18,
                  fontWeight: '700',
                  color: '#FFFFFF',
                }}>
                {placeholder}
              </RNText>
              <TVFocusable
                accessibilityRole="button"
                accessibilityLabel="Close"
                borderRadius={18}
                focusScale={1}
                onPress={() => setExpanded(false)}
                style={{ padding: 6 }}>
                <MaterialCommunityIcons name="close" size={24} color="#AAAAAA" />
              </TVFocusable>
            </View>
            <ScrollView
              focusable={false}
              accessible={false}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                paddingHorizontal: 4,
                paddingVertical: 4,
              }}>
              {options.map((option) => {
                const selected = value?.id === option.id;
                return (
                  <TVFocusable
                    key={option.id}
                    onPress={() => {
                      onChange(option);
                      setExpanded(false);
                    }}
                    hasTVPreferredFocus={selected}
                    borderRadius={12}
                    focusScale={1.03}
                    style={{
                      paddingVertical: 14,
                      paddingHorizontal: 16,
                      borderRadius: 12,
                      marginBottom: 8,
                      backgroundColor: selected
                        ? 'rgba(255, 255, 255, 0.08)'
                        : 'transparent',
                      borderWidth: 1,
                      borderColor: selected
                        ? 'rgba(255, 255, 255, 0.15)'
                        : 'transparent',
                    }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
                      <RNText
                        numberOfLines={1}
                        style={{
                          fontSize: 16,
                          fontWeight: selected ? '700' : '400',
                          color: '#FFFFFF',
                          flex: 1,
                          marginRight: 8,
                        }}>
                        {option.name}
                      </RNText>
                      {selected && (
                        <MaterialCommunityIcons
                          name="check-circle"
                          size={22}
                          color="#FFFFFF"
                        />
                      )}
                    </View>
                  </TVFocusable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default DropdownField;
