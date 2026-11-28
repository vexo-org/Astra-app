import { memo, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ParsedExternalSubtitle } from '../../lib/player/subtitles';
import type { SubtitleQuickStyle } from './PlayerSubtitleStyleEditor';

interface PlayerSubtitleOverlayProps {
  currentTime: number;
  subtitleDelayMs: number;
  subtitleStyle: SubtitleQuickStyle;
  externalSubtitle: ParsedExternalSubtitle | null;
}

export const PlayerSubtitleOverlay = memo(
  function PlayerSubtitleOverlay({
    currentTime,
    subtitleDelayMs,
    subtitleStyle,
    externalSubtitle,
  }: PlayerSubtitleOverlayProps) {
    const activeText = useMemo(() => {
      if (!externalSubtitle || externalSubtitle.cues.length === 0) return null;
      const adjustedTime = currentTime + subtitleDelayMs / 1000;
      const cue = externalSubtitle.cues.find(
        (c) => adjustedTime >= c.start && adjustedTime <= c.end,
      );
      return cue?.text ?? null;
    }, [externalSubtitle, currentTime, subtitleDelayMs]);

    if (!activeText) return null;

    const { fontSize, textColor, textOpacity, opacity, paddingBottom, textShadow } =
      subtitleStyle;
    const rgb = hexToRgb(textColor);

    return (
      <View
        pointerEvents="none"
        style={[styles.container, { paddingBottom: paddingBottom + 16 }]}>
        <Text
          style={[
            styles.subtitleText,
            {
              fontSize,
              color: `rgba(${rgb}, ${textOpacity})`,
              backgroundColor: `rgba(0, 0, 0, ${opacity})`,
              textShadowColor: textShadow ? '#000000' : 'transparent',
              textShadowRadius: textShadow ? 3 : 0,
              textShadowOffset: { width: 0, height: 1 },
            },
          ]}>
          {activeText}
        </Text>
      </View>
    );
  },
);

function hexToRgb(hex: string): string {
  const normalized = hex.replace('#', '');
  if (normalized.length === 6) {
    const r = parseInt(normalized.slice(0, 2), 16);
    const g = parseInt(normalized.slice(2, 4), 16);
    const b = parseInt(normalized.slice(4, 6), 16);
    return `${r}, ${g}, ${b}`;
  }
  return '255, 255, 255';
}

const absoluteFill = {
  position: 'absolute' as const,
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
};

const styles = StyleSheet.create({
  container: {
    ...absoluteFill,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 28,
    zIndex: 25,
  },
  subtitleText: {
    textAlign: 'center',
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    overflow: 'hidden',
  },
});