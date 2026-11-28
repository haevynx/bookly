import React, { useId } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { colors, shadows } from '../theme/tokens';

export type BooklyLogoVariant = 'obsidian' | 'terracotta' | 'glass';

interface BooklyLogoProps {
  size?: number;
  variant?: BooklyLogoVariant;
  elevated?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Bespoke Apple-style Bookly App Icon & Brand Mark:
 * - True continuous Apple squircle (superellipse) silhouette
 * - Multi-plane layered depth (obsidian/terracotta base, warm radial glow, top-to-bottom specular glass rim)
 * - Custom sculptural geometric "B" ribbon monogram evoking both an appointment arch and precision shear loops,
 *   crowned by a four-point terracotta atelier spark.
 */
export function BooklyLogo({
  size = 56,
  variant = 'obsidian',
  elevated = true,
  style,
}: BooklyLogoProps): React.JSX.Element {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const bgGradId = `bkBg_${uid}`;
  const glowGradId = `bkGlow_${uid}`;
  const rimGradId = `bkRim_${uid}`;
  const markGradId = `bkMark_${uid}`;
  const sparkGradId = `bkSpark_${uid}`;

  const isTerracotta = variant === 'terracotta';
  const isGlass = variant === 'glass';

  return (
    <View
      style={[
        { width: size, height: size },
        elevated && styles.elevated,
        style,
      ]}
      accessibilityLabel="Logo Bookly"
      accessibilityRole="image"
    >
      <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
        <Defs>
          {/* Base Plane Gradient */}
          <LinearGradient id={bgGradId} x1="14" y1="8" x2="106" y2="114" gradientUnits="userSpaceOnUse">
            <Stop
              offset="0%"
              stopColor={
                isTerracotta ? '#D6653B' : isGlass ? '#FFFFFF' : '#2A2724'
              }
              stopOpacity={isGlass ? '0.28' : '1'}
            />
            <Stop
              offset="55%"
              stopColor={
                isTerracotta ? '#A94624' : isGlass ? '#FFFFFF' : '#191715'
              }
              stopOpacity={isGlass ? '0.18' : '1'}
            />
            <Stop
              offset="100%"
              stopColor={
                isTerracotta ? '#7C2E14' : isGlass ? '#FFFFFF' : '#100F0E'
              }
              stopOpacity={isGlass ? '0.10' : '1'}
            />
          </LinearGradient>

          {/* Subtle Atmospheric Optical Glow */}
          <RadialGradient id={glowGradId} cx="28%" cy="22%" r="72%">
            <Stop
              offset="0%"
              stopColor={isTerracotta ? '#FFB08E' : '#DC724E'}
              stopOpacity={isGlass ? '0.26' : isTerracotta ? '0.35' : '0.32'}
            />
            <Stop offset="65%" stopColor="#A94624" stopOpacity="0.06" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>

          {/* Apple Specular Rim Highlight */}
          <LinearGradient id={rimGradId} x1="60" y1="2" x2="60" y2="118" gradientUnits="userSpaceOnUse">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={isGlass ? '0.55' : '0.34'} />
            <Stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.08" />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.03" />
          </LinearGradient>

          {/* Luminous Ivory Foreground Monogram */}
          <LinearGradient id={markGradId} x1="34" y1="26" x2="88" y2="96" gradientUnits="userSpaceOnUse">
            <Stop offset="0%" stopColor="#FFFFFF" />
            <Stop offset="100%" stopColor="#F3E8E1" />
          </LinearGradient>

          {/* Accent Precision Spark */}
          <LinearGradient id={sparkGradId} x1="68" y1="30" x2="86" y2="48" gradientUnits="userSpaceOnUse">
            <Stop offset="0%" stopColor={isTerracotta ? '#FFF5EE' : '#F3946E'} />
            <Stop offset="100%" stopColor={isTerracotta ? '#FFD6C2' : '#C85830'} />
          </LinearGradient>
        </Defs>

        {/* Continuous Apple Squircle (Superellipse) */}
        <Path
          d="M 60 3 C 96 3 117 14 117 60 C 117 106 96 117 60 117 C 24 117 3 106 3 60 C 3 14 24 3 60 3 Z"
          fill={`url(#${bgGradId})`}
        />
        <Path
          d="M 60 3 C 96 3 117 14 117 60 C 117 106 96 117 60 117 C 24 117 3 106 3 60 C 3 14 24 3 60 3 Z"
          fill={`url(#${glowGradId})`}
        />
        <Path
          d="M 60 4 C 95.2 4 116 14.8 116 60 C 116 105.2 95.2 116 60 116 C 24.8 116 4 105.2 4 60 C 4 14.8 24.8 4 60 4 Z"
          stroke={`url(#${rimGradId})`}
          strokeWidth="1.5"
        />

        {/* Sculptural Vertical Stem + Lower Arch of Bespoke "B" */}
        <Path
          d="M 38 30 C 38 27.2 40.2 25 43 25 L 59 25 C 71.5 25 79.5 31.8 79.5 41.8 C 79.5 48.8 75.2 54.2 68.4 56.6 C 77.6 58.6 84 65.8 84 75.4 C 84 87.2 74.6 95 59.8 95 L 43 95 C 40.2 95 38 92.8 38 90 Z M 51.5 36.2 L 51.5 52.6 L 58.6 52.6 C 63.8 52.6 66.8 49.4 66.8 44.4 C 66.8 39.2 63.8 36.2 58.6 36.2 Z M 51.5 63.2 L 51.5 83.6 L 60.4 83.6 C 66.8 83.6 70.6 79.8 70.6 73.4 C 70.6 67 66.8 63.2 60.4 63.2 Z"
          fill={`url(#${markGradId})`}
          fillRule="evenodd"
        />

        {/* Subtle Architectural Cut Accent & Four-Point Atelier Spark */}
        <Path
          d="M 85 26 C 85.4 31.2 87.8 33.6 93 34 C 87.8 34.4 85.4 36.8 85 42 C 84.6 36.8 82.2 34.4 77 34 C 82.2 33.6 84.6 31.2 85 26 Z"
          fill={`url(#${sparkGradId})`}
        />
        <Circle
          cx="85"
          cy="34"
          r="2.1"
          fill={isTerracotta ? '#FFFFFF' : '#FFE4D6'}
          opacity={0.9}
        />
      </Svg>
    </View>
  );
}

/**
 * Horizontal brand lockup combining the bespoke Apple squircle emblem and crisp wordmark.
 */
export function BooklyWordmark({
  size = 34,
  tone = 'dark',
  variant = 'obsidian',
}: {
  size?: number;
  tone?: 'dark' | 'light';
  variant?: BooklyLogoVariant;
}): React.JSX.Element {
  return (
    <View style={styles.lockup}>
      <BooklyLogo size={size} variant={variant} elevated={false} />
      <Text
        style={[
          styles.wordmark,
          { fontSize: Math.round(size * 0.62) },
          tone === 'light' && styles.wordmarkLight,
        ]}
      >
        Bookly
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  elevated: {
    ...shadows.floating,
  },
  lockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  wordmark: {
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.6,
  },
  wordmarkLight: {
    color: colors.white,
  },
});
