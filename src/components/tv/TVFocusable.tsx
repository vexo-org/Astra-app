import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  type AccessibilityRole,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

interface TVFocusableProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  borderRadius?: number;
  focusScale?: number;
  testID?: string;
  disabled?: boolean;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  hasTVPreferredFocus?: boolean;
  focusable?: boolean;
}

export function TVFocusable({
  children,
  style,
  onPress,
  onFocus,
  onBlur,
  borderRadius = 12,
  focusScale = 1.03,
  testID,
  disabled = false,
  accessibilityRole,
  accessibilityLabel,
  nextFocusUp,
  nextFocusDown,
  nextFocusLeft,
  nextFocusRight,
  hasTVPreferredFocus,
  focusable = true,
}: TVFocusableProps & {
  nextFocusUp?: number;
  nextFocusDown?: number;
  nextFocusLeft?: number;
  nextFocusRight?: number;
}) {
  const [focused, setFocused] = useState(false);

  const handleFocus = () => {
    setFocused(true);
    onFocus?.();
  };

  const handleBlur = () => {
    setFocused(false);
    onBlur?.();
  };

  return (
    <Pressable
      testID={testID}
      accessible
      accessibilityRole={accessibilityRole ?? 'button'}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      focusable={focusable}
      hasTVPreferredFocus={hasTVPreferredFocus}
      nextFocusUp={nextFocusUp}
      nextFocusDown={nextFocusDown}
      nextFocusLeft={nextFocusLeft}
      nextFocusRight={nextFocusRight}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onPress={onPress}
      style={[
        styles.base,
        { borderRadius },
        focused && [styles.focused, { borderRadius, transform: [{ scale: focusScale }] }],
        style,
      ]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 2,
    borderColor: 'transparent',
  },
  focused: {
    borderColor: 'transparent',
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
});