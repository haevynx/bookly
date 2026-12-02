import React, { useId } from 'react';
import {
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Text } from './Text';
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
 * Bespoke Apple HIG / iOS 26-inspired Bookly Brand Emblem ("Precision Crest"):
 * - Zero text/letters, pure iconic geometric silhouette readable at 24pt–1024pt
 * - Continuous Apple squircle (superellipse) with multi-plane depth & specular top rim
 * - Open warm-ivory dial arch (salon mirror & open booking slot) with ghosted precision track
 * - Interlocking 90° tapered blades poised at 10:15 & 1:30 — uniting precision grooming shears,
 *   watchmaker appointment hands, and a confirmed checkmark breaking cleanly through the ring
 * - Machined watchmaker/shear center pivot jewel binding the layered planes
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
  const bounceGradId = `bkBounce_${uid}`;
  const rimGradId = `bkRim_${uid}`;
  const ringGradId = `bkRing_${uid}`;
  const armGradId = `bkArm_${uid}`;
  const bladeGradId = `bkBlade_${uid}`;
  const sheenGradId = `bkSheen_${uid}`;

  const isTerracotta = variant === 'terracotta';
  const isGlass = variant === 'glass';

  return (
    <View
      style={[
        { width: size, height: size },
        elevated && styles.elevated,
        style,
      ]}
      accessibilityLabel="Biểu tượng Bookly"
      accessibilityRole="image"
    >
      <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
        <Defs>
          {/* Layer 1: Base Squircle Plane */}
          <LinearGradient
            id={bgGradId}
            x1="16"
            y1="6"
            x2="104"
            y2="114"
            gradientUnits="userSpaceOnUse"
          >
            <Stop
              offset="0%"
              stopColor={
                isTerracotta ? '#D8663B' : isGlass ? '#FFFFFF' : '#2B2724'
              }
              stopOpacity={isGlass ? '0.24' : '1'}
            />
            <Stop
              offset="52%"
              stopColor={
                isTerracotta ? '#AD4824' : isGlass ? '#FFFFFF' : '#181614'
              }
              stopOpacity={isGlass ? '0.16' : '1'}
            />
            <Stop
              offset="100%"
              stopColor={
                isTerracotta ? '#7C2E14' : isGlass ? '#FFFFFF' : '#0E0D0C'
              }
              stopOpacity={isGlass ? '0.09' : '1'}
            />
          </LinearGradient>

          {/* Upper-Right Warm Copper Optical Glow */}
          <RadialGradient id={glowGradId} cx="72%" cy="26%" r="68%">
            <Stop
              offset="0%"
              stopColor={isTerracotta ? '#FFB696' : '#E27349'}
              stopOpacity={isGlass ? '0.24' : isTerracotta ? '0.32' : '0.34'}
            />
            <Stop offset="52%" stopColor="#AD4B22" stopOpacity="0.10" />
            <Stop offset="100%" stopColor="#0E0D0C" stopOpacity="0" />
          </RadialGradient>

          {/* Soft Lower-Left Bounce Light */}
          <RadialGradient id={bounceGradId} cx="28%" cy="84%" r="55%">
            <Stop offset="0%" stopColor="#F3EAE2" stopOpacity="0.09" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>

          {/* Apple iOS 26 Top-Lit Specular Glass Rim */}
          <LinearGradient
            id={rimGradId}
            x1="60"
            y1="2"
            x2="60"
            y2="118"
            gradientUnits="userSpaceOnUse"
          >
            <Stop
              offset="0%"
              stopColor="#FFFFFF"
              stopOpacity={isGlass ? '0.52' : '0.34'}
            />
            <Stop offset="42%" stopColor="#FFFFFF" stopOpacity="0.09" />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.04" />
          </LinearGradient>

          {/* Layer 2: Warm Ivory Sculpted Dial Arch */}
          <LinearGradient
            id={ringGradId}
            x1="24"
            y1="28"
            x2="90"
            y2="96"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor="#FFFFFF" />
            <Stop offset="58%" stopColor="#F4ECE5" />
            <Stop offset="100%" stopColor="#DCD1C7" />
          </LinearGradient>

          {/* Layer 3: Satin Pearl Counter-Blade (10:15 Poise) */}
          <LinearGradient
            id={armGradId}
            x1="42"
            y1="46"
            x2="60"
            y2="64"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor="#FFFFFF" />
            <Stop offset="100%" stopColor="#E4D9CF" />
          </LinearGradient>

          {/* Layer 4: Hero Terracotta Copper Glass Blade (1:30 Sweep) */}
          <LinearGradient
            id={bladeGradId}
            x1="94"
            y1="26"
            x2="52"
            y2="68"
            gradientUnits="userSpaceOnUse"
          >
            <Stop
              offset="0%"
              stopColor={isTerracotta ? '#FFF5EE' : '#F59870'}
            />
            <Stop
              offset="44%"
              stopColor={isTerracotta ? '#FFE2D2' : '#D56036'}
            />
            <Stop
              offset="100%"
              stopColor={isTerracotta ? '#F2B99C' : '#9E3B1A'}
            />
          </LinearGradient>

          {/* Top Bevel Specular Catchlight on Hero Blade */}
          <LinearGradient
            id={sheenGradId}
            x1="91"
            y1="27"
            x2="58"
            y2="58"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor="#FFF0E7" stopOpacity="0.78" />
            <Stop offset="100%" stopColor="#FFF0E7" stopOpacity="0" />
          </LinearGradient>
        </Defs>

        {/* Continuous Apple Squircle Silhouette */}
        <Path
          d="M 60 3 C 96 3 117 14 117 60 C 117 106 96 117 60 117 C 24 117 3 106 3 60 C 3 14 24 3 60 3 Z"
          fill={`url(#${bgGradId})`}
        />
        <Path
          d="M 60 3 C 96 3 117 14 117 60 C 117 106 96 117 60 117 C 24 117 3 106 3 60 C 3 14 24 3 60 3 Z"
          fill={`url(#${glowGradId})`}
        />
        <Path
          d="M 60 3 C 96 3 117 14 117 60 C 117 106 96 117 60 117 C 24 117 3 106 3 60 C 3 14 24 3 60 3 Z"
          fill={`url(#${bounceGradId})`}
        />

        {/* Subtle Frosted Salon Mirror Disc & Ghosted Full Track */}
        <Circle cx="58" cy="62" r="32" fill="#FFFFFF" fillOpacity={0.032} />
        <Circle
          cx="58"
          cy="62"
          r="32"
          stroke="#FFFFFF"
          strokeOpacity={0.08}
          strokeWidth="2.2"
        />

        {/* Open Warm Ivory Dial Arch (268° sweep, open from 12:00 to 3:00) */}
        <Path
          d="M 90.0 62.6 A 32 32 0 1 1 57.4 30.0"
          stroke="#000000"
          strokeOpacity={0.32}
          strokeWidth="10.8"
          strokeLinecap="round"
          transform="translate(0 2)"
        />
        <Path
          d="M 90.0 62.6 A 32 32 0 1 1 57.4 30.0"
          stroke={`url(#${ringGradId})`}
          strokeWidth="10"
          strokeLinecap="round"
        />

        {/* Satin Pearl Counter-Blade / Hour Hand (10:15 poise, 90° to hero blade) */}
        <Path
          d="M 58 62 L 45.2 49.2"
          stroke="#000000"
          strokeOpacity={0.28}
          strokeWidth="10.2"
          strokeLinecap="round"
          transform="translate(0 1.8)"
        />
        <Path
          d="M 58 62 L 45.2 49.2"
          stroke={`url(#${armGradId})`}
          strokeWidth="9.2"
          strokeLinecap="round"
        />

        {/* Cast Depth Shadow Beneath Hero Terracotta Blade */}
        <Path
          d="M 54.0 58.0 Q 71.8 40.4 89.6 25.8 C 92.2 23.6 95.6 26.8 93.4 29.6 Q 78.6 47.4 62.0 66.0 A 5.65 5.65 0 0 1 54.0 58.0 Z"
          fill="#000000"
          fillOpacity={0.38}
          transform="translate(0 2.6)"
        />

        {/* Hero Foreground Plane: Tapered Terracotta Copper Glass Blade */}
        <Path
          d="M 54.0 58.0 Q 71.8 40.4 89.6 25.8 C 92.2 23.6 95.6 26.8 93.4 29.6 Q 78.6 47.4 62.0 66.0 A 5.65 5.65 0 0 1 54.0 58.0 Z"
          fill={`url(#${bladeGradId})`}
        />
        {/* Crisp Top-Edge Bevel Catchlight */}
        <Path
          d="M 57.2 57.4 Q 73.2 41.6 89.2 28.0"
          stroke={`url(#${sheenGradId})`}
          strokeWidth="1.7"
          strokeLinecap="round"
        />

        {/* Machined Center Pivot Jewel */}
        <Circle
          cx="58"
          cy="62"
          r="5.5"
          fill={isTerracotta ? '#7C2E14' : '#181614'}
        />
        <Circle cx="58" cy="62" r="3.6" fill="#FFF8F3" />
        <Circle cx="58" cy="62" r="1.6" fill="#C45732" />

        {/* Outer Apple Specular Glass Rim */}
        <Path
          d="M 60 4 C 95.2 4 116 14.8 116 60 C 116 105.2 95.2 116 60 116 C 24.8 116 4 105.2 4 60 C 4 14.8 24.8 4 60 4 Z"
          stroke={`url(#${rimGradId})`}
          strokeWidth="1.5"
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
