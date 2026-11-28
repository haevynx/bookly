import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft2,
  ArrowRight2,
  CloseCircle,
  Danger,
  MagicStar,
} from 'iconsax-react-nativejs';
import { colors, HAIRLINE, radii, shadows, spacing } from '../theme/tokens';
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
  const isDisabled = disabled || loading;
  const isLight = variant === 'secondary' || variant === 'ghost';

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
        variant === 'primary' && styles.buttonPrimary,
        variant === 'brand' && styles.buttonBrand,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'danger' && styles.buttonDanger,
        variant === 'ghost' && styles.buttonGhost,
        isDisabled && styles.buttonDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={isLight || isDisabled ? colors.textSecondary : colors.white}
        />
      ) : (
        <View style={styles.buttonContent}>
          {leftIcon}
          <Text
            style={[
              styles.buttonText,
              size === 'sm' && styles.buttonTextSm,
              isLight && styles.buttonTextDark,
              isDisabled && styles.buttonTextDisabled,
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
  tone = 'light',
  style,
}: {
  onPress: () => void;
  accessibilityLabel: string;
  children: React.ReactNode;
  useGlass?: boolean;
  tone?: 'light' | 'dark';
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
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
          fallbackTone={tone}
          tintColor={
            tone === 'dark'
              ? 'rgba(22, 21, 20, 0.42)'
              : 'rgba(255, 255, 255, 0.72)'
          }
          style={[
            styles.iconBtn,
            tone === 'light' && styles.iconBtnLightGlass,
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
      style={[styles.iconBtn, styles.iconBtnSolid, style]}
    >
      {children}
    </AnimatedPressable>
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
  return (
    <View
      style={[
        styles.stickyFooter,
        { paddingBottom: Math.max(insets.bottom, 16) },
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
  return (
    <View style={[styles.card, selected && styles.cardSelected, style]}>
      {children}
    </View>
  );
}

export function SettingsRow({
  icon,
  iconBg = colors.surfaceMuted,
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
  const content = (
    <View style={[styles.settingsRow, !isLast && styles.settingsRowBorder]}>
      <View style={[styles.settingsIconBox, { backgroundColor: iconBg }]}>
        {icon}
      </View>
      <View style={styles.settingsTextCol}>
        <Text
          style={[
            styles.settingsTitle,
            destructive && styles.settingsTitleDestructive,
          ]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.settingsSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? <Text style={styles.settingsValue}>{value}</Text> : null}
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
  return (
    <View style={styles.sectionLabelRow}>
      <Text style={styles.sectionLabelText}>{title}</Text>
      {trailing ? (
        <Text style={styles.sectionLabelTrailing}>{trailing}</Text>
      ) : null}
    </View>
  );
}

export function Avatar({
  name,
  size = 40,
}: {
  name: string;
  size?: number;
}): React.JSX.Element {
  const parts = name.trim().split(/\s+/);
  const initials =
    parts.length <= 1
      ? name.slice(0, 2).toUpperCase()
      : `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();

  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
      accessibilityLabel={name}
    >
      <Text style={[styles.avatarText, { fontSize: Math.round(size * 0.35) }]}>
        {initials}
      </Text>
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
  return (
    <View style={styles.priceRow}>
      <Text style={[styles.priceText, accent && styles.priceAccent]}>
        {formatVnd(amount)}
      </Text>
      {compareAtAmount && compareAtAmount !== amount ? (
        <Text style={styles.priceCompare}>{formatVnd(compareAtAmount)}</Text>
      ) : null}
    </View>
  );
}

// ============================================================================
// Apple SwiftUI Segmented Control (Picker(.segmented))
// ============================================================================

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ key: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
}): React.JSX.Element {
  return (
    <View style={styles.segmentTrack} accessibilityRole="tablist">
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <AnimatedPressable
            key={opt.key}
            scaleTo={0.98}
            onPress={() => onChange(opt.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.segmentOption, active && styles.segmentOptionActive]}
          >
            <Text
              style={[styles.segmentText, active && styles.segmentTextActive]}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
          </AnimatedPressable>
        );
      })}
    </View>
  );
}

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
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View
        style={[
          styles.inputWrap,
          focused && styles.inputWrapFocused,
          error ? styles.inputError : null,
        ]}
      >
        {leftIcon ? <View style={styles.inputIcon}>{leftIcon}</View> : null}
        <TextInput
          style={[styles.input, style]}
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
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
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
  return (
    <View style={styles.largeHeader}>
      <View style={styles.largeHeaderRow}>
        <View style={styles.largeHeaderCol}>
          {eyebrow}
          <Text style={styles.largeTitle} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.largeSubtitle} numberOfLines={2}>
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
  return (
    <View style={styles.header}>
      <View style={styles.headerRow}>
        {onBack ? (
          <IconButton
            onPress={onBack}
            accessibilityLabel="Quay lại"
            useGlass
            tone="light"
          >
            <ArrowLeft2 size={20} color={colors.textPrimary} variant="Linear" />
          </IconButton>
        ) : null}
        <View style={styles.headerTextCol}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.headerSubtitle} numberOfLines={1}>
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
// Apple-Style BottomSheetModal
// ============================================================================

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
}): React.JSX.Element {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.sheetOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheetContainer,
            { paddingBottom: Math.max(insets.bottom, 20) },
          ]}
        >
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <IconButton onPress={onClose} accessibilityLabel="Đóng">
              <CloseCircle
                size={20}
                color={colors.textSecondary}
                variant="Linear"
              />
            </IconButton>
          </View>
          {children}
        </View>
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
  return (
    <View style={styles.centerBox}>
      <ActivityIndicator size="large" color={colors.brand} />
      <Text style={styles.centerText}>{label}</Text>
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
  return (
    <View style={styles.centerBox}>
      <View style={styles.emptyIconCircle}>
        {icon ?? <MagicStar size={24} color={colors.brand} variant="Bulk" />}
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {description ? <Text style={styles.centerText}>{description}</Text> : null}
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
  return (
    <View style={styles.errorBanner} accessibilityRole="alert">
      <View style={styles.errorRow}>
        <Danger size={20} color={colors.danger} variant="Bold" />
        <Text style={styles.errorBannerText}>{message}</Text>
      </View>
      {onRetry ? (
        <AnimatedPressable
          onPress={onRetry}
          style={styles.errorRetryBtn}
          accessibilityRole="button"
          accessibilityLabel="Thử lại"
        >
          <Text style={styles.errorRetryText}>Thử lại</Text>
        </AnimatedPressable>
      ) : null}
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
  buttonPrimary: {
    backgroundColor: colors.primary,
  },
  buttonBrand: {
    backgroundColor: colors.brand,
  },
  buttonSecondary: {
    backgroundColor: colors.surfaceMuted,
  },
  buttonDanger: {
    backgroundColor: colors.danger,
  },
  buttonGhost: {
    backgroundColor: 'transparent',
  },
  buttonDisabled: {
    backgroundColor: '#E2DFD9',
  },
  buttonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  buttonTextSm: {
    fontSize: 13.5,
  },
  buttonTextDark: {
    color: colors.textPrimary,
  },
  buttonTextDisabled: {
    color: colors.textMuted,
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
  iconBtnSolid: {
    backgroundColor: colors.surfaceMuted,
  },
  stickyFooter: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.md,
    paddingTop: 14,
    gap: 10,
    ...shadows.floating,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    ...shadows.card,
  },
  cardSelected: {
    borderWidth: 1.5,
    borderColor: colors.brand,
    backgroundColor: colors.brandSurface,
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  settingsRowBorder: {
    borderBottomWidth: HAIRLINE,
    borderBottomColor: colors.separator,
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
    color: colors.textPrimary,
  },
  settingsTitleDestructive: {
    color: colors.danger,
  },
  settingsSubtitle: {
    fontSize: 12.5,
    color: colors.textMuted,
  },
  settingsValue: {
    fontSize: 14,
    color: colors.textMuted,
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
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sectionLabelTrailing: {
    fontSize: 12.5,
    fontWeight: '500',
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  avatar: {
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  priceText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  priceAccent: {
    color: colors.brand,
  },
  priceCompare: {
    fontSize: 12,
    color: colors.textMuted,
    textDecorationLine: 'line-through',
    fontVariant: ['tabular-nums'],
  },
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: colors.segmentTrack,
    borderRadius: radii.full,
    padding: 3,
    gap: 2,
  },
  segmentOption: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentOptionActive: {
    backgroundColor: colors.surface,
    ...shadows.soft,
  },
  segmentText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  segmentTextActive: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginLeft: 2,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
    borderRadius: radii.md,
    backgroundColor: colors.inputBg,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  inputWrapFocused: {
    backgroundColor: colors.surface,
    borderColor: colors.brand,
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
    color: colors.textPrimary,
  },
  inputError: {
    borderColor: colors.danger,
    backgroundColor: colors.surface,
  },
  fieldError: {
    fontSize: 12,
    color: colors.danger,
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
    color: colors.textPrimary,
    letterSpacing: -0.7,
  },
  largeSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: 6,
    paddingBottom: 10,
    backgroundColor: colors.background,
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
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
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
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.overlay,
  },
  sheetContainer: {
    backgroundColor: colors.surface,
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
    backgroundColor: colors.borderStrong,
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
    color: colors.textPrimary,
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
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: radii.full,
    backgroundColor: colors.brandSurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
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
  errorBanner: {
    backgroundColor: colors.dangerSurface,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorBannerText: {
    flex: 1,
    color: colors.danger,
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 19,
  },
  errorRetryBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.full,
    backgroundColor: colors.white,
    borderWidth: HAIRLINE,
    borderColor: 'rgba(185, 28, 28, 0.25)',
  },
  errorRetryText: {
    color: colors.danger,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
