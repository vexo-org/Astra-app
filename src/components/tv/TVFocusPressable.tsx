import React, { forwardRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTVFocusBorderColor } from '../../lib/tv/useTVFocusBorderColor';
import { isTV } from '../../lib/tv/constants';

type Props = React.ComponentProps<typeof Pressable> & {
  focusRadius?: number;
  focusWidth?: number;
};

// Keep layout styles static: a focus-dependent style function can break the
// player's layout when passed through a Pressable wrapper.
const TVFocusPressable = forwardRef<View, Props>(function TVFocusPressableView(
  { children, focusRadius = 12, focusWidth = 2.5, ...props },
  ref,
) {
  const color = useTVFocusBorderColor();
  return (
    <Pressable {...props} ref={ref as any}>
      {state => (
        <>
          {typeof children === 'function' ? children(state) : children}
          <View
            pointerEvents="none"
            style={[
              styles.focusRing,
              {
                borderRadius: focusRadius,
                borderWidth: focusWidth,
                borderColor: isTV && state.focused ? color : 'transparent',
              },
            ]}
          />
        </>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  focusRing: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
});

export default TVFocusPressable;