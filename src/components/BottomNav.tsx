import { memo, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View, findNodeHandle } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/AppContext';
import { isTV } from '../lib/tv/constants';
import { TVFocusable } from './tv';
import {
  tvNavigationStore,
  useRailFocusHandle,
} from '../lib/zustand/tvNavigationStore';
import {
  AnimatedTabIcon,
  type AnimatedTabIconName,
} from './navigation/AnimatedTabIcon';

type TabKey = 'index' | 'search' | 'library' | 'downloads' | 'settings';

type Item = {
  key: TabKey;
  label: string;
  icon: AnimatedTabIconName;
  href: string;
  route: string;
};

const ITEMS: Item[] = [
  { key: 'index', label: 'Home', icon: 'home', href: '/', route: 'HomeStack' },
  { key: 'search', label: 'Search', icon: 'search', href: '/search', route: 'SearchStack' },
  { key: 'library', label: 'Library', icon: 'watchlist', href: '/library', route: 'WatchListStack' },
  { key: 'downloads', label: 'Downloads', icon: 'download', href: '/downloads', route: 'DownloadsStack' },
  { key: 'settings', label: 'Settings', icon: 'settings', href: '/settings', route: 'SettingsStack' },
];

const KEY_FOR_ROUTE: Record<string, TabKey> = {
  HomeStack: 'index',
  SearchStack: 'search',
  WatchListStack: 'library',
  DownloadsStack: 'downloads',
  SettingsStack: 'settings',
};

export const NavButton = memo(function NavButton({
  item,
  focused,
  pillColor,
  activeColor,
  inactiveColor,
  labelActiveColor,
  onPress,
}: {
  item: Item;
  focused: boolean;
  pillColor: string;
  activeColor: string;
  inactiveColor: string;
  labelActiveColor: string;
  onPress: () => void;
}) {
  const press = useSharedValue(1);
  const tabRef = useRef<View>(null);
  const [tabHandle, setTabHandle] = useState<number | null>(null);
  const railFocusHandle = useRailFocusHandle();

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: press.value }],
  }));

  return (
    <TVFocusable
      ref={tabRef}
      onLayout={() => {
        if (isTV && tabRef.current) {
          setTabHandle(findNodeHandle(tabRef.current) as any);
        }
      }}
      registerScreenFocus={false}
      nextFocusLeft={isTV ? (tabHandle ?? undefined) : undefined}
      nextFocusRight={isTV ? (railFocusHandle ?? undefined) : undefined}
      accessibilityRole="button"
      accessibilityState={focused ? { selected: true } : {}}
      accessibilityLabel={item.label}
      hasTVPreferredFocus={isTV && item.key === 'index'}
      borderRadius={16}
      focusBorderColor={activeColor}
      onPressIn={() => {
        press.value = withTiming(0.82, { duration: 90 });
      }}
      onPressOut={() => {
        press.value = withTiming(1, { duration: 140 });
      }}
      onPress={onPress}
      style={[styles.item, isTV && styles.itemRail]}>
      <Animated.View
        style={[
          styles.pill,
          { backgroundColor: focused ? pillColor : 'transparent' },
          iconStyle,
        ]}>
        <AnimatedTabIcon
          name={item.icon}
          active={focused}
          color={focused ? activeColor : inactiveColor}
          size={24}
        />
      </Animated.View>
      <Text
        numberOfLines={1}
        style={[
          styles.label,
          { color: focused ? labelActiveColor : inactiveColor, fontWeight: focused ? '600' : '400' },
        ]}>
        {item.label}
      </Text>
    </TVFocusable>
  );
});

export function BottomNav({ state, navigation }: BottomTabBarProps) {
  const { colors, accent } = useTheme();
  const insets = useSafeAreaInsets();

  useEffect(() => () => {}, []);

  const focusedKey = KEY_FOR_ROUTE[state.routes[state.index]?.name] ?? 'index';

  // TV: keep the navigation store's active tab in sync (D-pad right target).
  useEffect(() => {
    if (isTV) tvNavigationStore.setActiveTabKey(focusedKey);
  }, [focusedKey]);

  // Vega parity: switch tabs directly via the tab navigator (no URL shim /
  // nested self-navigation roundtrip) for an instant, native tab switch.
  const handlePress = (item: Item) => {
    navigation.navigate(item.route as never);
  };

  // TV: left navigation rail (vertical, full height) — mirrors Vega.
  if (isTV) {
    return (
      <View
        style={[
          styles.rail,
          {
            backgroundColor: colors.surfaceContainerHigh,
            paddingTop: Math.max(insets.top, 16),
            paddingBottom: Math.max(insets.bottom, 12),
            paddingLeft: insets.left,
          },
        ]}>
        {ITEMS.map((item) => (
          <NavButton
            key={item.key}
            item={item}
            focused={focusedKey === item.key}
            pillColor={accent.soft}
            activeColor={accent.color}
            inactiveColor={colors.textMuted}
            labelActiveColor={accent.color}
            onPress={() => handlePress(item)}
          />
        ))}
      </View>
    );
  }

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surfaceContainerHigh,
          paddingBottom: Platform.OS === 'ios' ? 28 : 10,
          height: (Platform.OS === 'ios' ? 88 : 72) + (Platform.OS === 'android' ? insets.bottom : 0),
        },
      ]}>
      {ITEMS.map((item) => (
        <NavButton
          key={item.key}
          item={item}
          focused={focusedKey === item.key}
          pillColor={accent.soft}
          activeColor={accent.color}
          inactiveColor={colors.textMuted}
          labelActiveColor={accent.color}
          onPress={() => handlePress(item)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    paddingTop: 6,
    paddingLeft: 4,
    paddingRight: 4,
  },
  rail: {
    width: 96,
    height: '100%',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    paddingRight: 4,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: 'rgba(255,255,255,0.08)',
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 58,
    minWidth: 48,
  },
  itemRail: {
    flex: undefined,
    width: 88,
    height: 72,
    marginVertical: 4,
  },
  pill: {
    alignItems: 'center',
    borderRadius: 16,
    height: 34,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 58,
  },
  label: {
    fontSize: 11,
    marginTop: 4,
    textAlign: 'center',
  },
});