import type { ComponentType } from 'react';
import type { AdminIconProps, AdminIconVariant } from './Icons';

export type IconVariant = AdminIconVariant;

export interface AppIconProps {
  icon: ComponentType<AdminIconProps>;
  size?: number;
  variant?: IconVariant;
  className?: string;
}

export function AppIcon({
  icon: IconComp,
  size = 18,
  variant = 'Linear',
  className,
}: AppIconProps) {
  return (
    <IconComp
      size={size}
      color="currentColor"
      variant={variant}
      className={className}
    />
  );
}
