import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/AppContext';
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
};

const ITEMS: Item[] = [
  { key: 'index', label: 'Home', icon: 'home', href: '/' },
  { key: 'search', label: 'Search', icon: 'search', href: '/search' },
  { key: 'library', label: 'Library', icon: 'watchlist', href: '/library' },
  { key: 'downloads', label: 'Downloads', icon: 'download', href: '/downloads' },
  { key: 'settings', label: 'Settings', icon: 'settings', href: '/settings' },
];

export function NavButton({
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

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: press.value }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={focused ? { selected: true } : {}}
      accessibilityLabel={item.label}
      onPressIn={() => {
        press.value = withTiming(0.82, { duration: 90 });
      }}
      onPressOut={() => {
        press.value = withTiming(1, { duration: 140 });
      }}
      onPress={onPress}
      style={styles.item}>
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
    </Pressable>
  );
}

export function BottomNav({ active = 'index' }: { active?: TabKey }) {
  const { colors, accent } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [pressedKey, setPressedKey] = useState<TabKey | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const handlePress = (item: Item) => {
    if (timer.current) clearTimeout(timer.current);
    setPressedKey(item.key);
    router.navigate(item.href as any);
    timer.current = setTimeout(() => setPressedKey(null), 400);
  };

  const focusedKey = pressedKey ?? active;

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
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 58,
    minWidth: 48,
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