import React, { forwardRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  type TextInputProps,
  View,
} from 'react-native';
import { Text, TextInput } from '../../shared/components/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft2 } from '../../shared/components/Icons';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { FadeInView } from '../../shared/components/AnimatedPrimitives';
import { BooklyWordmark } from '../../shared/components/BooklyLogo';
import { IconButton } from '../../shared/components/ui';
import { colors as staticColors, radii, spacing } from '../../shared/theme/tokens';
import { useTheme } from '../../shared/theme/ThemeProvider';

/**
 * Unified Bookly Editorial Auth Shell:
 * Bridges the moody warm-obsidian atmosphere of Splash / Onboarding / Welcome
 * seamlessly into the airy warm-stone surface of the main Customer App.
 */
interface AuthScreenShellProps {
  title: string;
  subtitle: string;
  onBack: () => void;
  compact?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthScreenShell({
  title,
  subtitle,
  onBack,
  compact = false,
  children,
  footer,
}: AuthScreenShellProps): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />

      {/* Warm Obsidian Editorial Top Header Band */}
      <View
        style={[
          styles.headerBand,
          { paddingTop: insets.top + 8 },
          compact ? styles.headerBandCompact : styles.headerBandRegular,
        ]}
      >
        <Svg
          width="100%"
          height="100%"
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          <Defs>
            <RadialGradient id="authHeaderGlow" cx="88%" cy="18%" r="76%">
              <Stop offset="0%" stopColor="#D66439" stopOpacity="0.28" />
              <Stop offset="55%" stopColor="#AD4B22" stopOpacity="0.08" />
              <Stop offset="100%" stopColor="#141210" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect
            x="0"
            y="0"
            width="100%"
            height="100%"
            fill="url(#authHeaderGlow)"
          />
        </Svg>

        <View style={styles.topNavRow}>
          <IconButton
            useGlass
            tone="dark"
            onPress={onBack}
            accessibilityLabel="Quay lại"
          >
            <ArrowLeft2 size={20} color={colors.white} variant="Linear" />
          </IconButton>

          <BooklyWordmark size={28} tone="light" variant="obsidian" />
        </View>

        <FadeInView
          delay={0}
          style={[
            styles.headerCopy,
            compact ? styles.headerCopyCompact : styles.headerCopyRegular,
          ]}
        >
          <Text style={styles.headerTitle}>{title}</Text>
          <Text style={styles.headerSubtitle}>{subtitle}</Text>
        </FadeInView>
      </View>

      {/* Rising Warm-Stone / Dark Interactive Sheet */}
      <View style={[styles.sheet, { backgroundColor: colors.background }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={[
              styles.sheetScroll,
              { paddingBottom: Math.max(insets.bottom, 20) + 12 },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.sheetBody}>{children}</View>
            {footer ? <View style={styles.footerWrap}>{footer}</View> : null}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}

/**
 * Clean, Modern, Icon-Free Standalone Input Field (Apple Wallet / Stripe / Airbnb style):
 * Crisp sentence-case label, generous 52pt touch target, terracotta focus ring,
 * and accessible inline error messaging.
 */
export type AuthFieldRef = React.ComponentRef<typeof TextInput>;

export interface AuthFieldProps extends TextInputProps {
  label: string;
  labelRight?: React.ReactNode;
  rightSlot?: React.ReactNode;
  helperText?: string;
  error?: string;
}

export const AuthField = forwardRef<AuthFieldRef, AuthFieldProps>(
  function AuthField(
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
      <View style={styles.fieldWrap}>
        <View style={styles.labelRow}>
          <Text
            style={[
              styles.label,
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
            styles.inputShell,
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
            style={[styles.input, { color: colors.textPrimary }, style]}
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
          {rightSlot ? <View style={styles.rightSlot}>{rightSlot}</View> : null}
        </View>

        {error ? (
          <Text
            style={[styles.errorText, { color: colors.danger }]}
            accessibilityLiveRegion="polite"
          >
            {error}
          </Text>
        ) : helperText ? (
          <Text style={[styles.helperText, { color: colors.textMuted }]}>
            {helperText}
          </Text>
        ) : null}
      </View>
    );
  },
);

export const authSharedStyles = StyleSheet.create({
  formStack: {
    gap: 18,
  },
  ctaWrap: {
    marginTop: 6,
    gap: 12,
  },
  optionalTag: {
    fontSize: 12.5,
    fontWeight: '500',
    color: staticColors.textMuted,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  footerText: {
    fontSize: 14.5,
    color: staticColors.textSecondary,
  },
  footerLink: {
    fontSize: 14.5,
    fontWeight: '700',
    color: staticColors.brand,
  },
  devHintBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: radii.full,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#D6D0C7',
    backgroundColor: 'rgba(150, 145, 138, 0.12)',
  },
  devHintText: {
    fontSize: 13,
    fontWeight: '600',
    color: staticColors.textSecondary,
  },
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#141210',
  },
  flex: {
    flex: 1,
  },
  headerBand: {
    backgroundColor: '#141210',
    paddingHorizontal: spacing.lg,
  },
  headerBandRegular: {
    paddingBottom: 26,
  },
  headerBandCompact: {
    paddingBottom: 20,
  },
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerCopy: {
    gap: 6,
  },
  headerCopyRegular: {
    marginTop: 22,
  },
  headerCopyCompact: {
    marginTop: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: staticColors.white,
    letterSpacing: -0.6,
  },
  headerSubtitle: {
    fontSize: 14.5,
    color: 'rgba(255, 255, 255, 0.70)',
    lineHeight: 21,
  },
  sheet: {
    flex: 1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  sheetScroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: 26,
  },
  sheetBody: {
    gap: 20,
  },
  footerWrap: {
    marginTop: 'auto',
    paddingTop: 28,
  },
  fieldWrap: {
    gap: 7,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: {
    fontSize: 13.5,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderRadius: 14,
    paddingHorizontal: 16,
  },
  input: {
    flex: 1,
    paddingVertical: 13,
    fontSize: 15.5,
    fontWeight: '500',
  },
  rightSlot: {
    marginLeft: 10,
  },
  helperText: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '500',
    lineHeight: 17,
  },
});
