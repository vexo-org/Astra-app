import { MaterialCommunityIcons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { memo, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export const PLAYBACK_SPEED_MIN = 0.25;
export const PLAYBACK_SPEED_MAX = 2;
export const PLAYBACK_SPEED_STEP = 0.05;

export const PLAYBACK_SPEED_PRESETS = [
  0.25, 0.5, 0.75, 1, 1.25, 1.35, 1.5, 1.75, 2,
];

const snapSpeed = (speed: number): number =>
  Number(
    Math.max(
      PLAYBACK_SPEED_MIN,
      Math.min(
        PLAYBACK_SPEED_MAX,
        Math.round(speed / PLAYBACK_SPEED_STEP) * PLAYBACK_SPEED_STEP,
      ),
    ).toFixed(2),
  );

interface PlayerSpeedControlProps {
  value: number;
  accentColor: string;
  onChange: (speed: number) => void;
  onTVFocus?: () => void;
}

export const PlayerSpeedControl = memo(
  function PlayerSpeedControl({
    value,
    onChange,
    onTVFocus,
  }: PlayerSpeedControlProps) {
    const [draft, setDraft] = useState(value);
    const draftRef = useRef(value);

    useEffect(() => {
      draftRef.current = value;
      setDraft(value);
    }, [value]);

    const preview = (speed: number) => {
      const next = snapSpeed(speed);
      draftRef.current = next;
      setDraft(next);
    };

    const select = (speed: number) => {
      const next = snapSpeed(speed);
      preview(next);
      onChange(next);
      onTVFocus?.();
    };

    return (
      <View style={styles.container}>
        <Text style={styles.title}>Playback speed</Text>
        <Text style={styles.value}>{draft.toFixed(2)}x</Text>

        <View style={styles.sliderRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Decrease playback speed"
            onPress={() => select(draftRef.current - PLAYBACK_SPEED_STEP)}
            style={styles.roundBtn}>
            <MaterialCommunityIcons
              name="minus"
              size={22}
              color={draft <= PLAYBACK_SPEED_MIN ? '#777' : '#FFF'}
            />
          </Pressable>

          <View style={styles.sliderWrapper}>
            <Slider
              style={styles.slider}
              minimumValue={PLAYBACK_SPEED_MIN}
              maximumValue={PLAYBACK_SPEED_MAX}
              step={PLAYBACK_SPEED_STEP}
              value={draft}
              minimumTrackTintColor="#FFFFFF"
              maximumTrackTintColor="#555555"
              thumbTintColor="#FFFFFF"
              onValueChange={preview}
              onSlidingComplete={(val) => {
                draftRef.current = val;
                setDraft(val);
                onChange(val);
              }}
            />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Increase playback speed"
            onPress={() => select(draftRef.current + PLAYBACK_SPEED_STEP)}
            style={styles.roundBtn}>
            <MaterialCommunityIcons
              name="plus"
              size={22}
              color={draft >= PLAYBACK_SPEED_MAX ? '#777' : '#FFF'}
            />
          </Pressable>
        </View>

        <View style={styles.presetsRow}>
          {PLAYBACK_SPEED_PRESETS.map((preset) => {
            const active = Math.abs(draft - preset) < 0.01;
            return (
              <Pressable
                key={preset}
                accessibilityRole="button"
                accessibilityLabel={`${preset}x speed`}
                onPress={() => select(preset)}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: active ? '#444444' : '#262626',
                  },
                ]}>
                <Text
                  style={[
                    styles.presetText,
                    { color: '#FFF' },
                  ]}>
                  {Number.isInteger(preset)
                    ? preset.toFixed(1)
                    : preset}x
                </Text>
                {preset === 1 && (
                  <Text style={styles.normalText}>Normal</Text>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 4,
  },
  title: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 2,
  },
  value: {
    color: '#FFF',
    fontSize: 19,
    fontWeight: '700',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 4,
  },
  roundBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#262626',
  },
  sliderWrapper: {
    flex: 1,
  },
  slider: {
    height: 28,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetChip: {
    minWidth: 60,
    minHeight: 34,
    borderRadius: 18,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: {
    fontSize: 13,
    fontWeight: '700',
  },
  normalText: {
    color: '#BBBBBB',
    fontSize: 10,
  },
});