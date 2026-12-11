import React, {
  forwardRef,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  type TextInputProps,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { APP_FONT_FAMILY, Text, TextInput } from './Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import NativeSegmentedControl from '@react-native-segmented-control/segmented-control';
import {
  ArrowLeft2,
  ArrowRight2,
  CloseCircle,
  Danger,
  MagicStar,
  Refresh2,
  WifiSquare,
} from './Icons';
import { colors as staticColors, HAIRLINE, radii, shadows, spacing } from '../theme/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { resolveMediaUrl } from '../utils/assets';
import { formatVnd } from '../utils/format';
import { AnimatedPressable, SkeletonBox } from './AnimatedPrimitives';
import { GlassSurface } from './GlassSurface';

// ============================================================================
// Button & IconButton (Apple iOS 26 Capsule Language)
// ============================================================================

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'brand' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'lg',
  disabled = false,
  loading = false,
  leftIcon,
  rightIcon,
  style,
}: ButtonProps): React.JSX.Element {
  const { colors, isDark } = useTheme();
  const isDisabled = disabled || loading;
  const isLight = variant === 'secondary' || variant === 'ghost';

  const variantBg =
    variant === 'primary'
      ? colors.primary
      : variant === 'brand'
        ? colors.brand
        : variant === 'secondary'
          ? colors.surfaceMuted
          : variant === 'danger'
            ? colors.danger
            : 'transparent';

  const textColor = isDisabled
    ? colors.textMuted
    : isLight
      ? colors.textPrimary
      : variant === 'primary'
        ? colors.primaryForeground
        : colors.white;

  return (
    <AnimatedPressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={[
        styles.buttonBase,
        size === 'sm' && styles.buttonSm,
        size === 'md' && styles.buttonMd,
        { backgroundColor: isDisabled ? (isDark ? '#2A2724' : '#E2DFD9') : variantBg },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={textColor}
        />
      ) : (
        <View style={styles.buttonContent}>
          {leftIcon}
          <Text
            style={[
              styles.buttonText,
              size === 'sm' && styles.buttonTextSm,
              { color: textColor },
            ]}
          >
            {label}
          </Text>
          {rightIcon}
        </View>
      )}
    </AnimatedPressable>
  );
}

export function IconButton({
  onPress,
  accessibilityLabel,
  children,
  useGlass = false,
  tone,
  style,
}: {
  onPress: () => void;
  accessibilityLabel: string;
  children: React.ReactNode;
  useGlass?: boolean;
  tone?: 'light' | 'dark';
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const { colors, isDark } = useTheme();
  const resolvedTone = tone ?? (isDark ? 'dark' : 'light');

  if (useGlass) {
    return (
      <AnimatedPressable
        onPress={onPress}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={style}
      >
        <GlassSurface
          interactive
          effect="regular"
          fallbackTone={resolvedTone}
          tintColor={
            resolvedTone === 'dark'
              ? 'rgba(22, 21, 20, 0.42)'
              : 'rgba(255, 255, 255, 0.72)'
          }
          style={[
            styles.iconBtn,
            resolvedTone === 'light' && styles.iconBtnLightGlass,
          ]}
        >
          {children}
        </GlassSurface>
      </AnimatedPressable>
    );
  }

  return (
    <AnimatedPressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.iconBtn, { backgroundColor: colors.surfaceMuted }, style]}
    >
      {children}
    </AnimatedPressable>
  );
}

// ============================================================================
// Custom Animated ToggleSwitch (Replaces flat native Android Switch)
// ============================================================================

export function ToggleSwitch({
  value,
  onValueChange,
  disabled = false,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}): React.JSX.Element {
  const { colors, isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(value ? 1 : 0);
  const offTrack = isDark ? '#35312C' : '#DDD7CE';
  const onTrack = colors.brand;

  useEffect(() => {
    progress.value = reducedMotion
      ? withTiming(value ? 1 : 0, { duration: 120 })
      : withSpring(value ? 1 : 0, {
          damping: 20,
          stiffness: 340,
          mass: 0.7,
        });
  }, [progress, reducedMotion, value]);

  const trackAnimStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [offTrack, onTrack]),
  }));

  const thumbAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * 20 }],
  }));

  return (
    <Pressable
      onPress={() => {
        if (!disabled) {
          onValueChange(!value);
        }
      }}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      style={[styles.toggleTouch, disabled && styles.toggleDisabled]}
    >
      <Animated.View
        style={[
          styles.toggleTrack,
          {
            borderColor: value
              ? 'transparent'
              : isDark
                ? 'rgba(255,255,255,0.10)'
                : 'rgba(22,21,20,0.08)',
          },
          trackAnimStyle,
        ]}
      >
        <Animated.View style={[styles.toggleThumb, thumbAnimStyle]} />
      </Animated.View>
    </Pressable>
  );
}

