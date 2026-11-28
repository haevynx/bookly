/**
 * Bookly Typography Tokens
 *
 * Deliberate Vietnamese-first typeface system:
 * - Primary UI & Editorial: Be Vietnam Pro (native Vietnamese diacritics, modern humanist balance)
 * - Dense Admin Data / Tables: Inter (crisp optical clarity at 12-14px, native tabular numerals)
 * Restricted to 4 intentional weights: 400 (Regular), 500 (Medium), 600 (SemiBold), 700 (Bold).
 */

export const fontFamilies = {
  web: {
    brand: "'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif",
    sans: "'Inter', 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif",
    mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  },
  native: {
    regular: 'BeVietnamPro-Regular',
    medium: 'BeVietnamPro-Medium',
    semibold: 'BeVietnamPro-SemiBold',
    bold: 'BeVietnamPro-Bold',
    systemFallback: 'System',
  },
} as const;

export const fontWeights = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

export interface TypeScaleToken {
  fontSize: number;
  lineHeight: number;
  fontWeight: (typeof fontWeights)[keyof typeof fontWeights];
  letterSpacing: number;
  tabularNums?: boolean;
}

export const typography = {
  display: {
    fontSize: 32,
    lineHeight: 40,
    fontWeight: fontWeights.bold,
    letterSpacing: -0.64,
  },
  h1: {
    fontSize: 24,
    lineHeight: 32,
    fontWeight: fontWeights.bold,
    letterSpacing: -0.48,
  },
  h2: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: fontWeights.semibold,
    letterSpacing: -0.3,
  },
  h3: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: fontWeights.semibold,
    letterSpacing: -0.17,
  },
  h4: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: fontWeights.semibold,
    letterSpacing: -0.1,
  },
  bodyLg: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: fontWeights.regular,
    letterSpacing: 0,
  },
  body: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: fontWeights.regular,
    letterSpacing: 0,
  },
  bodySm: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: fontWeights.regular,
    letterSpacing: 0,
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: fontWeights.medium,
    letterSpacing: 0.1,
  },
  label: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: fontWeights.semibold,
    letterSpacing: 0.6,
  },
  button: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: fontWeights.semibold,
    letterSpacing: 0,
  },
  numericLg: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: fontWeights.bold,
    letterSpacing: -0.4,
    tabularNums: true,
  },
  numeric: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: fontWeights.semibold,
    letterSpacing: 0,
    tabularNums: true,
  },
} as const satisfies Record<string, TypeScaleToken>;
