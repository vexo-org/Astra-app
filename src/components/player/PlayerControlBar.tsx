import { MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { memo } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { TVFocusable } from '../tv';
import {
  PLAYER_CONTROL_COLOR,
  type PlayerControlAppearance,
} from '../../lib/player/controlStyle';
import { topControlPillStyle } from '../../lib/player/topControlPillStyle';
import type {
  PlayerControlId,
  PlayerControlMeta,
} from '../../lib/player/controlLayout';

export interface PlayerControlBarProps {
  ids: PlayerControlId[];
  controls: PlayerControlMeta[];
  appearance: PlayerControlAppearance;
  scale: number;
  top?: boolean;
  activeControlIds?: PlayerControlId[];
  badges?: Partial<Record<PlayerControlId, string>>;
  onControlPress: (control: PlayerControlId) => void;
  onTVFocus?: (control: PlayerControlId) => void;
  focusedControlId?: PlayerControlId | null;
  style?: StyleProp<ViewStyle>;
}

export const PlayerControlBar = memo(function PlayerControlBar({
  ids,
  controls,
  appearance,
  scale,
  top = false,
  activeControlIds,
  badges,
  onControlPress,
  onTVFocus,
  focusedControlId,
  style,
}: PlayerControlBarProps) {
  const validIds = ids.filter((id) => controls.some((c) => c.id === id));
  if (validIds.length === 0) {
    return null;
  }

  const controlMap = new Map(controls.map((c) => [c.id, c]));

  return (
    <View
      style={[
        styles.pillContainer,
        top ? styles.topPillContainer : styles.bottomPillContainer,
        { opacity: appearance.backgroundOpacity > 0 ? 1 : 0.92 },
        style,
      ]}>
      {validIds.map((id) => {
        const meta = controlMap.get(id);
        if (!meta) return null;
        const isActive = activeControlIds?.includes(id) ?? false;
        const badge = badges?.[id];
        const iconColor = isActive ? '#FFFFFF' : PLAYER_CONTROL_COLOR;
        const labelColor = isActive ? '#FFFFFF' : 'rgba(255,255,255,0.65)';
        const showLabel = !top && appearance.labels !== 'hidden';
        const labelText =
          appearance.labels === 'short' ? meta.shortLabel : meta.label;

        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={meta.label}
            onPress={() => onControlPress(id)}
            onFocus={() => onTVFocus?.(id)}
            style={({ pressed }) => [
              styles.controlHitbox,
              top && [topControlPillStyle(scale), styles.topHitbox],
              !top && {
                minHeight: Math.max(44, 44 * scale),
                paddingHorizontal: showLabel ? 7 * scale : 6 * scale,
                paddingVertical: 5 * scale,
                borderRadius: 10 * scale,
              },
              (pressed || focusedControlId === id) && {
                opacity: pressed ? 0.65 : 1,
                backgroundColor: pressed
                  ? 'rgba(255,255,255,0.16)'
                  : isActive
                    ? 'rgba(255,255,255,0.12)'
                    : 'transparent',
              },
            ]}>
            <TVFocusable
              hasTVPreferredFocus={focusedControlId === id}
              style={[styles.tvFocusableWrapper, top && styles.topTvFocusable]}>
              <View style={styles.iconBadgeContainer}>
                {id === 'audio' && (
                  <MaterialCommunityIcons
                    name="music-note-outline"
                    size={top ? 20 * scale : 21 * scale}
                    color={iconColor}
                  />
                )}
                {id === 'subtitle' && (
                  <MaterialCommunityIcons
                    name="subtitles-outline"
                    size={top ? 20 * scale : 21 * scale}
                    color={iconColor}
                  />
                )}
                {id === 'speed' && (
                  <MaterialCommunityIcons
                    name="play-speed"
                    size={top ? 20 * scale : 21 * scale}
                    color={iconColor}
                  />
                )}
                {id === 'pip' && (
                  <MaterialCommunityIcons
                    name="picture-in-picture-top-right-outline"
                    size={top ? 20 * scale : 21 * scale}
                    color={iconColor}
                  />
                )}
                {id === 'server' && (
                  <MaterialCommunityIcons
                    name="server-outline"
                    size={top ? 20 * scale : 21 * scale}
                    color={iconColor}
                  />
                )}
                {id === 'resize' && (
                  <MaterialCommunityIcons
                    name="fit-to-screen-outline"
                    size={top ? 20 * scale : 21 * scale}
                    color={iconColor}
                  />
                )}
                {id === 'episodes' && (
                  <MaterialCommunityIcons
                    name="format-list-numbered"
                    size={top ? 20 * scale : 21 * scale}
                    color={iconColor}
                  />
                )}
                {id === 'next' && (
                  <MaterialCommunityIcons
                    name="skip-next-outline"
                    size={top ? 20 * scale : 21 * scale}
                    color={iconColor}
                  />
                )}
                {id === 'sleep' && (
                  <MaterialCommunityIcons
                    name="weather-night"
                    size={top ? 20 * scale : 21 * scale}
                    color={iconColor}
                  />
                )}
                {id === 'lock' && (
                  <MaterialCommunityIcons
                    name="lock-outline"
                    size={top ? 20 * scale : 21 * scale}
                    color={iconColor}
                  />
                )}
                {id === 'cast' && (
                  <MaterialIcons
                    name="cast"
                    size={top ? 20 * scale : 21 * scale}
                    color={iconColor}
                  />
                )}
                {id === 'decoder' && (
                  <MaterialCommunityIcons
                    name="chip"
                    size={top ? 20 * scale : 21 * scale}
                    color={iconColor}
                  />
                )}
                {id === 'settings' && (
                  <MaterialCommunityIcons
                    name="cog-outline"
                    size={top ? 20 * scale : 21 * scale}
                    color={iconColor}
                  />
                )}

                {!top && badge ? (
                  <View style={styles.badgeContainer} pointerEvents="none">
                    <Text style={[styles.badgeText, { fontSize: 8 * scale }]}>
                      {badge}
                    </Text>
                  </View>
                ) : null}
              </View>

              {showLabel ? (
                <Text
                  numberOfLines={1}
                  style={[
                    styles.controlLabel,
                    {
                      fontSize: 10 * scale,
                      color: labelColor,
                      marginTop: 2 * scale,
                    },
                  ]}>
                  {labelText}
                </Text>
              ) : null}
            </TVFocusable>
          </Pressable>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  pillContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  topPillContainer: {
    backgroundColor: 'rgba(0,0,0,0.48)',
    borderRadius: 22,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 4,
  },
  bottomPillContainer: {
    backgroundColor: 'rgba(0,0,0,0.58)',
    borderRadius: 24,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 2,
  },
  controlHitbox: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  topHitbox: {
    width: 36,
    height: 36,
  },
  tvFocusableWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTvFocusable: {
    borderWidth: 0,
  },
  iconBadgeContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeContainer: {
    position: 'absolute',
    bottom: -2,
    right: -6,
    backgroundColor: 'rgba(15,15,18,0.92)',
    borderRadius: 3,
    paddingHorizontal: 2,
    minWidth: 10,
    alignItems: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontWeight: '700',
    lineHeight: 10,
  },
  controlLabel: {
    fontWeight: '600',
    includeFontPadding: false,
  },
});