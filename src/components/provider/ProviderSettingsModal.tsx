import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { providerManager } from '../../lib/services/ProviderManager';
import { providerKvStorage } from '../../lib/storage/storageService';
import {
  getScopedKvKey,
  migrateLegacyProviderKv,
} from '../../lib/sandbox/providerScope';
import type { ProviderExtension } from '../../lib/storage/extensionStorage';
import type { SettingsField, SelectOption } from '../../lib/providers/types';
import LoadingIndicator from '../ui/LoadingIndicator';

interface ProviderSettingsModalProps {
  visible: boolean;
  provider: ProviderExtension | null;
  primary: string;
  onClose: () => void;
  onResetProvider?: (provider: ProviderExtension) => void;
}

export const ProviderSettingsModal: React.FC<ProviderSettingsModalProps> = ({
  visible,
  provider,
  primary,
  onClose,
  onResetProvider,
}) => {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const [fields, setFields] = useState<SettingsField[]>([]);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(false);
  const [runningAction, setRunningAction] = useState<string | null>(null);
  const actionBusy = React.useRef(false);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [overlayOpacity] = React.useState(() => new Animated.Value(0));
  const [sheetOffset] = React.useState(() => new Animated.Value(windowHeight));
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (!visible) {
      overlayOpacity.setValue(0);
      sheetOffset.setValue(windowHeight);
      return;
    }
    const animation = Animated.parallel([
      Animated.timing(overlayOpacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(sheetOffset, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [visible, overlayOpacity, sheetOffset, windowHeight]);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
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

  const loadSchemaAndValues = useCallback(async () => {
    if (!provider) return;
    setFields([]);
    setValues({});
    setExpandedKey(null);
    setLoading(true);
    try {
      const schema = await providerManager.getSettingsSchema({
        providerValue: provider.value,
        sourceAuthor: provider.source?.author,
      });
      setFields(schema);
      await migrateLegacyProviderKv();

      const initialValues: Record<string, unknown> = {};
      for (const field of schema) {
        if (field.type === 'button') continue;
        const scopedKey = getScopedKvKey(
          provider.source?.author,
          provider.value,
          field.key,
        );
        const storedRaw = providerKvStorage.getString(scopedKey);
        if (storedRaw !== undefined && storedRaw !== null) {
          try {
            initialValues[field.key] = JSON.parse(storedRaw);
          } catch {
            initialValues[field.key] = storedRaw;
          }
        } else if (field.defaultValue !== undefined) {
          initialValues[field.key] = field.defaultValue;
        }
      }
      setValues(initialValues);
    } catch (err) {
      console.error('Failed to load settings schema:', err);
    } finally {
      setLoading(false);
    }
  }, [provider]);

  useEffect(() => {
    if (visible && provider) {
      let active = true;
      queueMicrotask(() => {
        if (active) {
          void loadSchemaAndValues();
        }
      });
      return () => {
        active = false;
      };
    }
    return undefined;
  }, [visible, provider, loadSchemaAndValues]);

  const handleChange = (key: string, val: unknown) => {
    setValues((prev) => ({ ...prev, [key]: val }));
  };

  const handleSave = () => {
    if (!provider) return;
    for (const [key, value] of Object.entries(values)) {
      const scopedKey = getScopedKvKey(
        provider.source?.author,
        provider.value,
        key,
      );
      if (value === undefined || value === null || value === '') {
        providerKvStorage.delete(scopedKey);
      } else {
        providerKvStorage.setString(scopedKey, JSON.stringify(value));
      }
    }
    onClose();
  };

  const handleResetProvider = () => {
    if (!provider) return;
    if (onResetProvider) {
      onResetProvider(provider);
      return;
    }
    void providerManager.clearProviderStorage(
      provider.value,
      provider.source?.author,
    );
    const defaultValues: Record<string, unknown> = {};
    for (const field of fields) {
      if (field.defaultValue !== undefined) {
        defaultValues[field.key] = field.defaultValue;
      }
    }
    setValues(defaultValues);
  };

  if (!visible || !provider) {
    return null;
  }

  const actionsDisabled = loading || fields.length === 0 || runningAction !== null;
  const sheetMaxHeight = (windowHeight - insets.top) * 0.88;
  const listMaxHeight = Math.max(160, sheetMaxHeight - 210 - insets.bottom);

  const renderOptionRow = (
    opt: SelectOption,
    selected: boolean,
    multiple: boolean,
    onPress: () => void,
  ) => (
    <Pressable
      key={opt.value}
      onPress={onPress}
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityState={multiple ? { checked: selected } : { selected }}
      accessibilityLabel={opt.label}
      style={{
        alignItems: 'center',
        backgroundColor: selected ? 'rgba(167, 139, 250, 0.16)' : 'transparent',
        borderRadius: 12,
        flexDirection: 'row',
        gap: 10,
        minHeight: 44,
        paddingHorizontal: 12,
      }}>
      <MaterialCommunityIcons
        name={
          multiple
            ? selected
              ? 'checkbox-marked'
              : 'checkbox-blank-outline'
            : selected
              ? 'radiobox-marked'
              : 'radiobox-blank'
        }
        size={20}
        color={selected ? primary : '#9CA3AF'}
      />
      <Text
        style={{
          color: selected ? '#FFFFFF' : '#D1D5DB',
          fontSize: 14,
          flex: 1,
        }}>
        {opt.label}
      </Text>
    </Pressable>
  );

  const renderField = (field: SettingsField) => {
    const currentValue = values[field.key];

    if (field.type === 'button') {
      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={field.label}
          disabled={runningAction !== null}
          style={{ padding: 14, minHeight: 44 }}
          onPress={async () => {
            if (!provider || actionBusy.current) return;
            actionBusy.current = true;
            setRunningAction(field.key);
            try {
              await providerManager.runSettingsAction({
                providerValue: provider.value,
                sourceAuthor: provider.source?.author,
                key: field.key,
              });
            } catch (err) {
              console.warn('Settings action failed:', err);
            } finally {
              actionBusy.current = false;
              setRunningAction(null);
            }
          }}>
          {field.buttonLabel ? (
            <Text style={{ color: '#D1D5DB', fontSize: 14 }}>
              {field.label}
            </Text>
          ) : null}
          <Text style={{ color: primary, fontSize: 14, fontWeight: '600' }}>
            {runningAction === field.key
              ? 'Working…'
              : field.buttonLabel || field.label}
          </Text>
          {field.description ? (
            <Text style={{ color: '#9CA3AF', fontSize: 12 }}>
              {field.description}
            </Text>
          ) : null}
        </Pressable>
      );
    }

    if (field.type === 'toggle') {
      const isOn = Boolean(currentValue);
      return (
        <Pressable
          onPress={() => handleChange(field.key, !isOn)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 14,
            paddingVertical: 12,
            minHeight: 52,
          }}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '600' }}>
              {field.label}
            </Text>
            {field.description ? (
              <Text
                style={{
                  color: '#9CA3AF',
                  fontSize: 12,
                  marginTop: 2,
                }}>
                {field.description}
              </Text>
            ) : null}
          </View>
          <View
            style={{
              height: 24,
              width: 44,
              borderRadius: 12,
              backgroundColor: isOn ? primary : '#3A3A48',
              padding: 3,
              justifyContent: 'center',
            }}>
            <View
              style={{
                height: 18,
                width: 18,
                borderRadius: 9,
                alignSelf: isOn ? 'flex-end' : 'flex-start',
                backgroundColor: '#FFFFFF',
              }}
            />
          </View>
        </Pressable>
      );
    }

    if (field.type === 'select' || field.type === 'multiselect') {
      const multiple = field.type === 'multiselect';
      const selectedList: unknown[] = multiple
        ? Array.isArray(currentValue)
          ? currentValue
          : []
        : [currentValue];
      const expanded = expandedKey === field.key;
      const summary = multiple
        ? selectedList.length === 0
          ? 'None'
          : field.options
              .filter((opt) => selectedList.includes(opt.value))
              .map((opt) => opt.label)
              .join(', ')
        : field.options.find((opt) => opt.value === currentValue)?.label ??
          'Not set';

      return (
        <>
          <Pressable
            onPress={() => setExpandedKey(expanded ? null : field.key)}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            accessibilityLabel={`${field.label}, ${summary}`}
            style={{
              alignItems: 'center',
              flexDirection: 'row',
              gap: 10,
              minHeight: 60,
              paddingHorizontal: 14,
              paddingVertical: 10,
            }}>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: '#FFFFFF',
                  fontSize: 14,
                  fontWeight: '600',
                }}>
                {field.label}
              </Text>
              {field.description ? (
                <Text
                  style={{
                    color: '#9CA3AF',
                    fontSize: 12,
                    marginTop: 2,
                  }}>
                  {field.description}
                </Text>
              ) : null}
              <Text
                numberOfLines={1}
                style={{
                  color: primary,
                  fontSize: 12,
                  fontWeight: '600',
                  marginTop: 4,
                }}>
                {summary}
              </Text>
            </View>
            <MaterialCommunityIcons
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={20}
              color="#9CA3AF"
            />
          </Pressable>
          {expanded ? (
            <View style={{ gap: 2, paddingBottom: 8, paddingHorizontal: 6 }}>
              {field.options.map((opt) =>
                renderOptionRow(
                  opt,
                  selectedList.includes(opt.value),
                  multiple,
                  () => {
                    if (!multiple) {
                      handleChange(field.key, opt.value);
                      setExpandedKey(null);
                      return;
                    }
                    const list = selectedList as string[];
                    handleChange(
                      field.key,
                      list.includes(opt.value)
                        ? list.filter((v) => v !== opt.value)
                        : [...list, opt.value],
                    );
                  },
                ),
              )}
            </View>
          ) : null}
        </>
      );
    }

    if (field.type === 'number') {
      return (
        <View style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 }}>
          <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '600' }}>
            {field.label}
          </Text>
          {field.description ? (
            <Text style={{ color: '#9CA3AF', fontSize: 12, marginTop: 2 }}>
              {field.description}
            </Text>
          ) : null}
          <TextInput
            value={currentValue !== undefined ? String(currentValue) : ''}
            onChangeText={(text) => {
              const num = Number(text);
              handleChange(field.key, isNaN(num) ? undefined : num);
            }}
            keyboardType="numeric"
            selectionColor={primary}
            style={{
              backgroundColor: '#252530',
              borderRadius: 12,
              color: '#FFFFFF',
              fontSize: 14,
              height: 44,
              marginTop: 8,
              paddingHorizontal: 12,
            }}
          />
        </View>
      );
    }

    return (
      <View style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 }}>
        <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '600' }}>
          {field.label}
        </Text>
        {field.description ? (
          <Text style={{ color: '#9CA3AF', fontSize: 12, marginTop: 2 }}>
            {field.description}
          </Text>
        ) : null}
        <TextInput
          value={typeof currentValue === 'string' ? currentValue : ''}
          onChangeText={(text) => handleChange(field.key, text)}
          placeholder={field.placeholder}
          placeholderTextColor="#71717A"
          selectionColor={primary}
          multiline={true}
          style={{
            backgroundColor: '#252530',
            borderRadius: 12,
            color: '#FFFFFF',
            fontSize: 14,
            marginTop: 8,
            maxHeight: 100,
            minHeight: 44,
            paddingHorizontal: 12,
            paddingVertical: 10,
            textAlignVertical: 'top',
          }}
        />
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="none"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flex: 1,
          justifyContent: 'flex-end',
          paddingBottom: Platform.OS === 'android' ? keyboardHeight : 0,
        }}>
        <Animated.View
          style={{
            opacity: overlayOpacity,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            bottom: 0,
            left: 0,
            position: 'absolute',
            right: 0,
            top: 0,
          }}>
          <Pressable
            focusable={false}
            accessible={false}
            style={{ flex: 1 }}
            onPress={() => {
              if (keyboardHeight > 0) {
                Keyboard.dismiss();
              } else {
                onClose();
              }
            }}
          />
        </Animated.View>
        <Animated.View
          style={{
            transform: [{ translateY: sheetOffset }],
            backgroundColor: '#18181F',
            borderColor: '#2E2E3A',
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            maxHeight: sheetMaxHeight,
            paddingBottom: keyboardHeight > 0 ? 12 : insets.bottom + 12,
            paddingHorizontal: 16,
            paddingTop: 10,
          }}>
          <View
            style={{
              alignSelf: 'center',
              backgroundColor: '#3A3A48',
              borderRadius: 2,
              height: 4,
              marginBottom: 12,
              width: 30,
            }}
          />

          <View
            style={{
              alignItems: 'center',
              flexDirection: 'row',
              gap: 10,
              marginBottom: 14,
              paddingHorizontal: 4,
            }}>
            <View
              style={{
                height: 40,
                width: 40,
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                backgroundColor: '#252530',
                borderRadius: 12,
              }}>
              {provider.icon ? (
                <Image
                  source={{ uri: provider.icon }}
                  style={{ height: '100%', width: '100%' }}
                  resizeMode="cover"
                  resizeMethod="resize"
                />
              ) : (
                <MaterialCommunityIcons
                  name="cog-outline"
                  size={22}
                  color={primary}
                />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text
                numberOfLines={1}
                style={{
                  color: '#FFFFFF',
                  fontSize: 16,
                  fontWeight: '700',
                }}>
                {provider.display_name}
              </Text>
              <Text
                style={{ color: '#9CA3AF', fontSize: 12, marginTop: 1 }}>
                Provider settings
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close settings"
              style={{
                alignItems: 'center',
                backgroundColor: '#252530',
                borderRadius: 16,
                height: 32,
                justifyContent: 'center',
                width: 32,
              }}>
              <MaterialCommunityIcons
                name="close"
                size={18}
                color="#9CA3AF"
              />
            </Pressable>
          </View>

          {loading ? (
            <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 32 }}>
              <LoadingIndicator size={40} color={primary} />
              <Text
                style={{
                  color: '#9CA3AF',
                  fontSize: 13,
                  marginTop: 10,
                }}>
                Loading settings...
              </Text>
            </View>
          ) : fields.length === 0 ? (
            <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 28 }}>
              <MaterialCommunityIcons
                name="tune-vertical"
                size={36}
                color="#71717A"
              />
              <Text
                style={{
                  color: '#9CA3AF',
                  fontSize: 13,
                  marginTop: 8,
                }}>
                No configurable settings for this provider.
              </Text>
            </View>
          ) : (
            <ScrollView
              style={{ flexGrow: 0, maxHeight: listMaxHeight }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              <View style={{ gap: 8 }}>
                {fields.map((field) => (
                  <View
                    key={field.key}
                    style={{
                      backgroundColor: '#20202A',
                      borderRadius: 16,
                      overflow: 'hidden',
                    }}>
                    {renderField(field)}
                  </View>
                ))}
              </View>
            </ScrollView>
          )}

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              marginTop: 14,
            }}>
            <Pressable
              disabled={actionsDisabled}
              onPress={handleResetProvider}
              accessibilityRole="button"
              accessibilityLabel="Reset provider settings to default"
              style={{
                alignItems: 'center',
                borderColor: '#2E2E3A',
                borderRadius: 22,
                borderWidth: 1,
                height: 44,
                justifyContent: 'center',
                opacity: actionsDisabled ? 0.4 : 1,
                width: 44,
              }}>
              <MaterialCommunityIcons
                name="restore"
                size={20}
                color="#9CA3AF"
              />
            </Pressable>

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Cancel"
              style={{
                alignItems: 'center',
                borderColor: '#2E2E3A',
                borderRadius: 22,
                borderWidth: 1,
                flex: 1,
                height: 44,
                justifyContent: 'center',
              }}>
              <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '600' }}>
                Cancel
              </Text>
            </Pressable>

            <Pressable
              disabled={actionsDisabled}
              onPress={handleSave}
              accessibilityRole="button"
              accessibilityLabel="Save"
              style={{
                alignItems: 'center',
                backgroundColor: actionsDisabled ? '#252530' : primary,
                borderRadius: 22,
                flex: 1,
                height: 44,
                justifyContent: 'center',
                opacity: actionsDisabled ? 0.5 : 1,
              }}>
              <Text
                style={{
                  color: actionsDisabled ? '#9CA3AF' : '#08080F',
                  fontSize: 14,
                  fontWeight: '700',
                }}>
                Save
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
};