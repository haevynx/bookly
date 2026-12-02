import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import {
  componentDimensions,
  lightColors,
  motionDuration,
  radii as sharedRadii,
  spacing as sharedSpacing,
  typography,
} from '@bookly/design-tokens';

/**
 * Apple SwiftUI / iOS 26-inspired warm grouped palette derived from @bookly/design-tokens.
 * Using a soft grouped canvas (#F4F3F0) allows pure-white (#FFFFFF) cards to elevate
 * gently without heavy 1px outlines around every box.
 */
export const colors = {
  background: '#F4F3F0',
  surface: lightColors.surface,
  surfaceMuted: '#ECEAE5',
  inputBg: '#EFECE7',
  segmentTrack: 'rgba(118, 118, 128, 0.12)',
  border: '#E5E2DC',
  borderSubtle: '#ECEAE5',
  borderStrong: '#D8D4CC',
  separator: 'rgba(60, 60, 67, 0.12)',

  textPrimary: lightColors.textPrimary,
  textSecondary: lightColors.textSecondary,
  textMuted: lightColors.textMuted,

  primary: lightColors.primary,
  primaryPressed: lightColors.primaryHover,
  brand: lightColors.accent,
  brandHover: lightColors.accentHover,
  brandLight: '#DC724E',
  brandSurface: '#FBF1EC',

  secondary: lightColors.secondary,
  secondarySurface: lightColors.secondarySoft,

  success: lightColors.success,
  successSurface: lightColors.successSoft,
  warning: lightColors.warning,
  warningSurface: lightColors.warningSoft,
  info: lightColors.info,
  infoSurface: lightColors.infoSoft,
  danger: lightColors.error,
  dangerSurface: lightColors.errorSoft,
  white: '#FFFFFF',
  overlay: 'rgba(22, 21, 20, 0.42)',
} as const;

export const spacing = {
  xs: sharedSpacing[1],
  sm: sharedSpacing[2],
  md: sharedSpacing[4],
  lg: sharedSpacing[6],
  xl: sharedSpacing[8],
  scale: sharedSpacing,
} as const;

export const radii = {
  xs: sharedRadii.xs,
  sm: 10,
  md: 14,
  lg: 20,
  xl: 24,
  full: sharedRadii.full,
} as const;

export const HAIRLINE = StyleSheet.hairlineWidth;

/**
 * Generous bottom scroll clearance on root tabs so scrollable content clears
 * both Apple's floating iOS 26 Liquid Glass tab bar and Bookly's floating Android capsule dock.
 */
export const TAB_BAR_BOTTOM_INSET = Platform.OS === 'ios' ? 112 : 108;

export const iconSizes = {
  xs: componentDimensions.iconXs,
  sm: componentDimensions.iconSm,
  md: componentDimensions.iconMd,
  lg: componentDimensions.iconLg,
} as const;

export const shadows = {
  card: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#161514',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.045,
      shadowRadius: 12,
    },
    android: {
      elevation: 2,
      shadowColor: 'rgba(22, 21, 20, 0.24)',
    },
    default: {},
  }),
  soft: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#161514',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 6,
    },
    android: {
      elevation: 2,
      shadowColor: 'rgba(22, 21, 20, 0.22)',
    },
    default: {},
  }),
  floating: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#161514',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.09,
      shadowRadius: 20,
    },
    android: {
      elevation: 8,
      shadowColor: 'rgba(22, 21, 20, 0.32)',
    },
    default: {},
  }),
} as const;

export { componentDimensions, motionDuration, typography };
