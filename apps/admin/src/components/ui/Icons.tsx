import type { ComponentType, FC } from 'react';
import * as IconlyLib from 'react-iconly';
import { cn } from '../../lib/utils';

export type AdminIconVariant =
  | 'Linear'
  | 'Bold'
  | 'Bulk'
  | 'Outline'
  | 'Broken'
  | 'TwoTone';

export interface AdminIconProps {
  size?: number;
  color?: string;
  variant?: AdminIconVariant;
  className?: string;
}

type IconlySet = 'light' | 'bold' | 'two-tone' | 'bulk' | 'broken' | 'curved';

function mapVariantToIconlySet(variant?: AdminIconVariant): IconlySet {
  switch (variant) {
    case 'Bold':
      return 'bold';
    case 'Bulk':
      return 'bulk';
    case 'Broken':
      return 'broken';
    case 'TwoTone':
      return 'two-tone';
    default:
      return 'light';
  }
}

function wrapIconly(
  IconComponent: ComponentType<IconlyLib.IconProps>,
): FC<AdminIconProps> {
  const Wrapped: FC<AdminIconProps> = ({
    size = 18,
    color = 'currentColor',
    variant = 'Linear',
    className,
  }) => (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center leading-none',
        className,
      )}
    >
      <IconComponent
        size={size}
        primaryColor={color}
        set={mapVariantToIconlySet(variant)}
      />
    </span>
  );
  return Wrapped;
}

// ============================================================================
// Official Iconly v2 Icons (Matching Bookly Mobile Android Iconly Aesthetic)
// ============================================================================

export const Chart2 = wrapIconly(IconlyLib.Chart);
export const Calendar = wrapIconly(IconlyLib.Calendar);
export const CalendarTick = wrapIconly(IconlyLib.Calendar);
export const CalendarRemove = wrapIconly(IconlyLib.TimeSquare);
export const Clock = wrapIconly(IconlyLib.TimeCircle);
export const MessageText = wrapIconly(IconlyLib.Chat);
export const Sms = wrapIconly(IconlyLib.Message);
export const Send2 = wrapIconly(IconlyLib.Send);
export const Notification = wrapIconly(IconlyLib.Notification);
export const NotificationBing = wrapIconly(IconlyLib.Notification);
export const People = wrapIconly(IconlyLib.People);
export const User = wrapIconly(IconlyLib.User);
export const UserRemove = wrapIconly(IconlyLib.CloseSquare);
export const SearchNormal1 = wrapIconly(IconlyLib.Search);
export const Setting2 = wrapIconly(IconlyLib.Setting);
export const ShieldTick = wrapIconly(IconlyLib.ShieldDone);
export const Shop = wrapIconly(IconlyLib.Home);
export const Building = wrapIconly(IconlyLib.Work);
export const Star1 = wrapIconly(IconlyLib.Star);
export const TicketDiscount = wrapIconly(IconlyLib.Discount);
export const Ticket = wrapIconly(IconlyLib.TicketStar);
export const Gift = wrapIconly(IconlyLib.Bag2);
export const MoneyRecive = wrapIconly(IconlyLib.Wallet);
export const Card = wrapIconly(IconlyLib.Wallet);
export const TrendUp = wrapIconly(IconlyLib.Activity);
export const Gallery = wrapIconly(IconlyLib.Image);
export const Edit2 = wrapIconly(IconlyLib.Edit);
export const Trash = wrapIconly(IconlyLib.Delete);
export const Play = wrapIconly(IconlyLib.Play);
export const Lock = wrapIconly(IconlyLib.Lock);
export const Unlock = wrapIconly(IconlyLib.Unlock);
export const Key = wrapIconly(IconlyLib.Password);
export const Eye = wrapIconly(IconlyLib.Show);
export const EyeSlash = wrapIconly(IconlyLib.Hide);
export const Logout = wrapIconly(IconlyLib.Logout);
export const Location = wrapIconly(IconlyLib.Location);
export const Call = wrapIconly(IconlyLib.Call);
export const ScanBarcode = wrapIconly(IconlyLib.Scan);
export const Element3 = wrapIconly(IconlyLib.Category);
export const RowVertical = wrapIconly(IconlyLib.Document);
export const ArrowLeft2 = wrapIconly(IconlyLib.ChevronLeft);
export const ArrowRight2 = wrapIconly(IconlyLib.ChevronRight);
export const ArrowRight = wrapIconly(IconlyLib.ArrowRight);
export const Refresh2 = wrapIconly(IconlyLib.Swap);
export const Danger = wrapIconly(IconlyLib.Danger);

// ============================================================================
// Precision Iconly-Style Geometric SVGs (Soft Rounded 1.8px / Bulk Parity)
// ============================================================================

export const Add: FC<AdminIconProps> = ({
  size = 18,
  color = 'currentColor',
  className,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={cn('shrink-0', className)}
  >
    <path
      d="M12 5.25V18.75M5.25 12H18.75"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
    />
  </svg>
);

export const CloseCircle: FC<AdminIconProps> = ({
  size = 18,
  color = 'currentColor',
  variant = 'Linear',
  className,
}) => {
  if (variant === 'Bold' || variant === 'Bulk') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={cn('shrink-0', className)}
      >
        <circle
          cx="12"
          cy="12"
          r="9.5"
          fill={color}
          fillOpacity={variant === 'Bulk' ? 0.2 : 1}
        />
        <path
          d="M9.2 9.2L14.8 14.8M14.8 9.2L9.2 14.8"
          stroke={variant === 'Bulk' ? color : '#FFFFFF'}
          strokeWidth={1.9}
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <path
        d="M6.75 6.75L17.25 17.25M17.25 6.75L6.75 17.25"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
      />
    </svg>
  );
};

