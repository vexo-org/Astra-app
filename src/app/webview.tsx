import { MaterialIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../lib/navigation/navigationRef';
import { useTheme } from '../context/AppContext';
import { isSafeExternalUrl } from '../lib/sandbox/urlGuard';
import { M3_TYPE, radii, spacing } from '../theme';

/**
 * provider's website here. Header has back / forward / open-in-browser / close,
 */
export default function WebviewScreen() {
  const { link } = (useRoute().params ?? {}) as { link?: string };
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors, accent } = useTheme();
  const insets = useSafeAreaInsets();
  const webRef = useRef<any>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);
  const [currentUrl, setCurrentUrl] = useState('');

  const safeLink = isSafeExternalUrl((link ?? '').trim()) ? (link ?? '').trim() : '';

  useEffect(() => {
    setCurrentUrl(safeLink);
  }, [safeLink]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canGoBack) return false;
      webRef.current?.goBack();
      return true;
    });
    return () => sub.remove();
  }, [canGoBack]);

  const openExternally = () => {
    if (!isSafeExternalUrl(currentUrl)) {
      ToastAndroid.show('Unsupported link', ToastAndroid.SHORT);
      return;
    }
    Linking.openURL(currentUrl).catch(() => {
      ToastAndroid.show('Failed to open browser', ToastAndroid.SHORT);
    });
  };

  const iconBtn = (
    label: string,
    icon: keyof typeof MaterialIcons.glyphMap,
    onPress: () => void,
    disabled = false,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconBtn,
        {
          backgroundColor: pressed ? colors.surfaceContainerHighest : 'transparent',
          opacity: disabled ? 0.35 : 1,
        },
      ]}>
      <MaterialIcons name={icon} size={24} color={colors.text} />
    </Pressable>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <StatusBar style="light" />
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.surfaceContainer,
            borderBottomColor: colors.border,
          },
        ]}>
        <Text style={[M3_TYPE.titleLarge, styles.headerTitle, { color: colors.text }]}>
          Web
        </Text>
        <View style={styles.headerActions}>
          {iconBtn('Go back', 'arrow-back', () => webRef.current?.goBack(), !canGoBack)}
          {iconBtn('Go forward', 'arrow-forward', () => webRef.current?.goForward(), !canGoForward)}
          {iconBtn('Open in browser', 'open-in-new', openExternally)}
          {iconBtn('Close web view', 'close', () => navigation.goBack())}
        </View>
      </View>

      {safeLink ? (
        <WebView
          ref={webRef}
          domStorageEnabled
          javaScriptEnabled
          thirdPartyCookiesEnabled
          sharedCookiesEnabled
          setSupportMultipleWindows={false}
          onNavigationStateChange={(state: any) => {
            setCanGoBack(state.canGoBack);
            setCanGoForward(state.canGoForward);
            if (isSafeExternalUrl(state.url)) {
              setCurrentUrl(state.url);
            }
          }}
          onShouldStartLoadWithRequest={(request: any) =>
            request.url === 'about:blank' || isSafeExternalUrl(request.url)
          }
          source={{ uri: safeLink }}
          style={{ flex: 1, backgroundColor: colors.background }}
        />
      ) : (
        <View style={styles.center}>
          <Text style={[M3_TYPE.bodyLarge, { color: colors.textMuted }]}>Unsupported link</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
  },
  headerTitle: { fontWeight: '800' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
