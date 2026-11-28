import { StyleSheet, View } from 'react-native';
import { useTheme } from '../../context/AppContext';
import { radii } from '../../theme';
import { clamp } from '../../utils';

interface ProgressBarProps {
  progress: number;
  height?: number;
  showTrack?: boolean;
}

export function ProgressBar({ progress, height = 4, showTrack = true }: ProgressBarProps) {
  const { colors, accent } = useTheme();
  const width = `${clamp(progress, 0, 100)}%`;
  return (
    <View
      style={[
        styles.track,
        {
          height,
          borderRadius: radii.pill,
          backgroundColor: showTrack ? colors.border : 'transparent',
        },
      ]}>
      <View style={[styles.fill, { width, height, borderRadius: radii.pill, backgroundColor: accent.color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: '100%', overflow: 'hidden' },
  fill: { minWidth: 2 },
});