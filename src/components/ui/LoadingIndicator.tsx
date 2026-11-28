import {
  Host,
  LoadingIndicator as NativeLoadingIndicator,
} from '@expo/ui/jetpack-compose';
import { size } from '@expo/ui/jetpack-compose/modifiers';
import React from 'react';
import { View, ViewStyle } from 'react-native';
import { useTheme } from '../../context/AppContext';

interface LoadingIndicatorProps {
  size?: number;
  color?: string;
  style?: ViewStyle;
}

const LoadingIndicator = ({
  size: indicatorSize = 45,
  color,
  style,
}: LoadingIndicatorProps) => {
  const { accent } = useTheme();
  const indicatorColor = color || accent.color;

  return (
    <View
      collapsable={false}
      style={[
        {
          alignItems: 'center',
          alignSelf: 'center',
          height: indicatorSize,
          justifyContent: 'center',
          width: indicatorSize,
        },
        style,
      ]}>
      <Host
        matchContents
        style={{ height: indicatorSize, width: indicatorSize }}>
        <NativeLoadingIndicator
          color={indicatorColor}
          modifiers={[size(indicatorSize, indicatorSize)]}
        />
      </Host>
    </View>
  );
};

export default LoadingIndicator;
