import React from 'react';
import {
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  isLiquidGlassSupported,
  LiquidGlassView,
} from '@callstack/liquid-glass';
import { shadows } from '../theme/tokens';

interface GlassSurfaceProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Liquid glass material style on iOS 26+ */
  effect?: 'clear' | 'regular' | 'none';
  /** Interactive grow & shimmer touch response on iOS 26+ */
  interactive?: boolean;
  /** Fallback and tint color scheme */
  fallbackTone?: 'light' | 'dark';
  /** Optional subtle tint overlay for legibility over bright imagery */
  tintColor?: string;
}

/**
 * Adaptive Apple iOS 26 Liquid Glass surface (`UIGlassEffect` via `@callstack/liquid-glass`)
 * with crisp elevated translucency fallback on iOS < 26 and Android.
 */
export function GlassSurface({
  children,
  style,
  effect = 'regular',
  interactive = false,
  fallbackTone = 'light',
  tintColor,
}: GlassSurfaceProps): React.JSX.Element {
  if (isLiquidGlassSupported) {
    return (
      <LiquidGlassView
        effect={effect}
        interactive={interactive}
        colorScheme={fallbackTone}
        tintColor={tintColor}
        style={[styles.base, style]}
      >
        {children}
      </LiquidGlassView>
    );
  }

  return (
    <View
      style={[
        styles.base,
        fallbackTone === 'dark' ? styles.fallbackDark : styles.fallbackLight,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
  },
  fallbackLight: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(22, 21, 20, 0.09)',
    ...shadows.soft,
  },
  fallbackDark: {
    backgroundColor: 'rgba(22, 21, 20, 0.72)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
});
