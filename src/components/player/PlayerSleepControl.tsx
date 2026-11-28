import { MaterialCommunityIcons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { memo, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radii } from '../../theme';
import {
  MAX_SLEEP_MINUTES,
  SLEEP_TIMER_OPTIONS,
  formatSleepRemaining,
  getSleepOptionLabel,
  type SleepTimerOption,
  type SleepTimerState,
} from '../../lib/player/sleepTimer';

interface PlayerSleepControlProps {
  timer: SleepTimerState;
  minutesLeft: number | null;
  accentColor: string;
  onSelect: (option: SleepTimerOption) => void;
  onAdjust: (deltaMinutes: number) => void;
  onTVFocus?: () => void;
}

export const PlayerSleepControl = memo(
  function PlayerSleepControl({
    timer,
    minutesLeft,
    accentColor,
    onSelect,
    onAdjust,
    onTVFocus,
  }: PlayerSleepControlProps) {
    const [draft, setDraft] = useState(minutesLeft ?? 0);
    const draftRef = useRef(draft);
    const dragging = useRef(false);

    useEffect(() => {
      if (dragging.current) return;
      const next = minutesLeft ?? 0;
      draftRef.current = next;
      setDraft(next);
    }, [minutesLeft, timer]);

    const preview = (minutes: number) => {
      dragging.current = true;
      const next = Math.max(
        0,
        Math.min(MAX_SLEEP_MINUTES, Math.round(minutes / 5) * 5),
      );
      draftRef.current = next;
      setDraft(next);
    };

    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <MaterialCommunityIcons name="timer-sand" size={19} color="#FFFFFF" />
            <Text style={styles.title}>Sleep timer</Text>
          </View>
          <Text style={[styles.statusText, { color: '#FFFFFF' }]}>
            {draft > 0
              ? formatSleepRemaining(draft)
              : timer.option === 'episode' && !dragging.current
                ? 'End of episode'
                : 'Off'}
          </Text>
        </View>

        <View style={styles.sliderRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Subtract 5 minutes"
            onPress={() => {
              onAdjust(-5);
              onTVFocus?.();
            }}
            style={styles.roundBtn}>
            <MaterialCommunityIcons
              name="minus"
              size={22}
              color={draft <= 0 ? '#777777' : '#FFFFFF'}
            />
          </Pressable>

          <View style={styles.sliderWrapper}>
            <Slider
              style={styles.slider}
              minimumValue={0}
              maximumValue={MAX_SLEEP_MINUTES}
              step={5}
              value={draft}
              minimumTrackTintColor="#FFFFFF"
              maximumTrackTintColor="#555555"
              thumbTintColor="#FFFFFF"
              onValueChange={preview}
              onSlidingComplete={(val) => {
                dragging.current = false;
                onSelect(val === 0 ? 'off' : Math.round(val));
                onTVFocus?.();
              }}
            />
            <View style={styles.rangeLabels}>
              <Text style={styles.rangeText}>Off</Text>
              <Text style={styles.rangeText}>60 min</Text>
              <Text style={styles.rangeText}>120 min</Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add 5 minutes"
            onPress={() => {
              onAdjust(5);
              onTVFocus?.();
            }}
            style={styles.roundBtn}>
            <MaterialCommunityIcons
              name="plus"
              size={22}
              color={draft >= MAX_SLEEP_MINUTES ? '#777777' : '#FFFFFF'}
            />
          </Pressable>
        </View>

        <View style={styles.presetsRow}>
          {SLEEP_TIMER_OPTIONS.map((opt) => {
            const isActive = timer.option === opt;
            return (
              <Pressable
                key={String(opt)}
                accessibilityRole="button"
                accessibilityLabel={getSleepOptionLabel(opt)}
                onPress={() => {
                  onSelect(opt);
                  onTVFocus?.();
                }}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: isActive ? '#444444' : '#262626',
                    borderColor: 'transparent',
                  },
                ]}>
                <Text
                  style={[
                    styles.presetText,
                    {
                      color: '#FFFFFF',
                      fontWeight: '700',
                    },
                  ]}>
                  {opt === 'off' ? 'Off' : opt === 'episode' ? 'Episode' : `${opt}m`}
                </Text>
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
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700',
  },
  statusText: {
    fontSize: 13,
    fontWeight: '700',
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
  rangeLabels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: -2,
  },
  rangeText: {
    color: '#bbbbbb',
    fontSize: 12,
    fontWeight: '500',
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
  },
  presetChip: {
    minWidth: 48,
    height: 30,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  presetText: {
    fontSize: 12,
  },
});