// ============================================================================
// Unified Apple iOS 26 Sticky Footer Bar
// ============================================================================

export function StickyFooterBar({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.stickyFooter,
        {
          backgroundColor: colors.surface,
          borderTopWidth: HAIRLINE,
          borderTopColor: colors.borderSubtle,
          paddingBottom: Math.max(insets.bottom, 16),
        },
      ]}
    >
      {children}
    </View>
  );
}

// ============================================================================
// SwiftUI Inset-Grouped Card, SettingsRow, SectionLabel, Avatar & PriceDisplay
// ============================================================================

export function Card({
  children,
  selected = false,
  style,
}: {
  children: React.ReactNode;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const { colors, isDark } = useTheme();
  const useSubtleBorder = isDark || Platform.OS === 'android';
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: selected ? colors.brandSurface : colors.surface,
          borderColor: selected
            ? colors.brand
            : useSubtleBorder
              ? colors.borderSubtle
              : 'transparent',
          borderWidth: selected
            ? 1.5
            : useSubtleBorder
              ? Platform.OS === 'android'
                ? 1
                : HAIRLINE
              : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SettingsRow({
  icon,
  iconBg,
  title,
  subtitle,
  value,
  trailing,
  onPress,
  destructive = false,
  isLast = false,
}: {
  icon: React.ReactNode;
  iconBg?: string;
  title: string;
  subtitle?: string;
  value?: string;
  trailing?: React.ReactNode;
  onPress?: () => void;
  destructive?: boolean;
  isLast?: boolean;
}): React.JSX.Element {
  const { colors } = useTheme();
  const content = (
    <View
      style={[
        styles.settingsRow,
        !isLast && {
          borderBottomWidth: HAIRLINE,
          borderBottomColor: colors.separator,
        },
      ]}
    >
      <View
        style={[
          styles.settingsIconBox,
          { backgroundColor: iconBg ?? colors.surfaceMuted },
        ]}
      >
        {icon}
      </View>
      <View style={styles.settingsTextCol}>
        <Text
          style={[
            styles.settingsTitle,
            { color: destructive ? colors.danger : colors.textPrimary },
          ]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[styles.settingsSubtitle, { color: colors.textMuted }]}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text style={[styles.settingsValue, { color: colors.textMuted }]}>
          {value}
        </Text>
      ) : null}
      {trailing !== undefined ? (
        trailing
      ) : onPress ? (
        <ArrowRight2 size={16} color={colors.textMuted} variant="Linear" />
      ) : null}
    </View>
  );

  if (!onPress) return content;

  return (
    <AnimatedPressable
      scaleTo={0.99}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      {content}
    </AnimatedPressable>
  );
}

export function SectionLabel({
  title,
  trailing,
}: {
  title: string;
  trailing?: string;
}): React.JSX.Element {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionLabelRow}>
      <Text style={[styles.sectionLabelText, { color: colors.textSecondary }]}>
        {title}
      </Text>
      {trailing ? (
        <Text style={[styles.sectionLabelTrailing, { color: colors.textMuted }]}>
          {trailing}
        </Text>
      ) : null}
    </View>
  );
}

