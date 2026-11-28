import { MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radii } from '../../theme';

export interface PlayerMenuRowProps {
  title: string;
  detail?: string;
  quality?: string;
  tags?: string[];
  selected?: boolean;
  accentColor: string;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap | keyof typeof MaterialIcons.glyphMap;
  iconSet?: 'material-community' | 'material';
  hasTVPreferredFocus?: boolean;
  onTVFocus?: () => void;
  onPress: () => void;
}

export const PlayerMenuRow = memo(
  function PlayerMenuRow({
    title,
    detail,
    quality,
    tags,
    selected = false,
    accentColor,
    icon,
    iconSet,
    hasTVPreferredFocus = false,
    onTVFocus,
    onPress,
  }: PlayerMenuRowProps) {
    const [tvFocused, setTvFocused] = useState(false);
    const allTags = [
      ...(quality && quality.trim() ? [quality.trim()] : []),
      ...(tags || []).filter(
        (t) => !quality || t.toLowerCase().trim() !== quality.toLowerCase().trim(),
      ),
    ];

    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected }}
        focusable
        hasTVPreferredFocus={hasTVPreferredFocus}
        onFocus={() => {
          setTvFocused(true);
          onTVFocus?.();
        }}
        onBlur={() => setTvFocused(false)}
        onPress={onPress}
        style={[
          styles.row,
          {
            backgroundColor: selected
              ? 'rgba(255,255,255,0.11)'
              : tvFocused
                ? 'rgba(255,255,255,0.08)'
                : 'rgba(255,255,255,0.045)',
            borderColor: selected
              ? '#FFFFFF'
              : tvFocused
                ? accentColor
                : 'rgba(255,255,255,0.07)',
            borderWidth: tvFocused && !selected ? 2 : 1,
          },
        ]}>
        {icon ? (
          iconSet === 'material' ? (
            <MaterialIcons
              name={icon as keyof typeof MaterialIcons.glyphMap}
              size={21}
              color={selected ? '#FFFFFF' : 'rgba(255,255,255,0.78)'}
              style={styles.rowIcon}
            />
          ) : (
            <MaterialCommunityIcons
              name={icon as keyof typeof MaterialCommunityIcons.glyphMap}
              size={21}
              color={selected ? '#FFFFFF' : 'rgba(255,255,255,0.78)'}
              style={styles.rowIcon}
            />
          )
        ) : null}
        <View style={styles.rowTextContainer}>
          <Text numberOfLines={1} style={styles.rowTitle}>
            {title}
          </Text>
          {allTags.length > 0 ? (
            <View style={styles.tagRow}>
              {allTags.map((tag, idx) => (
                <View key={`${tag}_${idx}`} style={styles.tagPill}>
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {detail ? (
            <Text numberOfLines={1} style={styles.rowDetail}>
              {detail}
            </Text>
          ) : null}
        </View>
        {selected ? (
          <MaterialCommunityIcons
            name="check-circle"
            size={22}
            color="#FFFFFF"
            style={styles.rowCheck}
          />
        ) : null}
      </Pressable>
    );
  },
);

const styles = StyleSheet.create({
  row: {
    marginHorizontal: 4,
    marginVertical: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  rowIcon: {
    marginRight: 12,
  },
  rowTextContainer: {
    flex: 1,
  },
  rowTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  tagPill: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  tagText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  rowDetail: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 12,
    marginTop: 2,
  },
  rowCheck: {
    marginLeft: 12,
  },
});