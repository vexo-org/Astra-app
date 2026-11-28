import React, { memo, useCallback, useLayoutEffect, useState } from 'react';
import { LayoutChangeEvent, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { MaterialIcons } from '@expo/vector-icons';
import type { ProviderExtension } from '../../lib/storage/extensionStorage';
import {
  moveItem,
  providerOrderKey,
  sortInstalledProviders,
} from '../../lib/providerOrder';
import ProviderIcon from '../ProviderIcon';

const LONG_PRESS_MS = 300;
const SETTLE_MS = 120;

interface ReorderableProviderListProps {
  providers: ProviderExtension[];
  selectedValue: string;
  primary: string;
  onSelect: (provider: ProviderExtension) => void;
  onOrderChange?: (ordered: ProviderExtension[]) => void;
}

const triggerHaptic = () => {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
};

const ReorderableProviderList = ({
  providers,
  selectedValue,
  primary,
  onSelect,
  onOrderChange,
}: ReorderableProviderListProps) => {
  const [order, setOrder] = useState(providers);
  const rowHeight = useSharedValue(52);
  const dragFrom = useSharedValue(-1);
  const dragY = useSharedValue(0);
  const [dragging, setDragging] = useState(false);

  useLayoutEffect(() => {
    if (!dragging) {
      queueMicrotask(() => setOrder(providers));
    }
  }, [providers, dragging]);

  useLayoutEffect(() => {
    dragFrom.set(-1);
    dragY.set(0);
  }, [order, dragFrom, dragY]);

  const commit = useCallback(
    (from: number, to: number) => {
      setDragging(false);
      if (from < 0 || from === to) {
        dragFrom.set(-1);
        dragY.set(0);
        return;
      }
      const next = sortInstalledProviders(
        providers,
        moveItem(order, from, to).map(providerOrderKey),
      );
      setOrder(next);
      onOrderChange?.(next);
    },
    [providers, order, dragFrom, dragY, onOrderChange],
  );

  const onRowLayout = useCallback(
    (event: LayoutChangeEvent) => {
      rowHeight.set(event.nativeEvent.layout.height);
    },
    [rowHeight],
  );

  return (
    <>
      {order.map((item, index) => (
        <ProviderRow
          key={providerOrderKey(item)}
          item={item}
          index={index}
          count={order.length}
          isSelected={item.value === selectedValue}
          primary={primary}
          rowHeight={rowHeight}
          dragFrom={dragFrom}
          dragY={dragY}
          onSelect={onSelect}
          onDrop={commit}
          onDragChange={setDragging}
          onLayout={index === 0 ? onRowLayout : undefined}
        />
      ))}
    </>
  );
};

interface ProviderRowProps {
  item: ProviderExtension;
  index: number;
  count: number;
  isSelected: boolean;
  primary: string;
  rowHeight: SharedValue<number>;
  dragFrom: SharedValue<number>;
  dragY: SharedValue<number>;
  onSelect: (provider: ProviderExtension) => void;
  onDrop: (from: number, to: number) => void;
  onDragChange: (dragging: boolean) => void;
  onLayout?: (event: LayoutChangeEvent) => void;
}

const ProviderRow = memo(
  function ProviderRow({
    item,
    index,
    count,
    isSelected,
    primary,
    rowHeight,
    dragFrom,
    dragY,
    onSelect,
    onDrop,
    onDragChange,
    onLayout,
  }: ProviderRowProps) {
    const pressed = useSharedValue(0);

    const targetIndex = () => {
      'worklet';
      const to = Math.round(dragFrom.get() + dragY.get() / rowHeight.get());
      return Math.max(0, Math.min(count - 1, to));
    };

    const pan = Gesture.Pan()
      .activateAfterLongPress(LONG_PRESS_MS)
      .onStart(() => {
        dragFrom.set(index);
        dragY.set(0);
        runOnJS(onDragChange)(true);
        runOnJS(triggerHaptic)();
      })
      .onUpdate((event) => {
        dragY.set(event.translationY);
      })
      .onEnd(() => {
        const from = dragFrom.get();
        if (from < 0) {
          dragY.set(0);
          runOnJS(onDrop)(-1, -1);
          return;
        }
        const to = targetIndex();
        dragY.set(
          withTiming(
            (to - from) * rowHeight.get(),
            { duration: SETTLE_MS },
            (finished) => {
              if (finished) runOnJS(onDrop)(from, to);
            },
          ),
        );
      })
      .onFinalize((_event, success) => {
        if (!success && dragFrom.get() === index) {
          dragFrom.set(-1);
          dragY.set(0);
          runOnJS(onDragChange)(false);
        }
      });

    const tap = Gesture.Tap()
      .onBegin(() => {
        pressed.set(1);
      })
      .onEnd(() => {
        runOnJS(onSelect)(item);
      })
      .onFinalize(() => {
        pressed.set(0);
      });

    const gesture = Gesture.Exclusive(pan, tap);

    const rowStyle = useAnimatedStyle(() => {
      const from = dragFrom.get();
      if (from < 0) {
        return { transform: [{ translateY: 0 }, { scale: 1 }], zIndex: 0 };
      }
      if (from === index) {
        return {
          transform: [{ translateY: dragY.get() }, { scale: 1.02 }],
          zIndex: 10,
        };
      }
      const to = targetIndex();
      let shift = 0;
      if (from < to && index > from && index <= to) shift = -rowHeight.get();
      if (from > to && index < from && index >= to) shift = rowHeight.get();
      return {
        transform: [
          { translateY: withTiming(shift, { duration: SETTLE_MS }) },
          { scale: 1 },
        ],
        zIndex: 0,
      };
    });

    const backgroundStyle = useAnimatedStyle(() => {
      const lifted = dragFrom.get() === index;
      let opacity = isSelected ? 0.1 : 0;
      if (pressed.get()) opacity = Math.max(opacity, 0.06);
      if (lifted) opacity = 0.16;
      return { backgroundColor: `rgba(255, 255, 255, ${opacity})` };
    });

    return (
      <GestureDetector gesture={gesture}>
        <Animated.View
          onLayout={onLayout}
          style={[{ paddingVertical: 2 }, rowStyle]}
          accessibilityRole="button"
          accessibilityLabel={item.display_name}
          accessibilityHint="Hold and drag to reorder"
          accessibilityState={{ selected: isSelected }}>
          <Animated.View
            style={[
              {
                alignItems: 'center',
                borderRadius: 10,
                flexDirection: 'row',
                justifyContent: 'space-between',
                paddingHorizontal: 14,
                paddingVertical: 12,
              },
              backgroundStyle,
            ]}>
            <View style={{ alignItems: 'center', flexDirection: 'row', flex: 1 }}>
              <ProviderIcon
                uri={item.icon}
                name={item.display_name}
                size={20}
                background="rgba(255, 255, 255, 0.08)"
                color={isSelected ? primary : '#888'}
              />
              <Text
                numberOfLines={1}
                style={{
                  marginLeft: 10,
                  flexShrink: 1,
                  color: isSelected ? '#FFFFFF' : '#9CA3AF',
                  fontSize: 14,
                  fontWeight: isSelected ? '600' : '500',
                }}>
                {item.display_name}
              </Text>
            </View>
            {isSelected && (
              <MaterialIcons name="check" size={18} color={primary} />
            )}
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    );
  },
);

export default memo(ReorderableProviderList);