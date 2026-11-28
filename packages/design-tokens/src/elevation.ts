/**
 * Bookly Radius, Borders, Elevation, Opacity & Z-Index Tokens
 * Restrained corners & hairline borders — avoid bubbly or over-shadowed surfaces.
 */

export const radii = {
  none: 0,
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  full: 9999,
} as const;

export const borderWidths = {
  none: 0,
  hairline: 1,
  strong: 1.5,
  focus: 2,
} as const;

export const opacity = {
  disabled: 0.45,
  muted: 0.72,
  overlayLight: 0.48,
  overlayDark: 0.68,
} as const;

export const zIndex = {
  base: 0,
  sticky: 10,
  header: 20,
  sidebar: 30,
  dropdown: 40,
  modal: 50,
  toast: 60,
  tooltip: 70,
} as const;

export const shadows = {
  web: {
    none: 'none',
    xs: '0 1px 2px rgba(22, 21, 20, 0.04)',
    sm: '0 1px 3px rgba(22, 21, 20, 0.06), 0 1px 2px rgba(22, 21, 20, 0.04)',
    md: '0 8px 24px -6px rgba(22, 21, 20, 0.10), 0 2px 6px -2px rgba(22, 21, 20, 0.05)',
    lg: '0 20px 44px -12px rgba(14, 13, 12, 0.22)',
  },
  native: {
    none: {
      shadowColor: 'transparent',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
    xs: {
      shadowColor: '#161514',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 3,
      elevation: 1,
    },
    sm: {
      shadowColor: '#161514',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 2,
    },
    md: {
      shadowColor: '#161514',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.1,
      shadowRadius: 18,
      elevation: 5,
    },
  },
} as const;