export function Avatar({
  name,
  uri,
  size = 40,
}: {
  name: string;
  uri?: string | null;
  size?: number;
}): React.JSX.Element {
  const { colors } = useTheme();
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedUri = resolveMediaUrl(uri);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedUri]);

  const parts = name.trim().split(/\s+/);
  const initials =
    parts.length <= 1
      ? name.slice(0, 2).toUpperCase()
      : `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();

  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.surfaceMuted,
          overflow: 'hidden',
        },
      ]}
      accessibilityLabel={name}
    >
      {resolvedUri && !imgFailed ? (
        <Image
          source={{ uri: resolvedUri }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          resizeMode="cover"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <Text
          style={[
            styles.avatarText,
            { fontSize: Math.round(size * 0.35), color: colors.textPrimary },
          ]}
        >
          {initials}
        </Text>
      )}
    </View>
  );
}

export function PriceDisplay({
  amount,
  compareAtAmount,
  accent = false,
}: {
  amount: number;
  compareAtAmount?: number | null;
  accent?: boolean;
}): React.JSX.Element {
  const { colors } = useTheme();
  return (
    <View style={styles.priceRow}>
      <Text
        style={[
          styles.priceText,
          { color: accent ? colors.brand : colors.textPrimary },
        ]}
      >
        {formatVnd(amount)}
      </Text>
      {compareAtAmount && compareAtAmount !== amount ? (
        <Text style={[styles.priceCompare, { color: colors.textMuted }]}>
          {formatVnd(compareAtAmount)}
        </Text>
      ) : null}
    </View>
  );
}

// ============================================================================
// Native iOS UISegmentedControl (iOS 26 Liquid Glass) + Android Capsule Fallback
// ============================================================================

function AndroidSegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ key: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
}): React.JSX.Element {
  const { colors, isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const [dragHoveredIndex, setDragHoveredIndex] = useState<number | null>(null);

  const count = options.length;
  const selectedIndex = Math.max(
    0,
    options.findIndex((opt) => opt.key === value),
  );
  const slotWidth = count > 0 && trackWidth > 0 ? (trackWidth - 6) / count : 0;

  const pillX = useSharedValue(0);
  const pillScale = useSharedValue(1);
  const slotWidthSV = useSharedValue(0);
  const countSV = useSharedValue(count);
  const selectedIndexSV = useSharedValue(selectedIndex);
  const isDraggingSV = useSharedValue(false);
  const lastHoveredSV = useSharedValue(-1);
  const reducedMotionSV = useSharedValue(Boolean(reducedMotion));

  useEffect(() => {
    countSV.value = count;
    selectedIndexSV.value = selectedIndex;
    reducedMotionSV.value = Boolean(reducedMotion);
  }, [count, countSV, reducedMotion, reducedMotionSV, selectedIndex, selectedIndexSV]);

  useEffect(() => {
    if (slotWidth <= 0 || isDraggingSV.value) return;
    const targetX = selectedIndex * slotWidth;
    if (reducedMotion) {
      pillX.value = targetX;
    } else {
      pillX.value = withSpring(targetX, {
        damping: 22,
        stiffness: 300,
        mass: 0.82,
      });
    }
  }, [isDraggingSV, pillX, reducedMotion, selectedIndex, slotWidth]);

  const commitIndex = useCallback(
    (index: number) => {
      const next = options[index];
      if (next && next.key !== value) {
        onChange(next.key);
      }
    },
    [onChange, options, value],
  );

  const composedGesture = useMemo(() => {
    const panGesture = Gesture.Pan()
      .minDistance(5)
      .activeOffsetX([-5, 5])
      .failOffsetY([-18, 18])
      .onStart((e) => {
        'worklet';
        const sw = slotWidthSV.value;
        const n = countSV.value;
        if (sw <= 0 || n <= 0) return;

        isDraggingSV.value = true;
        if (!reducedMotionSV.value) {
          pillScale.value = withSpring(1.03, { damping: 18, stiffness: 360 });
        }

        const innerX = e.x - 3;
        const maxX = (n - 1) * sw;
        const clampedX = Math.max(0, Math.min(maxX, innerX - sw / 2));
        pillX.value = reducedMotionSV.value
          ? clampedX
          : withSpring(clampedX, { damping: 24, stiffness: 420, mass: 0.6 });

        const hovered = Math.max(0, Math.min(n - 1, Math.floor(innerX / sw)));
        lastHoveredSV.value = hovered;
        scheduleOnRN(setDragHoveredIndex, hovered);
      })
      .onUpdate((e) => {
        'worklet';
        const sw = slotWidthSV.value;
        const n = countSV.value;
        if (sw <= 0 || n <= 0) return;

        const innerX = e.x - 3;
        const maxX = (n - 1) * sw;
        const rawX = innerX - sw / 2;
        let nextX = rawX;
        if (rawX < 0) {
          nextX = rawX * 0.12;
        } else if (rawX > maxX) {
          nextX = maxX + (rawX - maxX) * 0.12;
        }
        pillX.value = nextX;

        const hovered = Math.max(0, Math.min(n - 1, Math.floor(innerX / sw)));
        if (hovered !== lastHoveredSV.value) {
          lastHoveredSV.value = hovered;
          scheduleOnRN(setDragHoveredIndex, hovered);
        }
      })
      .onEnd((e) => {
        'worklet';
        const sw = slotWidthSV.value;
        const n = countSV.value;
        if (sw <= 0 || n <= 0) return;

        const innerX = e.x - 3;
        let target = Math.max(0, Math.min(n - 1, Math.floor(innerX / sw)));
        if (target === selectedIndexSV.value && Math.abs(e.velocityX) > 360) {
          const direction = e.velocityX > 0 ? 1 : -1;
          target = Math.max(0, Math.min(n - 1, target + direction));
        }

        const targetX = target * sw;
        pillX.value = reducedMotionSV.value
          ? targetX
          : withSpring(targetX, { damping: 22, stiffness: 300, mass: 0.82 });

        scheduleOnRN(commitIndex, target);
      })
      .onFinalize((_e, success) => {
        'worklet';
        isDraggingSV.value = false;
        lastHoveredSV.value = -1;
        pillScale.value = withSpring(1, { damping: 18, stiffness: 360 });
        if (!success && slotWidthSV.value > 0) {
          const restX = selectedIndexSV.value * slotWidthSV.value;
          pillX.value = reducedMotionSV.value
            ? restX
            : withSpring(restX, { damping: 22, stiffness: 300, mass: 0.82 });
        }
        scheduleOnRN(setDragHoveredIndex, null);
      });

    const tapGesture = Gesture.Tap()
      .maxDuration(260)
      .onEnd((e, success) => {
        'worklet';
        if (!success) return;
        const sw = slotWidthSV.value;
        const n = countSV.value;
        if (sw <= 0 || n <= 0) return;

        const innerX = e.x - 3;
        const target = Math.max(0, Math.min(n - 1, Math.floor(innerX / sw)));
        const targetX = target * sw;
        pillX.value = reducedMotionSV.value
          ? targetX
          : withSpring(targetX, { damping: 22, stiffness: 300, mass: 0.82 });
        scheduleOnRN(commitIndex, target);
      });

    return Gesture.Race(panGesture, tapGesture);
  }, [
    commitIndex,
    countSV,
    isDraggingSV,
    lastHoveredSV,
    pillScale,
    pillX,
    reducedMotionSV,
    selectedIndexSV,
    slotWidthSV,
  ]);

  const pillAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillX.value }, { scale: pillScale.value }],
  }));

  const highlightIndex =
    dragHoveredIndex !== null ? dragHoveredIndex : selectedIndex;

  return (
    <GestureDetector gesture={composedGesture}>
      <View
        style={[styles.segmentTrack, { backgroundColor: colors.segmentTrack }]}
        accessibilityRole="tablist"
        onLayout={(event) => {
          const w = event.nativeEvent.layout.width;
          if (w > 0 && Math.abs(w - trackWidth) > 0.5) {
            const nextSlotWidth = (w - 6) / Math.max(count, 1);
            setTrackWidth(w);
            slotWidthSV.value = nextSlotWidth;
            if (!isDraggingSV.value) {
              pillX.value = selectedIndex * nextSlotWidth;
            }
          }
        }}
      >
        {slotWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.segmentActiveSlider,
              {
                width: slotWidth,
                backgroundColor: colors.surface,
                borderColor: isDark ? colors.border : 'rgba(22, 21, 20, 0.06)',
              },
              pillAnimatedStyle,
            ]}
          />
        ) : null}
        {options.map((opt, index) => {
          const active = index === highlightIndex;
          const selected = opt.key === value;
          return (
            <View
              key={opt.key}
              accessible
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              pointerEvents="none"
              style={styles.segmentOption}
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: active ? colors.textPrimary : colors.textSecondary },
                  active && styles.segmentTextActive,
                ]}
                numberOfLines={1}
              >
                {opt.label}
              </Text>
            </View>
          );
        })}
      </View>
    </GestureDetector>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ key: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
}): React.JSX.Element {
  const { colors, isDark } = useTheme();

  if (Platform.OS === 'ios') {
    const selectedIndex = Math.max(
      0,
      options.findIndex((opt) => opt.key === value),
    );
    return (
      <NativeSegmentedControl
        values={options.map((opt) => opt.label)}
        selectedIndex={selectedIndex}
        appearance={isDark ? 'dark' : 'light'}
        fontStyle={{
          fontFamily: APP_FONT_FAMILY,
          fontSize: 13.5,
          fontWeight: '600',
          color: colors.textSecondary,
        }}
        activeFontStyle={{
          fontFamily: APP_FONT_FAMILY,
          fontSize: 13.5,
          fontWeight: '700',
          color: colors.textPrimary,
        }}
        style={styles.nativeSegment}
        onChange={(event) => {
          const next = options[event.nativeEvent.selectedSegmentIndex];
          if (next) {
            onChange(next.key);
          }
        }}
      />
    );
  }

  return (
    <AndroidSegmentedControl
      options={options}
      value={value}
      onChange={onChange}
    />
  );
}

// ============================================================================
// Modern Icon-Free Standalone FormField (Shared across Auth & Profile Forms)
// ============================================================================

export type FormFieldRef = React.ComponentRef<typeof TextInput>;

export interface FormFieldProps extends TextInputProps {
  label: string;
  labelRight?: React.ReactNode;
  rightSlot?: React.ReactNode;
  helperText?: string;
  error?: string;
}

export const FormField = forwardRef<FormFieldRef, FormFieldProps>(
  function FormField(
    {
      label,
      labelRight,
      rightSlot,
      helperText,
      error,
      onFocus,
      onBlur,
      style,
      ...rest
    },
    ref,
  ): React.JSX.Element {
    const { colors, isDark } = useTheme();
    const [focused, setFocused] = useState(false);

    return (
      <View style={styles.formFieldWrap}>
        <View style={styles.formLabelRow}>
          <Text
            style={[
              styles.formLabel,
              {
                color: error
                  ? colors.danger
                  : focused
                    ? colors.brand
                    : colors.textPrimary,
              },
            ]}
          >
            {label}
          </Text>
          {labelRight ? <View>{labelRight}</View> : null}
        </View>

        <View
          style={[
            styles.formInputShell,
            {
              backgroundColor: error
                ? isDark
                  ? 'rgba(248, 113, 113, 0.08)'
                  : '#FFFBF9'
                : colors.surface,
              borderColor: error
                ? colors.danger
                : focused
                  ? colors.brand
                  : colors.border,
              borderWidth: error || focused ? 1.5 : 1,
            },
          ]}
        >
          <TextInput
            ref={ref}
            style={[styles.formInput, { color: colors.textPrimary }, style]}
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.brand}
            accessibilityLabel={label}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            {...rest}
          />
          {rightSlot ? <View style={styles.formRightSlot}>{rightSlot}</View> : null}
        </View>

        {error ? (
          <Text
            style={[styles.formErrorText, { color: colors.danger }]}
            accessibilityLiveRegion="polite"
          >
            {error}
          </Text>
        ) : helperText ? (
          <Text style={[styles.formHelperText, { color: colors.textMuted }]}>
            {helperText}
          </Text>
        ) : null}
      </View>
    );
  },
);

// ============================================================================
// Soft Filled InputField (Apple Settings / Wallet Style)
// ============================================================================

interface InputFieldProps extends TextInputProps {
  label: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export function InputField({
  label,
  error,
  leftIcon,
  rightIcon,
  style,
  onFocus,
  onBlur,
  ...rest
}: InputFieldProps): React.JSX.Element {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.fieldGroup}>
      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
        {label}
      </Text>
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: focused || error ? colors.surface : colors.inputBg,
            borderColor: error
              ? colors.danger
              : focused
                ? colors.brand
                : 'transparent',
          },
        ]}
      >
        {leftIcon ? <View style={styles.inputIcon}>{leftIcon}</View> : null}
        <TextInput
          style={[styles.input, { color: colors.textPrimary }, style]}
          placeholderTextColor={colors.textMuted}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />
        {rightIcon ? <View style={styles.inputRightIcon}>{rightIcon}</View> : null}
      </View>
      {error ? (
        <Text style={[styles.fieldError, { color: colors.danger }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

// ============================================================================
// Apple Navigation Headers: LargeTitleHeader (Root Tabs) & ScreenHeader (Stack)
// ============================================================================

export function LargeTitleHeader({
  title,
  eyebrow,
  subtitle,
  rightSlot,
}: {
  title: string;
  eyebrow?: React.ReactNode;
  subtitle?: string;
  rightSlot?: React.ReactNode;
}): React.JSX.Element {
  const { colors } = useTheme();
  return (
    <View style={styles.largeHeader}>
      <View style={styles.largeHeaderRow}>
        <View style={styles.largeHeaderCol}>
          {eyebrow}
          <Text
            style={[styles.largeTitle, { color: colors.textPrimary }]}
            numberOfLines={1}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={[styles.largeSubtitle, { color: colors.textSecondary }]}
              numberOfLines={2}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {rightSlot ? <View>{rightSlot}</View> : null}
      </View>
    </View>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  rightSlot,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
}): React.JSX.Element {
  const { colors, isDark } = useTheme();
  return (
    <View style={[styles.header, { backgroundColor: colors.background }]}>
      <View style={styles.headerRow}>
        {onBack ? (
          <IconButton
            onPress={onBack}
            accessibilityLabel="Quay lại"
            useGlass
            tone={isDark ? 'dark' : 'light'}
          >
            <ArrowLeft2 size={20} color={colors.textPrimary} variant="Linear" />
          </IconButton>
        ) : null}
        <View style={styles.headerTextCol}>
          <Text
            style={[styles.headerTitle, { color: colors.textPrimary }]}
            numberOfLines={1}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={[styles.headerSubtitle, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {rightSlot ? <View>{rightSlot}</View> : null}
      </View>
    </View>
  );
}

export function StatusBadge({
  label,
  color,
  backgroundColor,
  icon,
}: {
  label: string;
  color: string;
  backgroundColor: string;
  icon?: React.ReactNode;
}): React.JSX.Element {
  return (
    <View style={[styles.badge, { backgroundColor }]}>
      {icon}
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

// ============================================================================
// Apple-Style BottomSheetModal (Independent Scrim Fade + Sheet Slide)
// ============================================================================

const SHEET_HIDDEN_OFFSET = 420;

export function BottomSheetModal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}): React.JSX.Element | null {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const [mounted, setMounted] = useState(visible);

  const backdropOpacity = useSharedValue(visible ? 1 : 0);
  const sheetTranslateY = useSharedValue(visible ? 0 : SHEET_HIDDEN_OFFSET);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      if (reducedMotion) {
        backdropOpacity.value = 1;
        sheetTranslateY.value = 0;
      } else {
        backdropOpacity.value = withTiming(1, {
          duration: 220,
          easing: Easing.out(Easing.cubic),
        });
        sheetTranslateY.value = withSpring(0, {
          damping: 28,
          stiffness: 320,
          mass: 0.9,
        });
      }
      return;
    }

    if (!mounted) return;

    if (reducedMotion) {
      backdropOpacity.value = 0;
      sheetTranslateY.value = SHEET_HIDDEN_OFFSET;
      setMounted(false);
      return;
    }

    backdropOpacity.value = withTiming(0, {
      duration: 180,
      easing: Easing.in(Easing.cubic),
    });
    sheetTranslateY.value = withTiming(SHEET_HIDDEN_OFFSET, {
      duration: 190,
      easing: Easing.in(Easing.cubic),
    });

    const timer = setTimeout(() => setMounted(false), 200);
    return () => clearTimeout(timer);
  }, [backdropOpacity, mounted, reducedMotion, sheetTranslateY, visible]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetTranslateY.value }],
  }));

  if (!mounted) {
    return null;
  }

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.sheetRoot}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: colors.overlay },
            backdropStyle,
          ]}
          pointerEvents="none"
        />
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Đóng hộp thoại"
        />
        <Animated.View
          style={[
            styles.sheetContainer,
            {
              backgroundColor: colors.surface,
              paddingBottom: Math.max(insets.bottom, 20),
            },
            sheetStyle,
          ]}
        >
          <View
            style={[
              styles.sheetHandle,
              { backgroundColor: colors.borderStrong },
            ]}
          />
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
              {title}
            </Text>
            <IconButton onPress={onClose} accessibilityLabel="Đóng">
              <CloseCircle
                size={20}
                color={colors.textSecondary}
                variant="Linear"
              />
            </IconButton>
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

// ============================================================================
// Loading, Skeleton, Empty & Error States
// ============================================================================

export function LoadingView({
  label = 'Đang tải...',
}: {
  label?: string;
}): React.JSX.Element {
  const { colors } = useTheme();
  return (
    <View style={styles.centerBox}>
      <ActivityIndicator size="large" color={colors.brand} />
      <Text style={[styles.centerText, { color: colors.textSecondary }]}>
        {label}
      </Text>
    </View>
  );
}

export function CardSkeletonList({
  count = 3,
}: {
  count?: number;
}): React.JSX.Element {
  return (
    <View style={styles.skeletonList}>
      {Array.from({ length: count }).map((_, idx) => (
        <Card key={idx} style={styles.skeletonCard}>
          <SkeletonBox height={14} width="35%" radius={radii.full} />
          <SkeletonBox height={20} width="72%" />
          <SkeletonBox height={14} width="88%" />
          <SkeletonBox height={14} width="52%" />
        </Card>
      ))}
    </View>
  );
}

/**
 * Layout-matched Editorial Business Card Skeleton for HomeScreen discovery feed.
 */
export function BusinessCardSkeletonList({
  count = 2,
}: {
  count?: number;
}): React.JSX.Element {
  return (
    <View style={styles.businessSkeletonList}>
      {Array.from({ length: count }).map((_, idx) => (
        <Card key={idx} style={styles.businessSkeletonCard}>
          <SkeletonBox height={176} width="100%" radius={18} />
          <View style={styles.businessSkeletonBody}>
            <SkeletonBox height={18} width="64%" />
            <SkeletonBox height={13} width="88%" />
            <SkeletonBox height={13} width="56%" />
          </View>
        </Card>
      ))}
    </View>
  );
}

/**
 * Layout-matched Time Slot Grid Skeleton for SlotSelection & Reschedule screens.
 */
export function SlotGridSkeleton(): React.JSX.Element {
  return (
    <View style={styles.slotSkeletonWrap}>
      <Card style={styles.skeletonCard}>
        <SkeletonBox height={15} width="58%" />
        <SkeletonBox height={12} width="36%" />
      </Card>
      {[0, 1].map((groupIdx) => (
        <View key={groupIdx} style={styles.slotSkeletonGroup}>
          <SkeletonBox height={15} width="34%" />
          <View style={styles.slotSkeletonGrid}>
            {Array.from({ length: 6 }).map((_, cellIdx) => (
              <SkeletonBox
                key={cellIdx}
                height={52}
                width="31%"
                radius={radii.md}
              />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}): React.JSX.Element {
  const { colors } = useTheme();
  return (
    <View style={styles.centerBox}>
      <View
        style={[
          styles.emptyIconCircle,
          { backgroundColor: colors.brandSurface },
        ]}
      >
        {icon ?? <MagicStar size={24} color={colors.brand} variant="Bulk" />}
      </View>
      <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
        {title}
      </Text>
      {description ? (
        <Text style={[styles.centerText, { color: colors.textSecondary }]}>
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button
          label={actionLabel}
          onPress={onAction}
          variant="brand"
          size="md"
          style={styles.emptyAction}
        />
      ) : null}
    </View>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}): React.JSX.Element {
  const { colors, isDark } = useTheme();

  if (onRetry) {
    const cleanedMessage = message
      .replace(/^Không thể kết nối máy chủ:\s*/i, '')
      .trim();
    const isNetworkIssue =
      /kết nối|mạng|thời gian chờ|network|timeout|failed to fetch|server/i.test(
        message,
      );

    return (
      <View
        style={[
          styles.errorStateCard,
          {
            backgroundColor: colors.surface,
            borderColor: isDark ? colors.borderSubtle : colors.border,
          },
        ]}
        accessibilityRole="alert"
      >
        <View
          style={[
            styles.errorStateHalo,
            { backgroundColor: colors.dangerSurface },
          ]}
        >
          {isNetworkIssue ? (
            <WifiSquare size={28} color={colors.danger} variant="Bulk" />
          ) : (
            <Danger size={28} color={colors.danger} variant="Bulk" />
          )}
        </View>
        <Text style={[styles.errorStateTitle, { color: colors.textPrimary }]}>
          {isNetworkIssue ? 'Không thể kết nối máy chủ' : 'Không thể tải dữ liệu'}
        </Text>
        <Text style={[styles.errorStateDesc, { color: colors.textSecondary }]}>
          {cleanedMessage || 'Vui lòng kiểm tra kết nối mạng và thử lại.'}
        </Text>
        <AnimatedPressable
          onPress={onRetry}
          scaleTo={0.97}
          style={[styles.errorStateRetryBtn, { backgroundColor: colors.brand }]}
          accessibilityRole="button"
          accessibilityLabel="Thử lại"
        >
          <Refresh2 size={16} color={colors.white} variant="Linear" />
          <Text style={[styles.errorStateRetryText, { color: colors.white }]}>
            Thử lại
          </Text>
        </AnimatedPressable>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.errorBanner,
        {
          backgroundColor: colors.dangerSurface,
          borderColor: isDark
            ? 'rgba(248, 113, 113, 0.24)'
            : 'rgba(220, 38, 38, 0.14)',
        },
      ]}
      accessibilityRole="alert"
    >
      <View style={styles.errorRow}>
        <Danger size={18} color={colors.danger} variant="Bold" />
        <Text style={[styles.errorBannerText, { color: colors.danger }]}>
          {message}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  buttonBase: {
    borderRadius: radii.full,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  buttonSm: {
    minHeight: 36,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  buttonMd: {
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonText: {
    color: staticColors.white,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  buttonTextSm: {
    fontSize: 13.5,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnLightGlass: {
    ...shadows.soft,
  },
  stickyFooter: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.md,
    paddingTop: 14,
    gap: 10,
    ...shadows.floating,
  },
  card: {
    borderRadius: radii.lg,
    padding: spacing.md,
    ...shadows.card,
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  settingsIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsTextCol: {
    flex: 1,
    gap: 1,
  },
  settingsTitle: {
    fontSize: 15.5,
    fontWeight: '600',
  },
  settingsSubtitle: {
    fontSize: 12.5,
  },
  settingsValue: {
    fontSize: 14,
    marginRight: 4,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    marginBottom: -4,
  },
  sectionLabelText: {
    fontSize: 12.5,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sectionLabelTrailing: {
    fontSize: 12.5,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontWeight: '700',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  priceText: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  priceCompare: {
    fontSize: 12,
    textDecorationLine: 'line-through',
    fontVariant: ['tabular-nums'],
  },
  nativeSegment: {
    height: 38,
  },
  segmentTrack: {
    flexDirection: 'row',
    position: 'relative',
    borderRadius: radii.full,
    padding: 3,
  },
  segmentActiveSlider: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 3,
    borderRadius: radii.full,
    borderWidth: 1,
    ...shadows.soft,
  },
  segmentOption: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  segmentTextActive: {
    fontWeight: '700',
  },
  formFieldWrap: {
    gap: 7,
  },
  formLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  formLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  formInputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderRadius: 14,
    paddingHorizontal: 16,
  },
  formInput: {
    flex: 1,
    paddingVertical: 13,
    fontSize: 15.5,
    fontWeight: '500',
  },
  formRightSlot: {
    marginLeft: 10,
  },
  formHelperText: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  formErrorText: {
    fontSize: 12.5,
    fontWeight: '500',
    lineHeight: 17,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 2,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  inputIcon: {
    marginRight: 10,
  },
  inputRightIcon: {
    marginLeft: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 15,
  },
  fieldError: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 2,
  },
  largeHeader: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: 10,
  },
  largeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  largeHeaderCol: {
    flex: 1,
    gap: 2,
  },
  largeTitle: {
    fontSize: 31,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  largeSubtitle: {
    fontSize: 14,
    lineHeight: 19,
  },
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: 6,
    paddingBottom: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerTextCol: {
    flex: 1,
    gap: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 13,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.full,
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  sheetRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: spacing.md,
    paddingTop: 10,
    gap: 14,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 38,
    height: 4.5,
    borderRadius: radii.full,
    marginBottom: 4,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  centerBox: {
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  centerText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  emptyAction: {
    marginTop: spacing.sm,
    minWidth: 168,
  },
  skeletonList: {
    padding: spacing.md,
    gap: 14,
  },
  skeletonCard: {
    gap: 10,
  },
  businessSkeletonList: {
    gap: 16,
  },
  businessSkeletonCard: {
    padding: 0,
    overflow: 'hidden',
  },
  businessSkeletonBody: {
    padding: 16,
    gap: 10,
  },
  slotSkeletonWrap: {
    paddingHorizontal: spacing.md,
    paddingTop: 6,
    gap: 18,
  },
  slotSkeletonGroup: {
    gap: 10,
  },
  slotSkeletonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  errorBanner: {
    borderRadius: radii.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 19,
  },
  errorStateCard: {
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 24,
    paddingVertical: 28,
    alignItems: 'center',
    gap: 10,
    ...shadows.card,
  },
  errorStateHalo: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  errorStateTitle: {
    fontSize: 17.5,
    fontWeight: '700',
    letterSpacing: -0.25,
    textAlign: 'center',
  },
  errorStateDesc: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 280,
  },
  errorStateRetryBtn: {
    marginTop: 8,
    minWidth: 164,
    minHeight: 46,
    paddingHorizontal: 22,
    borderRadius: radii.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  errorStateRetryText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  toggleTouch: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  toggleDisabled: {
    opacity: 0.45,
  },
  toggleTrack: {
    width: 50,
    height: 30,
    borderRadius: 15,
    padding: 3,
    justifyContent: 'center',
    borderWidth: 1,
  },
  toggleThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
});
