import React, { createContext, useContext, useEffect, useMemo } from 'react';
import {
  Appearance,
  StatusBar,
  useColorScheme,
} from 'react-native';
import {
  DarkTheme,
  DefaultTheme,
  type Theme as NavigationTheme,
} from '@react-navigation/native';
import { darkColors, lightColors } from '@bookly/design-tokens';
import { APP_FONT_FAMILY } from '../components/Text';
import {
  type ThemePreference,
  useAppStore,
} from '../store/useAppStore';

export interface AppColorPalette {
  background: string;
  surface: string;
  surfaceMuted: string;
  inputBg: string;
  segmentTrack: string;
  border: string;
  borderSubtle: string;
  borderStrong: string;
  separator: string;

  textPrimary: string;
  textSecondary: string;
  textMuted: string;

  primary: string;
  primaryPressed: string;
  primaryForeground: string;
  brand: string;
  brandHover: string;
  brandLight: string;
  brandSurface: string;

  secondary: string;
  secondarySurface: string;

  success: string;
  successSurface: string;
  warning: string;
  warningSurface: string;
  info: string;
  infoSurface: string;
  danger: string;
  dangerSurface: string;
  white: string;
  overlay: string;
}

export const lightPalette: AppColorPalette = {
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
  primaryForeground: '#FFFFFF',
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
};

export const darkPalette: AppColorPalette = {
  background: '#0F0E0D',
  surface: '#1A1816',
  surfaceMuted: '#262320',
  inputBg: '#23201D',
  segmentTrack: 'rgba(255, 255, 255, 0.10)',
  border: '#2E2B27',
  borderSubtle: '#25221F',
  borderStrong: '#3C3833',
  separator: 'rgba(255, 255, 255, 0.12)',

  textPrimary: darkColors.textPrimary,
  textSecondary: darkColors.textSecondary,
  textMuted: darkColors.textMuted,

  primary: darkColors.primary,
  primaryPressed: darkColors.primaryHover,
  primaryForeground: '#0F0E0D',
  brand: '#D66439',
  brandHover: '#E4784F',
  brandLight: '#EE8B66',
  brandSurface: 'rgba(214, 100, 57, 0.16)',

  secondary: darkColors.secondary,
  secondarySurface: darkColors.secondarySoft,

  success: darkColors.success,
  successSurface: darkColors.successSoft,
  warning: darkColors.warning,
  warningSurface: darkColors.warningSoft,
  info: darkColors.info,
  infoSurface: darkColors.infoSoft,
  danger: darkColors.error,
  dangerSurface: darkColors.errorSoft,
  white: '#FFFFFF',
  overlay: 'rgba(0, 0, 0, 0.68)',
};

interface ThemeContextValue {
  mode: 'light' | 'dark';
  isDark: boolean;
  preference: ThemePreference;
  colors: AppColorPalette;
  navigationTheme: NavigationTheme;
  setPreference: (pref: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'light',
  isDark: false,
  preference: 'system',
  colors: lightPalette,
  navigationTheme: DefaultTheme,
  setPreference: () => undefined,
});

export function ThemeProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const systemScheme = useColorScheme();
  const preference = useAppStore((s) => s.themePreference);
  const setPreference = useAppStore((s) => s.setThemePreference);

  const mode: 'light' | 'dark' =
    preference === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : preference;

  const isDark = mode === 'dark';

  // Sync native UIKit/Android appearance (UITabBar Liquid Glass, UISegmentedControl, Alerts, Keyboard)
  useEffect(() => {
    try {
      Appearance.setColorScheme(
        preference === 'system' ? 'unspecified' : preference,
      );
    } catch {
      // Graceful fallback on platforms where setColorScheme is unavailable
    }
  }, [preference]);

  const value = useMemo<ThemeContextValue>(() => {
    const palette = isDark ? darkPalette : lightPalette;
    const baseNav = isDark ? DarkTheme : DefaultTheme;
    const navigationTheme: NavigationTheme = {
      ...baseNav,
      colors: {
        ...baseNav.colors,
        primary: palette.brand,
        background: palette.background,
        card: palette.surface,
        text: palette.textPrimary,
        border: palette.border,
        notification: palette.danger,
      },
      fonts: {
        regular: {
          fontFamily: APP_FONT_FAMILY,
          fontWeight: '400',
        },
        medium: {
          fontFamily: APP_FONT_FAMILY,
          fontWeight: '500',
        },
        bold: {
          fontFamily: APP_FONT_FAMILY,
          fontWeight: '700',
        },
        heavy: {
          fontFamily: APP_FONT_FAMILY,
          fontWeight: '800',
        },
      },
    };
    return {
      mode,
      isDark,
      preference,
      colors: palette,
      navigationTheme,
      setPreference,
    };
  }, [isDark, mode, preference, setPreference]);

  return (
    <ThemeContext.Provider value={value}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
