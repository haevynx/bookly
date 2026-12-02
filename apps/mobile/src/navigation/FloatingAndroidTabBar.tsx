import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Keyboard,
  type LayoutChangeEvent,
  StyleSheet,
  View,
} from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../shared/components/Text';
import { useTheme } from '../shared/theme/ThemeProvider';

const DOCK_PADDING = 5;
const ITEM_HEIGHT = 54;
const SPRING_SNAP = {
  damping: 22,
  stiffness: 300,
  mass: 0.82,
};
const SPRING_LIFT = {
  damping: 18,
  stiffness: 360,
  mass: 0.7,
};

function TabItemCell({
  label,
  highlighted,
  selected,
  badge,
  dockBackground,
  renderIcon,
  accessibilityLabel,
  testID,
}: {
  label: string;
  highlighted: boolean;
  selected: boolean;
  badge?: string | number;
  dockBackground: string;
  renderIcon: (color: string, active: boolean) => React.ReactNode;
  accessibilityLabel?: string;
  testID?: string;
}): React.JSX.Element {
  const { colors } = useTheme();
  const tintColor = highlighted ? colors.brand : colors.textMuted;
  const badgeText =
    badge !== undefined && badge !== ''
      ? typeof badge === 'number' && badge > 99
        ? '99+'
        : String(badge)
      : null;

  return (
    <View
      accessible
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      pointerEvents="none"
      style={styles.tabCell}
    >
      <View style={styles.tabInner}>
        <View style={styles.iconWrap}>
          {renderIcon(tintColor, highlighted)}
          {badgeText ? (
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: colors.danger,
                  borderColor: dockBackground,
                },
              ]}
            >
              <Text style={[styles.badgeText, { color: colors.white }]}>
                {badgeText}
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.82}
          style={[
            styles.label,
            { color: tintColor },
            highlighted ? styles.labelActive : styles.labelInactive,
          ]}
        >
          {label}
        </Text>
      </View>
    </View>
  );
}

/**
 * Floating capsule bottom tab bar for Android mirroring iOS 26 Liquid Glass:
 * - Floats cleanly above Android gesture / 3-button system navigation bar
 * - Interactive horizontal drag/scrub + quick flick gesture (120fps on UI thread)
 * - Spring-animated active pill capsule with subtle lift scale while dragging
 * - Hides automatically when the soft keyboard is visible
 * - Uses bundled SF Pro Rounded typography and >= 48dp touch targets
 */
