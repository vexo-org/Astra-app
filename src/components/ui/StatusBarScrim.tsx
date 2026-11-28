import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/AppContext';

interface StatusBarScrimProps {
  visible: boolean;
}

export function StatusBarScrim({ visible }: StatusBarScrimProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="none"
      style={{
        backgroundColor: visible ? '#000000' : 'transparent',
        height: insets.top,
        left: 0,
        position: 'absolute',
        right: 0,
        top: 0,
        zIndex: 1000,
      }}
    />
  );
}
