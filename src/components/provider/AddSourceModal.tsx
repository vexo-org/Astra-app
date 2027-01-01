import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { socialLinks } from '../../lib/constants';
import { isTV } from '../../lib/tv/constants';

interface AddSourceModalProps {
  visible: boolean;
  initialValue?: string;
  initialToken?: string;
  onClose: () => void;
  onAdd: (value: string, token?: string) => void;
}

export const AddSourceModal: React.FC<AddSourceModalProps> = (props) => {
  if (!props.visible) return null;
  return (
    <AddSourceModalContent
      key={`${props.initialValue ?? ''}_${props.initialToken ?? ''}`}
      {...props}
    />
  );
};

const AddSourceModalContent: React.FC<AddSourceModalProps> = ({
  visible,
  initialValue,
  initialToken,
  onClose,
  onAdd,
}) => {
  const [inputValue, setInputValue] = useState(initialValue ?? '');
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isPrivate, setIsPrivate] = useState(Boolean(initialToken));
  const [token, setToken] = useState(initialToken ?? '');
  const [showToken, setShowToken] = useState(false);

  const resetForm = () => {
    setInputValue('');
    setIsPrivate(false);
    setToken('');
    setShowToken(false);
  };

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      e => {
        setKeyboardHeight(e.endCoordinates.height);
      },
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardHeight(0);
      },
    );

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleConfirm = () => {
    const trimmed = inputValue.trim();
    if (trimmed) {
      onAdd(trimmed, isPrivate ? token : undefined);
      resetForm();
    }
  };

  const renderVisibilityOption = (
    value: boolean,
    label: string,
    icon: 'earth' | 'lock',
  ) => {
    const selected = isPrivate === value;
    return (
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={`${label} source`}
        onPress={() => setIsPrivate(value)}
        style={{
          height: 40,
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          backgroundColor: selected ? 'rgba(255, 255, 255, 0.12)' : '#20202A',
          borderColor: selected ? '#9CA3AF' : '#2E2E3A',
          borderRadius: 12,
          borderWidth: 1,
        }}>
        <MaterialCommunityIcons
          name={icon}
          size={16}
          color={selected ? '#FFFFFF' : '#9CA3AF'}
        />
        <Text
          style={{
            fontSize: 13,
            fontWeight: '600',
            color: selected ? '#FFFFFF' : '#9CA3AF',
          }}>
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType={isTV ? 'none' : 'fade'}
      transparent
      onRequestClose={handleClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: 'rgba(0, 0, 0, 0.75)',
          paddingHorizontal: 16,
          paddingBottom: Platform.OS === 'android' ? keyboardHeight : 0,
        }}>
        <Pressable
          focusable={false}
          accessible={false}
          style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}
          onPress={() => {
            if (keyboardHeight > 0) {
              Keyboard.dismiss();
            } else {
              handleClose();
            }
          }}
        />
        <View
          style={{
            backgroundColor: '#18181F',
            borderColor: '#2E2E3A',
            borderWidth: 1,
            borderRadius: 22,
            maxWidth: 420,
            overflow: 'hidden',
            padding: 20,
            width: '100%',
          }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 12,
            }}>
            <Text
              style={{
                color: '#FFFFFF',
                fontSize: 16,
                fontWeight: '700',
              }}
              numberOfLines={1}>
              Add Source
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close add source dialog"
              onPress={handleClose}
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
          <Text
            style={{
              color: '#D1D5DB',
              fontSize: 13,
              fontWeight: '500',
            }}>
            Enter an author name, repo URL or manifest URL.
          </Text>
          <Text
            style={{
              color: '#9CA3AF',
              fontSize: 12,
              marginTop: 4,
              lineHeight: 18,
            }}>
            How to create provider{' '}
            <Text
              accessibilityRole="link"
              style={{ color: '#38BDF8', fontSize: 12, lineHeight: 18 }}
              onPress={() => Linking.openURL(socialLinks.github + '#astra-app')}>
              here
            </Text>
          </Text>
          <Text
            style={{
              color: '#9CA3AF',
              fontSize: 12,
              marginTop: 2,
              lineHeight: 18,
            }}>
            or join Discord for support{' '}
            <Text
              accessibilityRole="link"
              style={{ color: '#38BDF8', fontSize: 12, lineHeight: 18 }}
              onPress={() => Linking.openURL(socialLinks.discord)}>
              Discord
            </Text>
          </Text>
          <TextInput
            className="mt-4 px-3.5"
            focusable={true}
            style={{
              height: 46,
              backgroundColor: '#252530',
              borderColor: '#3A3A48',
              borderRadius: 14,
              borderWidth: 1,
              color: '#FFFFFF',
            }}
            placeholder="author, author@cb or repo URL"
            placeholderTextColor="#71717A"
            selectionColor="#A78BFA"
            value={inputValue}
            onChangeText={setInputValue}
            onSubmitEditing={handleConfirm}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            {renderVisibilityOption(false, 'Public', 'earth')}
            {renderVisibilityOption(true, 'Private', 'lock')}
          </View>
          {isPrivate && (
            <>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  marginTop: 12,
                }}>
                <TextInput
                  className="flex-1 px-3.5"
                  style={{
                    height: 46,
                    backgroundColor: '#252530',
                    borderColor: '#3A3A48',
                    borderRadius: 14,
                    borderWidth: 1,
                    color: '#FFFFFF',
                  }}
                  placeholder="Access token"
                  placeholderTextColor="#71717A"
                  selectionColor="#A78BFA"
                  value={token}
                  onChangeText={setToken}
                  onSubmitEditing={handleConfirm}
                  secureTextEntry={!showToken}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={showToken ? 'Hide token' : 'Show token'}
                  onPress={() => setShowToken(current => !current)}
                  style={{
                    height: 46,
                    width: 44,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#252530',
                    borderColor: '#3A3A48',
                    borderRadius: 14,
                    borderWidth: 1,
                  }}>
                  <MaterialCommunityIcons
                    name={showToken ? 'eye-off' : 'eye'}
                    size={20}
                    color="#9CA3AF"
                  />
                </Pressable>
              </View>
              <Text
                style={{
                  color: '#9CA3AF',
                  fontSize: 11,
                  marginTop: 6,
                  lineHeight: 16,
                }}>
                GitHub only. Use a fine-grained token with read-only Contents
                access to this repo. The token is stored encrypted on this
                device.
              </Text>
            </>
          )}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
            <Pressable
              accessibilityRole="button"
              onPress={handleClose}
              style={({ pressed }) => ({
                height: 42,
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#252530',
                opacity: pressed ? 0.8 : 1,
                borderRadius: 12,
              })}>
              <Text
                style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>
                Cancel
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={handleConfirm}
              style={({ pressed }) => ({
                height: 42,
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#A78BFA',
                opacity: pressed ? 0.85 : 1,
                borderRadius: 12,
              })}>
              <Text
                style={{
                  color: '#08080F',
                  fontSize: 13,
                  fontWeight: '700',
                }}>
                Confirm
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};