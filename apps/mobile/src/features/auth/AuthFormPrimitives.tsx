import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';
import { colors, HAIRLINE, radii, shadows } from '../../shared/theme/tokens';

/**
 * Pure Apple SwiftUI / iCloud Inset-Grouped Form Container:
 * Holds flush input rows separated by 0.5pt inset hairlines with zero nested gray boxes.
 */
export function AuthFormGroup({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return <View style={styles.group}>{children}</View>;
}

interface AuthFormRowProps extends TextInputProps {
  label: string;
  renderIcon: (focused: boolean) => React.ReactNode;
  rightSlot?: React.ReactNode;
  error?: string;
  isLast?: boolean;
}

export function AuthFormRow({
  label,
  renderIcon,
  rightSlot,
  error,
  isLast = false,
  onFocus,
  onBlur,
  style,
  ...rest
}: AuthFormRowProps): React.JSX.Element {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.rowWrap}>
      <View style={styles.rowInner}>
        <View style={styles.iconSlot}>{renderIcon(focused)}</View>
        <View style={styles.inputCol}>
          <Text
            style={[
              styles.microLabel,
              focused && styles.microLabelFocused,
              error ? styles.microLabelError : null,
            ]}
          >
            {label}
          </Text>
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
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </View>
        {rightSlot ? <View style={styles.rightSlot}>{rightSlot}</View> : null}
      </View>
      {!isLast ? <View style={styles.separator} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    overflow: 'hidden',
    ...shadows.card,
  },
  rowWrap: {
    backgroundColor: colors.surface,
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 64,
    gap: 12,
  },
  iconSlot: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputCol: {
    flex: 1,
    gap: 2,
  },
  microLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  microLabelFocused: {
    color: colors.brand,
  },
  microLabelError: {
    color: colors.danger,
  },
  input: {
    paddingVertical: 2,
    paddingHorizontal: 0,
    fontSize: 15.5,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  errorText: {
    fontSize: 12,
    color: colors.danger,
    fontWeight: '500',
    marginTop: 2,
  },
  rightSlot: {
    paddingLeft: 6,
  },
  separator: {
    height: HAIRLINE,
    backgroundColor: colors.separator,
    marginLeft: 52,
  },
});

export const authSharedStyles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  topBar: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 22,
  },
  heroBlock: {
    alignItems: 'center',
    gap: 8,
    paddingTop: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.6,
    textAlign: 'center',
    marginTop: 8,
  },
  subtitle: {
    fontSize: 14.5,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 300,
  },
  formStack: {
    gap: 14,
  },
  footerRow: {
    marginTop: 'auto',
    paddingTop: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  footerText: {
    fontSize: 14.5,
    color: colors.textSecondary,
  },
  footerLink: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.brand,
  },
  devChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
  },
  devChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});
