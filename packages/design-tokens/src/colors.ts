/**
 * Bookly Color System — Primitive & Semantic Tokens
 *
 * Brand Direction: Editorial Restraint & Warm Craftsmanship
 * Scales smoothly from Barber Shop & Hair Salon to Nail, Spa, Massage & Skincare.
 * All normal text pairs meet WCAG 2.1 AA (>= 4.5:1) in both Light and Dark themes.
 */

export const primitiveColors = {
  // Warm Neutral Scale (Stone/Ink undertones — crisp, calm, editorial)
  neutral: {
    0: '#FFFFFF',
    50: '#FAFAF9',
    100: '#F5F4F1',
    150: '#ECEAE4',
    200: '#E5E2DC',
    300: '#D4D0C8',
    400: '#A39E93',
    500: '#767168',
    600: '#57534C',
    700: '#3D3A35',
    800: '#262421',
    850: '#1D1B19',
    900: '#161514',
    950: '#0E0D0C',
  },

  // Signature Accent — Burnished Terracotta / Clay (warm, human, cross-beauty)
  terracotta: {
    50: '#FDF4F0',
    100: '#FBE5DC',
    200: '#F5C7B6',
    300: '#EB9E83',
    400: '#DC724E',
    500: '#C45732',
    600: '#A94624', // Primary accessible accent on white (5.4:1 contrast)
    700: '#8D381B',
    800: '#732E17',
    900: '#5C2514',
  },

  // Secondary Wellness Accent — Mineral Sage (availability, calm, future Spa/Skincare)
  sage: {
    50: '#F2F6F4',
    100: '#E0ECE7',
    200: '#C1D8CF',
    500: '#497366',
    600: '#395C51', // Accessible on white (7.4:1 contrast)
    700: '#2E4A41',
  },

  // Semantic Scales
  green: {
    50: '#F0FDF4',
    100: '#DCFCE7',
    600: '#16A34A',
    700: '#15803D',
    400: '#4ADE80',
  },
  amber: {
    50: '#FFFBEB',
    100: '#FEF3C7',
    600: '#D97706',
    700: '#B45309',
    400: '#FBBF24',
  },
  red: {
    50: '#FEF2F2',
    100: '#FEE2E2',
    600: '#DC2626',
    700: '#B91C1C',
    400: '#F87171',
  },
  blue: {
    50: '#EFF6FF',
    100: '#DBEAFE',
    600: '#2563EB',
    700: '#1D4ED8',
    400: '#60A5FA',
  },
} as const;

export interface SemanticColorTheme {
  // Backgrounds & Surfaces
  bgCanvas: string;
  bgSubtle: string;
  bgMuted: string;
  surface: string;
  surfaceElevated: string;
  surfaceOverlay: string;

  // Borders
  borderSubtle: string;
  borderDefault: string;
  borderStrong: string;
  borderFocus: string;

  // Typography
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;
  textBrand: string;

  // Brand & Interactive
  primary: string;
  primaryHover: string;
  primaryForeground: string;
  accent: string;
  accentHover: string;
  accentSoft: string;
  accentForeground: string;
  secondary: string;
  secondarySoft: string;

  // Status Semantics
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  error: string;
  errorSoft: string;
  info: string;
  infoSoft: string;
}

export const lightColors: SemanticColorTheme = {
  bgCanvas: primitiveColors.neutral[50],
  bgSubtle: primitiveColors.neutral[100],
  bgMuted: primitiveColors.neutral[150],
  surface: primitiveColors.neutral[0],
  surfaceElevated: primitiveColors.neutral[0],
  surfaceOverlay: 'rgba(22, 21, 20, 0.48)',

  borderSubtle: primitiveColors.neutral[150],
  borderDefault: primitiveColors.neutral[200],
  borderStrong: primitiveColors.neutral[300],
  borderFocus: primitiveColors.terracotta[600],

  textPrimary: primitiveColors.neutral[900],
  textSecondary: primitiveColors.neutral[600],
  textMuted: primitiveColors.neutral[500],
  textInverse: primitiveColors.neutral[0],
  textBrand: primitiveColors.terracotta[600],

  primary: primitiveColors.neutral[900],
  primaryHover: primitiveColors.neutral[800],
  primaryForeground: primitiveColors.neutral[0],
  accent: primitiveColors.terracotta[600],
  accentHover: primitiveColors.terracotta[700],
  accentSoft: primitiveColors.terracotta[50],
  accentForeground: primitiveColors.neutral[0],
  secondary: primitiveColors.sage[600],
  secondarySoft: primitiveColors.sage[50],

  success: primitiveColors.green[700],
  successSoft: primitiveColors.green[50],
  warning: primitiveColors.amber[700],
  warningSoft: primitiveColors.amber[50],
  error: primitiveColors.red[700],
  errorSoft: primitiveColors.red[50],
  info: primitiveColors.blue[700],
  infoSoft: primitiveColors.blue[50],
};

export const darkColors: SemanticColorTheme = {
  bgCanvas: primitiveColors.neutral[950],
  bgSubtle: primitiveColors.neutral[900],
  bgMuted: primitiveColors.neutral[850],
  surface: primitiveColors.neutral[900],
  surfaceElevated: primitiveColors.neutral[850],
  surfaceOverlay: 'rgba(0, 0, 0, 0.68)',

  borderSubtle: primitiveColors.neutral[850],
  borderDefault: primitiveColors.neutral[800],
  borderStrong: primitiveColors.neutral[700],
  borderFocus: primitiveColors.terracotta[400],

  textPrimary: primitiveColors.neutral[50],
  textSecondary: primitiveColors.neutral[300],
  textMuted: primitiveColors.neutral[400],
  textInverse: primitiveColors.neutral[950],
  textBrand: primitiveColors.terracotta[400],

  primary: primitiveColors.neutral[50],
  primaryHover: primitiveColors.neutral[150],
  primaryForeground: primitiveColors.neutral[950],
  accent: primitiveColors.terracotta[400],
  accentHover: primitiveColors.terracotta[300],
  accentSoft: 'rgba(220, 114, 78, 0.14)',
  accentForeground: primitiveColors.neutral[950],
  secondary: primitiveColors.sage[500],
  secondarySoft: 'rgba(73, 115, 102, 0.16)',

  success: primitiveColors.green[400],
  successSoft: 'rgba(74, 222, 128, 0.12)',
  warning: primitiveColors.amber[400],
  warningSoft: 'rgba(251, 191, 36, 0.12)',
  error: primitiveColors.red[400],
  errorSoft: 'rgba(248, 113, 113, 0.12)',
  info: primitiveColors.blue[400],
  infoSoft: 'rgba(96, 165, 250, 0.12)',
};
