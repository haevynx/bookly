import type { ComponentType } from 'react';
import type { IconProps as IconsaxRawProps } from 'iconsax-reactjs';

export type IconsaxVariant =
  | 'Linear'
  | 'Outline'
  | 'Broken'
  | 'Bold'
  | 'Bulk'
  | 'TwoTone';

/**
 * React 19 safe wrapper for iconsax-reactjs icons.
 * Always forwards explicit `size`, `color`, and `variant` so icons never rely on deprecated `defaultProps`.
 */
export function IconsaxIcon({
  icon: IconComponent,
  size = 18,
  color = 'currentColor',
  variant = 'Linear',
  className,
}: {
  icon: ComponentType<IconsaxRawProps>;
  size?: number;
  color?: string;
  variant?: IconsaxVariant;
  className?: string;
}) {
  return (
    <IconComponent
      size={size}
      color={color}
      variant={variant}
      className={className}
      aria-hidden="true"
    />
  );
}
