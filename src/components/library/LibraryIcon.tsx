import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React from 'react';
import { Text, View } from 'react-native';
import { isLibraryIconKey, LIBRARY_ICONS } from '../../lib/library/libraryIcons';
import { useTheme } from '../../context/AppContext';
import { readableOnColor } from '../../theme/seeds';

interface LibraryIconProps {
  icon: string;
  color?: string;
  size?: number;
  tile?: boolean;
  glyphColor?: string;
}

const LibraryIcon = ({ icon, color, size = 20, tile = false, glyphColor }: LibraryIconProps) => {
  const { colors } = useTheme();
  const background = color || colors.primary || '#3B82F6';
  const foreground = tile
    ? color
      ? readableOnColor(color)
      : colors.onPrimaryContainer || colors.text
    : glyphColor || color || colors.text;

  const glyph = isLibraryIconKey(icon) ? (
    <MaterialCommunityIcons name={LIBRARY_ICONS[icon]} size={size} color={foreground} />
  ) : (
    <Text style={{ fontSize: size * 0.9, lineHeight: size * 1.15 }}>{icon}</Text>
  );

  if (!tile) return glyph;
  const tileSize = Math.round(size * 1.8);
  return (
    <View
      style={{
        alignItems: 'center',
        backgroundColor: background,
        borderRadius: Math.round(tileSize * 0.32),
        height: tileSize,
        justifyContent: 'center',
        width: tileSize,
      }}>
      {glyph}
    </View>
  );
};

export default LibraryIcon;