export function FloatingAndroidTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps): React.JSX.Element | null {
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();

  const [trackWidth, setTrackWidth] = useState(0);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [dragHoveredIndex, setDragHoveredIndex] = useState<number | null>(null);

  const routeCount = state.routes.length;
  const slotWidth = routeCount > 0 ? trackWidth / routeCount : 0;

  const indicatorX = useSharedValue(0);
  const pillScaleX = useSharedValue(1);
  const pillScaleY = useSharedValue(1);
  const slotWidthSV = useSharedValue(0);
  const routeCountSV = useSharedValue(routeCount);
  const currentIndexSV = useSharedValue(state.index);
  const isDraggingSV = useSharedValue(false);
  const lastHoveredSV = useSharedValue(-1);
  const reducedMotionSV = useSharedValue(Boolean(reducedMotion));

  useEffect(() => {
    routeCountSV.value = routeCount;
    currentIndexSV.value = state.index;
    reducedMotionSV.value = Boolean(reducedMotion);
  }, [currentIndexSV, reducedMotion, reducedMotionSV, routeCount, routeCountSV, state.index]);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () =>
      setKeyboardVisible(true),
    );
    const hideSub = Keyboard.addListener('keyboardDidHide', () =>
      setKeyboardVisible(false),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (slotWidth <= 0 || isDraggingSV.value) return;
    const targetX = state.index * slotWidth;
    if (reducedMotion) {
      indicatorX.value = targetX;
    } else {
      indicatorX.value = withSpring(targetX, SPRING_SNAP);
    }
  }, [indicatorX, isDraggingSV, reducedMotion, slotWidth, state.index]);

  const selectTabByIndex = useCallback(
    (index: number) => {
      const route = state.routes[index];
      if (!route) return;
      const focused = state.index === index;
      const event = navigation.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });
      if (!focused && !event.defaultPrevented) {
        navigation.navigate(route.name, route.params);
      }
    },
    [navigation, state.index, state.routes],
  );

  const composedGesture = useMemo(() => {
    const panGesture = Gesture.Pan()
      .minDistance(6)
      .activeOffsetX([-6, 6])
      .onStart((e) => {
        'worklet';
        const sw = slotWidthSV.value;
        const count = routeCountSV.value;
        if (sw <= 0 || count <= 0) return;

        isDraggingSV.value = true;
        if (!reducedMotionSV.value) {
          pillScaleX.value = withSpring(1.07, SPRING_LIFT);
          pillScaleY.value = withSpring(1.06, SPRING_LIFT);
        }

        const maxX = (count - 1) * sw;
        const rawX = e.x - sw / 2;
        const clampedX = Math.max(0, Math.min(maxX, rawX));
        indicatorX.value = reducedMotionSV.value
          ? clampedX
          : withSpring(clampedX, { damping: 24, stiffness: 420, mass: 0.6 });

        const hovered = Math.max(0, Math.min(count - 1, Math.floor(e.x / sw)));
        lastHoveredSV.value = hovered;
        scheduleOnRN(setDragHoveredIndex, hovered);
      })
      .onUpdate((e) => {
        'worklet';
        const sw = slotWidthSV.value;
        const count = routeCountSV.value;
        if (sw <= 0 || count <= 0) return;

        const maxX = (count - 1) * sw;
        const rawX = e.x - sw / 2;
        let nextX = rawX;
        if (rawX < 0) {
          nextX = rawX * 0.14;
        } else if (rawX > maxX) {
          nextX = maxX + (rawX - maxX) * 0.14;
        }
        indicatorX.value = nextX;

        const hovered = Math.max(0, Math.min(count - 1, Math.floor(e.x / sw)));
        if (hovered !== lastHoveredSV.value) {
          lastHoveredSV.value = hovered;
          scheduleOnRN(setDragHoveredIndex, hovered);
        }
      })
      .onEnd((e) => {
        'worklet';
        const sw = slotWidthSV.value;
        const count = routeCountSV.value;
        if (sw <= 0 || count <= 0) return;

        let target = Math.max(0, Math.min(count - 1, Math.floor(e.x / sw)));
        if (
          target === currentIndexSV.value &&
          Math.abs(e.velocityX) > 420
        ) {
          const direction = e.velocityX > 0 ? 1 : -1;
          target = Math.max(0, Math.min(count - 1, target + direction));
        }

        const targetX = target * sw;
        indicatorX.value = reducedMotionSV.value
          ? targetX
          : withSpring(targetX, SPRING_SNAP);

        scheduleOnRN(selectTabByIndex, target);
      })
      .onFinalize((_e, success) => {
        'worklet';
        isDraggingSV.value = false;
        lastHoveredSV.value = -1;
        pillScaleX.value = withSpring(1, SPRING_LIFT);
        pillScaleY.value = withSpring(1, SPRING_LIFT);
        if (!success && slotWidthSV.value > 0) {
          const restX = currentIndexSV.value * slotWidthSV.value;
          indicatorX.value = reducedMotionSV.value
            ? restX
            : withSpring(restX, SPRING_SNAP);
        }
        scheduleOnRN(setDragHoveredIndex, null);
      });

    const tapGesture = Gesture.Tap()
      .maxDuration(280)
      .onEnd((e, success) => {
        'worklet';
        if (!success) return;
        const sw = slotWidthSV.value;
        const count = routeCountSV.value;
        if (sw <= 0 || count <= 0) return;

        const target = Math.max(0, Math.min(count - 1, Math.floor(e.x / sw)));
        const targetX = target * sw;
        indicatorX.value = reducedMotionSV.value
          ? targetX
          : withSpring(targetX, SPRING_SNAP);
        scheduleOnRN(selectTabByIndex, target);
      });

    return Gesture.Race(panGesture, tapGesture);
  }, [
    currentIndexSV,
    indicatorX,
    isDraggingSV,
    lastHoveredSV,
    pillScaleX,
    pillScaleY,
    reducedMotionSV,
    routeCountSV,
    selectTabByIndex,
    slotWidthSV,
  ]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: indicatorX.value },
      { scaleX: pillScaleX.value },
      { scaleY: pillScaleY.value },
    ],
  }));

  if (keyboardVisible) {
    return null;
  }

  const dockBg = isDark
    ? 'rgba(26, 24, 22, 0.96)'
    : 'rgba(255, 255, 255, 0.97)';
  const dockBorder = isDark
    ? 'rgba(255, 255, 255, 0.11)'
    : 'rgba(22, 21, 20, 0.08)';
  const activePillBg = isDark
    ? 'rgba(214, 100, 57, 0.22)'
    : 'rgba(196, 85, 45, 0.12)';

  const handleTrackLayout = (event: LayoutChangeEvent): void => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0 && Math.abs(nextWidth - trackWidth) > 0.5) {
      const nextSlotWidth = nextWidth / Math.max(routeCount, 1);
      setTrackWidth(nextWidth);
      slotWidthSV.value = nextSlotWidth;
      if (!isDraggingSV.value) {
        indicatorX.value = state.index * nextSlotWidth;
      }
    }
  };

  const activeHighlightIndex =
    dragHoveredIndex !== null ? dragHoveredIndex : state.index;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        { bottom: Math.max(insets.bottom, 10) + 6 },
      ]}
    >
      <View
        style={[
          styles.dock,
          {
            backgroundColor: dockBg,
            borderColor: dockBorder,
          },
        ]}
      >
        <GestureDetector gesture={composedGesture}>
          <View style={styles.track} onLayout={handleTrackLayout}>
            {slotWidth > 0 ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.activePill,
                  {
                    width: slotWidth,
                    backgroundColor: activePillBg,
                  },
                  indicatorStyle,
                ]}
              />
            ) : null}

            {state.routes.map((route, index) => {
              const { options } = descriptors[route.key];
              const selected = state.index === index;
              const highlighted = activeHighlightIndex === index;
              const rawLabel =
                typeof options.tabBarLabel === 'string'
                  ? options.tabBarLabel
                  : options.title ?? route.name;

              return (
                <TabItemCell
                  key={route.key}
                  label={rawLabel}
                  selected={selected}
                  highlighted={highlighted}
                  badge={options.tabBarBadge}
                  dockBackground={dockBg}
                  accessibilityLabel={options.tabBarAccessibilityLabel}
                  testID={options.tabBarButtonTestID}
                  renderIcon={(color, active) =>
                    options.tabBarIcon
                      ? options.tabBarIcon({ focused: active, color, size: 21 })
                      : null
                  }
                />
              );
            })}
          </View>
        </GestureDetector>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 50,
  },
  dock: {
    borderRadius: 32,
    padding: DOCK_PADDING,
    borderWidth: 1,
    elevation: 12,
    shadowColor: '#161514',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  activePill: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: ITEM_HEIGHT,
    borderRadius: 27,
  },
  tabCell: {
    flex: 1,
    height: ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 2,
  },
  iconWrap: {
    position: 'relative',
    width: 26,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  badgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    lineHeight: 12,
  },
  label: {
    fontSize: 10.5,
    letterSpacing: -0.15,
    lineHeight: 13,
  },
  labelActive: {
    fontWeight: '700',
  },
  labelInactive: {
    fontWeight: '500',
  },
});
