import React, {useEffect, useMemo} from 'react';
import {Animated, Easing, StyleSheet, View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';

const shimmerValue = new Animated.Value(0);
let shimmerUsers = 0;
let shimmerLoop: Animated.CompositeAnimation | null = null;

const acquireShimmer = () => {
  shimmerUsers += 1;
  if (shimmerLoop) return;
  shimmerValue.setValue(0);
  shimmerLoop = Animated.loop(
    Animated.timing(shimmerValue, {
      toValue: 1,
      duration: 1500,
      easing: Easing.linear,
      useNativeDriver: true,
    }),
  );
  shimmerLoop.start();
};

const releaseShimmer = () => {
  shimmerUsers = Math.max(0, shimmerUsers - 1);
  if (shimmerUsers === 0 && shimmerLoop) {
    shimmerLoop.stop();
    shimmerLoop = null;
  }
};

const DARK_COLORS: readonly string[] = ['#2A2A2A', '#3A3A3A', '#2A2A2A'];

type SkeletonLoaderProps = {
  width: number | string;
  height: number | string;
  style?: any;
  marginVertical?: number;
  show?: boolean;
};

export const SkeletonLoader = ({
  width,
  height,
  style,
  marginVertical = 8,
  show = true,
}: SkeletonLoaderProps) => {
  const visible = show;

  useEffect(() => {
    if (!visible) return;
    acquireShimmer();
    return releaseShimmer;
  }, [visible]);

  const animationWidth = typeof width === 'string' ? 200 : width;
  const translateX = useMemo(
    () =>
      shimmerValue.interpolate({
        inputRange: [0, 1],
        outputRange: [-animationWidth, animationWidth],
      }),
    [animationWidth],
  );

  if (!visible) return null;

  return (
    <View
      style={[
        styles.skeleton,
        {backgroundColor: '#2A2A2A', width, height, marginVertical},
        style,
      ]}>
      <Animated.View
        style={[styles.shimmer, {transform: [{translateX}]} as any]}>
        <LinearGradient
          colors={DARK_COLORS as any}
          start={{x: 0, y: 0.5}}
          end={{x: 1, y: 0.5}}
          style={styles.gradient}
        />
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  skeleton: {
    overflow: 'hidden',
    borderRadius: 8,
  },
  shimmer: {
    flex: 1,
    overflow: 'hidden',
  },
  gradient: {
    width: '100%',
    height: '100%',
  },
});
