import { useId } from 'react';

export type BooklyLogoVariant = 'obsidian' | 'terracotta';

interface BooklyLogoProps {
  size?: number;
  variant?: BooklyLogoVariant;
  className?: string;
}

/**
 * Shared Apple-style Bookly SVG Logo Mark for Web Admin (100% geometry match with Mobile).
 */
export function BooklyLogo({
  size = 36,
  variant = 'obsidian',
  className = '',
}: BooklyLogoProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const bgGradId = `bkWebBg_${uid}`;
  const glowGradId = `bkWebGlow_${uid}`;
  const rimGradId = `bkWebRim_${uid}`;
  const markGradId = `bkWebMark_${uid}`;
  const sparkGradId = `bkWebSpark_${uid}`;

  const isTerracotta = variant === 'terracotta';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Logo Bookly"
      role="img"
    >
      <defs>
        <linearGradient
          id={bgGradId}
          x1="14"
          y1="8"
          x2="106"
          y2="114"
          gradientUnits="userSpaceOnUse"
        >
          {isTerracotta ? (
            <>
              <stop offset="0%" stopColor="#D6653B" />
              <stop offset="55%" stopColor="#A94624" />
              <stop offset="100%" stopColor="#7C2E14" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#2A2724" />
              <stop offset="55%" stopColor="#191715" />
              <stop offset="100%" stopColor="#100F0E" />
            </>
          )}
        </linearGradient>

        <radialGradient id={glowGradId} cx="28%" cy="22%" r="72%">
          <stop
            offset="0%"
            stopColor={isTerracotta ? '#FFB08E' : '#DC724E'}
            stopOpacity={isTerracotta ? '0.35' : '0.32'}
          />
          <stop offset="65%" stopColor="#A94624" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>

        <linearGradient
          id={rimGradId}
          x1="60"
          y1="2"
          x2="60"
          y2="118"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.03" />
        </linearGradient>

        <linearGradient
          id={markGradId}
          x1="34"
          y1="26"
          x2="88"
          y2="96"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#F3E8E1" />
        </linearGradient>

        <linearGradient
          id={sparkGradId}
          x1="68"
          y1="30"
          x2="86"
          y2="48"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={isTerracotta ? '#FFF5EE' : '#F3946E'} />
          <stop
            offset="100%"
            stopColor={isTerracotta ? '#FFD6C2' : '#C85830'}
          />
        </linearGradient>
      </defs>

      <path
        d="M 60 3 C 96 3 117 14 117 60 C 117 106 96 117 60 117 C 24 117 3 106 3 60 C 3 14 24 3 60 3 Z"
        fill={`url(#${bgGradId})`}
      />
      <path
        d="M 60 3 C 96 3 117 14 117 60 C 117 106 96 117 60 117 C 24 117 3 106 3 60 C 3 14 24 3 60 3 Z"
        fill={`url(#${glowGradId})`}
      />
      <path
        d="M 60 4 C 95.2 4 116 14.8 116 60 C 116 105.2 95.2 116 60 116 C 24.8 116 4 105.2 4 60 C 4 14.8 24.8 4 60 4 Z"
        stroke={`url(#${rimGradId})`}
        strokeWidth="1.5"
      />
      <path
        d="M 38 30 C 38 27.2 40.2 25 43 25 L 59 25 C 71.5 25 79.5 31.8 79.5 41.8 C 79.5 48.8 75.2 54.2 68.4 56.6 C 77.6 58.6 84 65.8 84 75.4 C 84 87.2 74.6 95 59.8 95 L 43 95 C 40.2 95 38 92.8 38 90 Z M 51.5 36.2 L 51.5 52.6 L 58.6 52.6 C 63.8 52.6 66.8 49.4 66.8 44.4 C 66.8 39.2 63.8 36.2 58.6 36.2 Z M 51.5 63.2 L 51.5 83.6 L 60.4 83.6 C 66.8 83.6 70.6 79.8 70.6 73.4 C 70.6 67 66.8 63.2 60.4 63.2 Z"
        fill={`url(#${markGradId})`}
        fillRule="evenodd"
      />
      <path
        d="M 85 26 C 85.4 31.2 87.8 33.6 93 34 C 87.8 34.4 85.4 36.8 85 42 C 84.6 36.8 82.2 34.4 77 34 C 82.2 33.6 84.6 31.2 85 26 Z"
        fill={`url(#${sparkGradId})`}
      />
      <circle
        cx="85"
        cy="34"
        r="2.1"
        fill={isTerracotta ? '#FFFFFF' : '#FFE4D6'}
        opacity="0.9"
      />
    </svg>
  );
}
