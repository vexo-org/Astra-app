import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

interface TVFocusGuideProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  trapFocusUp?: boolean;
  trapFocusDown?: boolean;
  trapFocusLeft?: boolean;
  trapFocusRight?: boolean;
  autoFocus?: boolean;
}

export function TVFocusGuide({ children, style, ...rest }: TVFocusGuideProps) {
  return <View style={style}>{children}</View>;
}