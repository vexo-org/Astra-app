import Slider from '@react-native-community/slider';
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { radii } from '../../theme';

export interface SubtitleQuickStyle {
  fontSize: number;
  textColor: string;
  textOpacity: number;
  opacity: number;
  paddingBottom: number;
  textShadow: boolean;
  fontFamily: string;
  edgeType: 'outline' | 'dropShadow' | 'raised' | 'depressed' | 'none';
  edgeColor: string;
  outlineWidth: number;
}

export const DEFAULT_SUBTITLE_QUICK_STYLE: SubtitleQuickStyle = {
  fontSize: 16,
  textColor: '#FFFFFF',
  textOpacity: 1,
  opacity: 0.75,
  paddingBottom: 12,
  textShadow: true,
  fontFamily: 'default',
  edgeType: 'outline',
  edgeColor: '#000000',
  outlineWidth: 2,
};

export const FONT_FAMILY_MAP: Record<string, string | undefined> = {
  default: undefined,
  'sans-serif': 'sans-serif',
  serif: 'serif',
  monospace: 'monospace',
  casual: 'sans-serif-condensed',
  cursive: 'cursive',
};

export function edgeShadowStyle(style: Pick<SubtitleQuickStyle, 'edgeType' | 'edgeColor' | 'outlineWidth' | 'textShadow'>) {
  const { edgeType, edgeColor, outlineWidth, textShadow } = style;
  if (edgeType === 'none' && !textShadow) {
    return { textShadowColor: 'transparent', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 0 };
  }
  if (edgeType === 'dropShadow') {
    return { textShadowColor: edgeColor, textShadowOffset: { width: outlineWidth * 1.8, height: outlineWidth * 2.2 }, textShadowRadius: outlineWidth * 2.5 };
  }
  if (edgeType === 'raised') {
    return { textShadowColor: edgeColor, textShadowOffset: { width: outlineWidth * 1.2, height: outlineWidth * 1.5 }, textShadowRadius: outlineWidth * 1.2 };
  }
  if (edgeType === 'depressed') {
    return { textShadowColor: edgeColor, textShadowOffset: { width: -outlineWidth * 1.2, height: -outlineWidth * 1.2 }, textShadowRadius: outlineWidth * 1.2 };
  }
  // outline (default) / legacy textShadow
  return { textShadowColor: edgeColor, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: outlineWidth * 3.5 };
}

const TEXT_COLORS = ['#FFFFFF', '#FFFF00', '#00FFFF', '#00FF00', '#FF00FF', '#FFD700'];

interface PlayerSubtitleStyleEditorProps {
  value: SubtitleQuickStyle;
  accentColor: string;
  onChange: (value: SubtitleQuickStyle) => void;
}

export const PlayerSubtitleStyleEditor = memo(
  function PlayerSubtitleStyleEditor({ value, accentColor, onChange }: PlayerSubtitleStyleEditorProps) {
    const update = <K extends keyof SubtitleQuickStyle>(key: K, val: SubtitleQuickStyle[K]) => {
      onChange({ ...value, [key]: val });
    };

    return (
      <View style={styles.container}>
        <Text style={styles.helperText}>
          Changes apply automatically to this video and future playback.
        </Text>

        <View
          style={[
            styles.previewBox,
            {
              paddingBottom: Math.min(value.paddingBottom + 8, 60),
            },
          ]}>
          <Text
            style={[
              styles.previewText,
              {
                fontSize: value.fontSize,
                color: `rgba(${hexToRgb(value.textColor)}, ${value.textOpacity})`,
                backgroundColor: `rgba(0, 0, 0, ${value.opacity})`,
                fontFamily: FONT_FAMILY_MAP[value.fontFamily] || undefined,
                ...edgeShadowStyle(value),
              },
            ]}>
            Subtitle preview
          </Text>
        </View>

        <View style={styles.sliderGroup}>
          <View style={styles.sliderLabelRow}>
            <Text style={styles.sliderLabel}>Font size</Text>
            <Text style={[styles.sliderValue, { color: accentColor }]}>
              {Math.round(value.fontSize)} SP
            </Text>
          </View>
          <Slider
            style={styles.slider}
            minimumValue={10}
            maximumValue={32}
            step={1}
            value={value.fontSize}
            minimumTrackTintColor={accentColor}
            maximumTrackTintColor="#333333"
            thumbTintColor={accentColor}
            onValueChange={(v) => update('fontSize', v)}
          />
        </View>

        <View style={styles.sliderGroup}>
          <View style={styles.sliderLabelRow}>
            <Text style={styles.sliderLabel}>Text opacity</Text>
            <Text style={[styles.sliderValue, { color: accentColor }]}>
              {Math.round(value.textOpacity * 100)}%
            </Text>
          </View>
          <Slider
            style={styles.slider}
            minimumValue={0.2}
            maximumValue={1}
            step={0.05}
            value={value.textOpacity}
            minimumTrackTintColor={accentColor}
            maximumTrackTintColor="#333333"
            thumbTintColor={accentColor}
            onValueChange={(v) => update('textOpacity', v)}
          />
        </View>

        <View style={styles.sliderGroup}>
          <View style={styles.sliderLabelRow}>
            <Text style={styles.sliderLabel}>Background opacity</Text>
            <Text style={[styles.sliderValue, { color: accentColor }]}>
              {Math.round(value.opacity * 100)}%
            </Text>
          </View>
          <Slider
            style={styles.slider}
            minimumValue={0}
            maximumValue={1}
            step={0.05}
            value={value.opacity}
            minimumTrackTintColor={accentColor}
            maximumTrackTintColor="#333333"
            thumbTintColor={accentColor}
            onValueChange={(v) => update('opacity', v)}
          />
        </View>

        <View style={styles.sliderGroup}>
          <View style={styles.sliderLabelRow}>
            <Text style={styles.sliderLabel}>Bottom elevation</Text>
            <Text style={[styles.sliderValue, { color: accentColor }]}>
              {Math.round(value.paddingBottom)} dp
            </Text>
          </View>
          <Slider
            style={styles.slider}
            minimumValue={0}
            maximumValue={80}
            step={1}
            value={value.paddingBottom}
            minimumTrackTintColor={accentColor}
            maximumTrackTintColor="#333333"
            thumbTintColor={accentColor}
            onValueChange={(v) => update('paddingBottom', v)}
          />
        </View>

        <View style={styles.colorRow}>
          <Text style={styles.sliderLabel}>Text color</Text>
          <View style={styles.colorSwatches}>
            {TEXT_COLORS.map((c) => {
              const active = value.textColor.toUpperCase() === c.toUpperCase();
              return (
                <Text
                  key={c}
                  onPress={() => update('textColor', c)}
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: c,
                      borderColor: active ? accentColor : 'transparent',
                      borderWidth: active ? 2.5 : 1,
                    },
                  ]}>
                  {active ? '✓' : ''}
                </Text>
              );
            })}
          </View>
        </View>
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

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 10,
  },
  helperText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    textAlign: 'center',
  },
  previewBox: {
    height: 110,
    borderRadius: radii.md,
    backgroundColor: '#141414',
    justifyContent: 'flex-end',
    alignItems: 'center',
    overflow: 'hidden',
  },
  previewText: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    fontWeight: '700',
  },
  sliderGroup: {
    gap: 2,
  },
  sliderLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sliderLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontWeight: '600',
  },
  sliderValue: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  slider: {
    height: 24,
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  colorSwatches: {
    flexDirection: 'row',
    gap: 8,
  },
  swatch: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    color: '#000000',
    fontSize: 14,
    fontWeight: '900',
    overflow: 'hidden',
  },
});