export const TickCircle: FC<AdminIconProps> = ({
  size = 18,
  color = 'currentColor',
  variant = 'Linear',
  className,
}) => {
  if (variant === 'Bold' || variant === 'Bulk') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={cn('shrink-0', className)}
      >
        <circle
          cx="12"
          cy="12"
          r="9.5"
          fill={color}
          fillOpacity={variant === 'Bulk' ? 0.2 : 1}
        />
        <path
          d="M8.5 12.3L10.8 14.6L15.6 9.6"
          stroke={variant === 'Bulk' ? color : '#FFFFFF'}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <circle cx="12" cy="12" r="9.25" stroke={color} strokeWidth={1.7} />
      <path
        d="M8.5 12.3L10.8 14.6L15.6 9.6"
        stroke={color}
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const Scissor: FC<AdminIconProps> = ({
  size = 18,
  color = 'currentColor',
  variant = 'Linear',
  className,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={cn('shrink-0', className)}
  >
    <circle
      cx="6.5"
      cy="7"
      r="3"
      fill={variant === 'Bulk' ? color : 'none'}
      fillOpacity={variant === 'Bulk' ? 0.22 : 0}
      stroke={color}
      strokeWidth={1.75}
    />
    <circle
      cx="6.5"
      cy="17"
      r="3"
      fill={variant === 'Bulk' ? color : 'none'}
      fillOpacity={variant === 'Bulk' ? 0.22 : 0}
      stroke={color}
      strokeWidth={1.75}
    />
    <path
      d="M9.1 8.5L20 17.5M9.1 15.5L20 6.5"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
    />
  </svg>
);

export const Sun1: FC<AdminIconProps> = ({
  size = 18,
  color = 'currentColor',
  variant = 'Linear',
  className,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={cn('shrink-0', className)}
  >
    <circle
      cx="12"
      cy="12"
      r="4.5"
      fill={variant === 'Bulk' || variant === 'Bold' ? color : 'none'}
      fillOpacity={variant === 'Bulk' ? 0.28 : 1}
      stroke={color}
      strokeWidth={1.75}
    />
    <path
      d="M12 3V4.8M12 19.2V21M4.8 12H3M21 12H19.2M6.9 6.9L5.6 5.6M18.4 18.4L17.1 17.1M17.1 6.9L18.4 5.6M5.6 18.4L6.9 17.1"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
    />
  </svg>
);

export const Moon: FC<AdminIconProps> = ({
  size = 18,
  color = 'currentColor',
  variant = 'Linear',
  className,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={cn('shrink-0', className)}
  >
    <path
      d="M20.2 14.7A8.3 8.3 0 0 1 9.3 3.8a8.5 8.5 0 1 0 10.9 10.9Z"
      fill={variant === 'Bulk' || variant === 'Bold' ? color : 'none'}
      fillOpacity={variant === 'Bulk' ? 0.25 : 1}
      stroke={color}
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const SidebarLeft: FC<AdminIconProps> = ({
  size = 18,
  color = 'currentColor',
  className,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={cn('shrink-0', className)}
  >
    <rect
      x="3.25"
      y="4.25"
      width="17.5"
      height="15.5"
      rx="4"
      stroke={color}
      strokeWidth={1.75}
    />
    <path d="M9.25 4.5V19.5" stroke={color} strokeWidth={1.75} />
  </svg>
);

export const HamburgerMenu: FC<AdminIconProps> = ({
  size = 18,
  color = 'currentColor',
  className,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={cn('shrink-0', className)}
  >
    <path
      d="M4.5 7.25H19.5M4.5 12H19.5M4.5 16.75H14.5"
      stroke={color}
      strokeWidth={1.85}
      strokeLinecap="round"
    />
  </svg>
);

export const Command: FC<AdminIconProps> = ({
  size = 18,
  color = 'currentColor',
  className,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={cn('shrink-0', className)}
  >
    <path
      d="M9 9V6.75A2.25 2.25 0 1 0 6.75 9H9Zm0 0h6m-6 0v6m6-6V6.75A2.25 2.25 0 1 1 17.25 9H15Zm0 0v6m0 0v2.25A2.25 2.25 0 1 0 17.25 15H15Zm0 0H9m0 0v2.25A2.25 2.25 0 1 1 6.75 15H9Z"
      stroke={color}
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const Crown1: FC<AdminIconProps> = ({
  size = 18,
  color = 'currentColor',
  variant = 'Bold',
  className,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={cn('shrink-0', className)}
  >
    <path
      d="M4.2 8.2L7.7 11.4L12 5.5L16.3 11.4L19.8 8.2L18.4 17.2C18.2 18.2 17.3 19 16.3 19H7.7C6.7 19 5.8 18.2 5.6 17.2L4.2 8.2Z"
      fill={variant === 'Bold' || variant === 'Bulk' ? color : 'none'}
      fillOpacity={variant === 'Bulk' ? 0.25 : 1}
      stroke={color}
      strokeWidth={1.75}
      strokeLinejoin="round"
    />
  </svg>
);
