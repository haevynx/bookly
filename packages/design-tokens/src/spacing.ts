/**
 * Bookly Spacing, Sizing & Layout Tokens
 * Strict rhythm: 4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48 / 64
 */

export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

export const componentDimensions = {
  touchTargetMinIos: 44,
  touchTargetMinAndroid: 48,
  buttonHeightSm: 36,
  buttonHeightMd: 42,
  buttonHeightLg: 48,
  inputHeightSm: 36,
  inputHeightMd: 42,
  inputHeightLg: 48,
  adminSidebarWidth: 248,
  adminSidebarCollapsedWidth: 68,
  adminTopbarHeight: 56,
  adminMaxContentWidth: 1320,
  mobileTabBarHeightIos: 84,
  mobileTabBarHeightAndroid: 64,
  iconXs: 14,
  iconSm: 16,
  iconMd: 20,
  iconLg: 24,
} as const;

export const breakpoints = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1440,
} as const;
