import { useId } from 'react';

export type BooklyLogoVariant = 'obsidian' | 'terracotta' | 'glass';

interface BooklyLogoProps {
  size?: number;
  variant?: BooklyLogoVariant;
  className?: string;
}

/**
 * Bespoke Apple HIG / iOS 26-inspired Bookly Brand Emblem ("Precision Crest"):
 * 100% pixel-identical geometry to apps/mobile/src/shared/components/BooklyLogo.tsx
 * - Continuous Apple squircle with multi-plane depth & specular top rim
 * - Open warm-ivory dial arch (salon mirror & open booking slot)
 * - Interlocking 90° tapered blades poised at 10:15 & 1:30
 * - Machined center pivot jewel binding the layered planes
 */
export function BooklyLogo({
  size = 38,
  variant = 'obsidian',
  className = '',
}: BooklyLogoProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const bgGradId = `bkWebBg_${uid}`;
  const glowGradId = `bkWebGlow_${uid}`;
  const bounceGradId = `bkWebBounce_${uid}`;
  const rimGradId = `bkWebRim_${uid}`;
  const ringGradId = `bkWebRing_${uid}`;
  const armGradId = `bkWebArm_${uid}`;
  const bladeGradId = `bkWebBlade_${uid}`;
  const sheenGradId = `bkWebSheen_${uid}`;

  const isTerracotta = variant === 'terracotta';
  const isGlass = variant === 'glass';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Biểu tượng Bookly"
      role="img"
    >
      <defs>
        {/* Layer 1: Base Squircle Plane */}
        <linearGradient
          id={bgGradId}
          x1="16"
          y1="6"
          x2="104"
          y2="114"
          gradientUnits="userSpaceOnUse"
        >
          <stop
            offset="0%"
            stopColor={isTerracotta ? '#D8663B' : isGlass ? '#FFFFFF' : '#2B2724'}
            stopOpacity={isGlass ? '0.24' : '1'}
          />
          <stop
            offset="52%"
            stopColor={isTerracotta ? '#AD4824' : isGlass ? '#FFFFFF' : '#181614'}
            stopOpacity={isGlass ? '0.16' : '1'}
          />
          <stop
            offset="100%"
            stopColor={isTerracotta ? '#7C2E14' : isGlass ? '#FFFFFF' : '#0E0D0C'}
            stopOpacity={isGlass ? '0.09' : '1'}
          />
        </linearGradient>

        {/* Upper-Right Warm Copper Optical Glow */}
        <radialGradient id={glowGradId} cx="72%" cy="26%" r="68%">
          <stop
            offset="0%"
            stopColor={isTerracotta ? '#FFB696' : '#E27349'}
            stopOpacity={isGlass ? '0.24' : isTerracotta ? '0.32' : '0.34'}
          />
          <stop offset="52%" stopColor="#AD4B22" stopOpacity="0.10" />
          <stop offset="100%" stopColor="#0E0D0C" stopOpacity="0" />
        </radialGradient>

        {/* Soft Lower-Left Bounce Light */}
        <radialGradient id={bounceGradId} cx="28%" cy="84%" r="55%">
          <stop offset="0%" stopColor="#F3EAE2" stopOpacity="0.09" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>

        {/* Apple iOS 26 Top-Lit Specular Glass Rim */}
        <linearGradient
          id={rimGradId}
          x1="60"
          y1="2"
          x2="60"
          y2="118"
          gradientUnits="userSpaceOnUse"
        >
          <stop
            offset="0%"
            stopColor="#FFFFFF"
            stopOpacity={isGlass ? '0.52' : '0.34'}
          />
          <stop offset="42%" stopColor="#FFFFFF" stopOpacity="0.09" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.04" />
        </linearGradient>

        {/* Layer 2: Warm Ivory Sculpted Dial Arch */}
        <linearGradient
          id={ringGradId}
          x1="24"
          y1="28"
          x2="90"
          y2="96"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="58%" stopColor="#F4ECE5" />
          <stop offset="100%" stopColor="#DCD1C7" />
        </linearGradient>

        {/* Layer 3: Satin Pearl Counter-Blade (10:15 Poise) */}
        <linearGradient
          id={armGradId}
          x1="42"
          y1="46"
          x2="60"
          y2="64"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E4D9CF" />
        </linearGradient>

        {/* Layer 4: Hero Terracotta Copper Glass Blade (1:30 Sweep) */}
        <linearGradient
          id={bladeGradId}
          x1="94"
          y1="26"
          x2="52"
          y2="68"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={isTerracotta ? '#FFF5EE' : '#F59870'} />
          <stop offset="44%" stopColor={isTerracotta ? '#FFE2D2' : '#D56036'} />
          <stop
            offset="100%"
            stopColor={isTerracotta ? '#F2B99C' : '#9E3B1A'}
          />
        </linearGradient>

        {/* Top Bevel Specular Catchlight on Hero Blade */}
        <linearGradient
          id={sheenGradId}
          x1="91"
          y1="27"
          x2="58"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFF0E7" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#FFF0E7" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Continuous Apple Squircle Silhouette */}
      <path
        d="M 60 3 C 96 3 117 14 117 60 C 117 106 96 117 60 117 C 24 117 3 106 3 60 C 3 14 24 3 60 3 Z"
        fill={`url(#${bgGradId})`}
      />
      <path
        d="M 60 3 C 96 3 117 14 117 60 C 117 106 96 117 60 117 C 24 117 3 106 3 60 C 3 14 24 3 60 3 Z"
        fill={`url(#${glowGradId})`}
      />
      <path
        d="M 60 3 C 96 3 117 14 117 60 C 117 106 96 117 60 117 C 24 117 3 106 3 60 C 3 14 24 3 60 3 Z"
        fill={`url(#${bounceGradId})`}
      />

      {/* Subtle Frosted Salon Mirror Disc & Ghosted Full Track */}
      <circle cx="58" cy="62" r="32" fill="#FFFFFF" fillOpacity={0.032} />
      <circle
        cx="58"
        cy="62"
        r="32"
        stroke="#FFFFFF"
        strokeOpacity={0.08}
        strokeWidth="2.2"
      />

      {/* Open Warm Ivory Dial Arch (268° sweep) */}
      <path
        d="M 90.0 62.6 A 32 32 0 1 1 57.4 30.0"
        stroke="#000000"
        strokeOpacity={0.32}
        strokeWidth="10.8"
        strokeLinecap="round"
        transform="translate(0 2)"
      />
      <path
        d="M 90.0 62.6 A 32 32 0 1 1 57.4 30.0"
        stroke={`url(#${ringGradId})`}
        strokeWidth="10"
        strokeLinecap="round"
      />

      {/* Satin Pearl Counter-Blade / Hour Hand (10:15 poise) */}
      <path
        d="M 58 62 L 45.2 49.2"
        stroke="#000000"
        strokeOpacity={0.28}
        strokeWidth="10.2"
        strokeLinecap="round"
        transform="translate(0 1.8)"
      />
      <path
        d="M 58 62 L 45.2 49.2"
        stroke={`url(#${armGradId})`}
        strokeWidth="9.2"
        strokeLinecap="round"
      />

      {/* Cast Depth Shadow Beneath Hero Terracotta Blade */}
      <path
        d="M 54.0 58.0 Q 71.8 40.4 89.6 25.8 C 92.2 23.6 95.6 26.8 93.4 29.6 Q 78.6 47.4 62.0 66.0 A 5.65 5.65 0 0 1 54.0 58.0 Z"
        fill="#000000"
        fillOpacity={0.38}
        transform="translate(0 2.6)"
      />

      {/* Hero Foreground Plane: Tapered Terracotta Copper Glass Blade */}
      <path
        d="M 54.0 58.0 Q 71.8 40.4 89.6 25.8 C 92.2 23.6 95.6 26.8 93.4 29.6 Q 78.6 47.4 62.0 66.0 A 5.65 5.65 0 0 1 54.0 58.0 Z"
        fill={`url(#${bladeGradId})`}
      />

      {/* Crisp Top-Edge Bevel Catchlight */}
      <path
        d="M 57.2 57.4 Q 73.2 41.6 89.2 28.0"
        stroke={`url(#${sheenGradId})`}
        strokeWidth="1.7"
        strokeLinecap="round"
      />

      {/* Machined Center Pivot Jewel */}
      <circle
        cx="58"
        cy="62"
        r="5.5"
        fill={isTerracotta ? '#7C2E14' : '#181614'}
      />
      <circle cx="58" cy="62" r="3.6" fill="#FFF8F3" />
      <circle cx="58" cy="62" r="1.6" fill="#C45732" />

      {/* Outer Apple Specular Glass Rim */}
      <path
        d="M 60 4 C 95.2 4 116 14.8 116 60 C 116 105.2 95.2 116 60 116 C 24.8 116 4 105.2 4 60 C 4 14.8 24.8 4 60 4 Z"
        stroke={`url(#${rimGradId})`}
        strokeWidth="1.5"
      />
    </svg>
  );
}
