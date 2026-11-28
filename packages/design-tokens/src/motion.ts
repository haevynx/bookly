/**
 * Bookly Motion Tokens
 * Purposeful, crisp feedback — never decorative or sluggish.
 */

export const motionDuration = {
  micro: 120,
  standard: 200,
  transition: 280,
  sheet: 300,
} as const;

export const motionEasing = {
  /** Standard smooth deceleration (web cubic-bezier tuple) */
  standard: [0.22, 1, 0.36, 1] as const,
  /** Quick exit curve */
  exit: [0.4, 0, 1, 1] as const,
  /** CSS string helpers */
  standardCss: 'cubic-bezier(0.22, 1, 0.36, 1)',
  exitCss: 'cubic-bezier(0.4, 0, 1, 1)',
  /** Restrained spring configs (no playful overshoot on utility UI) */
  springTight: { stiffness: 420, damping: 34, mass: 1 } as const,
  springGentle: { stiffness: 280, damping: 28, mass: 1 } as const,
} as const;
