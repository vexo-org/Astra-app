import {
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/AppContext';
import { AnimatedTabIcon, type AnimatedTabIconName } from './AnimatedTabIcon';

const TAB_ICONS: Record<string, AnimatedTabIconName> = {
  index: 'home',
  search: 'search',
  library: 'watchlist',
  downloads: 'download',
  settings: 'settings',
};

type Route = { key: string; name: string; params?: object };
type Descriptor = { options: { tabBarLabel?: unknown; title?: unknown; tabBarAccessibilityLabel?: string } };
type TabBarProps = {
  state: { index: number; routes: Route[] };
  descriptors: Record<string, Descriptor>;
  emitter: {
    emit: (e: { type: 'tabPress'; target: string; canPreventDefault: true }) => { defaultPrevented: boolean };
  };
  navigateToTab: (routeKey: string) => void;
};

export function StreamingTabBar({ state, descriptors, emitter, navigateToTab }: TabBarProps) {
  const { colors, accent } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isNavigationRail = Math.min(windowWidth, windowHeight) >= 600;
  const showLabels = true;
  const bottomBarPadding = Math.max(insets.bottom, 8);
  const activeRouteName = state.routes[state.index]?.name;
  // Detail/search screens live inside the tab navigator (so the tab bar stays
  // fixed) but are not tabs themselves; map them to their parent tab.
  const focusedTabName =
    activeRouteName === 'search-results'
      ? 'search'
      : activeRouteName === 'details'
        ? 'index'
        : activeRouteName;
  const visibleRoutes = state.routes.filter((route) => TAB_ICONS[route.name]);

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: colors.surfaceContainerHigh },
        isNavigationRail
          ? {
              borderRightColor: colors.border,
              borderRightWidth: StyleSheet.hairlineWidth,
              height: '100%',
              paddingBottom: Math.max(insets.bottom, 12),
              paddingLeft: insets.left,
              paddingTop: Math.max(insets.top, 16),
              width: 96 + insets.left,
            }
          : {
              paddingBottom: bottomBarPadding,
              paddingTop: 6,
            },
      ]}>
      <View
        style={[
          styles.row,
          isNavigationRail
            ? { alignItems: 'center', flex: 1, flexDirection: 'column', gap: 8 }
            : { flexDirection: 'row', height: showLabels ? 58 : 42 },
        ]}>
        {visibleRoutes.map((route) => {
          const descriptor = descriptors[route.key];
          const focused = route.name === focusedTabName;
          const label =
            typeof descriptor.options.tabBarLabel === 'string'
              ? descriptor.options.tabBarLabel
              : typeof descriptor.options.title === 'string'
                ? descriptor.options.title
                : route.name;
          const icon = TAB_ICONS[route.name] ?? 'home';

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              accessibilityLabel={descriptor.options.tabBarAccessibilityLabel}
              activeOpacity={0.85}
              onLongPress={() =>
                emitter.emit({ type: 'tabLongPress', target: route.key } as any)
              }
              onPress={onPress}
              style={[
                styles.button,
                isNavigationRail
                  ? { height: showLabels ? 72 : 56, width: 88 }
                  : { flex: 1, height: showLabels ? 58 : 42 },
              ]}>
              <View
                pointerEvents="none"
                style={[
                  styles.pill,
                  { backgroundColor: focused ? accent.soft : 'transparent' },
                ]}>
                <AnimatedTabIcon
                  name={icon}
                  active={focused}
                  color={focused ? accent.color : colors.textMuted}
                  size={24}
                />
              </View>
              {showLabels ? (
                <Text
                  numberOfLines={1}
                  style={[
                    styles.label,
                    {
                      color: focused ? accent.color : colors.textMuted,
                      fontWeight: focused ? '600' : '400',
                    },
                  ]}>
                  {label}
                </Text>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingLeft: 4,
    paddingRight: 4,
  },
  row: {},
  button: {
    alignItems: 'center',
    justifyContent: 'center',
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
    fontSize: 12,
    letterSpacing: 0.1,
    marginTop: 4,
    textAlign: 'center',
  },
});