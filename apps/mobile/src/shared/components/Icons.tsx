import React, { useId } from 'react';
import { Platform } from 'react-native';
import Svg, { Circle, Defs, Mask, Path, Rect } from 'react-native-svg';
import * as Iconsax from 'iconsax-react-nativejs';
import * as Iconly from '@lnanhkhoa/react-native-iconly';

export type AdaptiveIconVariant =
  | 'Linear'
  | 'Bold'
  | 'Bulk'
  | 'Outline'
  | 'Broken'
  | 'TwoTone';

export interface AdaptiveIconProps {
  size?: number;
  color?: string;
  variant?: AdaptiveIconVariant;
}

type IconlySet = 'bold' | 'bulk' | 'light' | 'broken' | 'two-tone' | 'curved';

type IconsaxComponent = React.ComponentType<{
  size?: number | string;
  color?: string;
  variant?: AdaptiveIconVariant;
}>;

type IconlyComponent = React.ComponentType<{
  size?: number;
  primaryColor?: string;
  set?: IconlySet;
}>;

function mapVariantToIconlySet(variant?: AdaptiveIconVariant): IconlySet {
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

/**
 * Adaptive icon bridge:
 * - Android: renders Iconly (`@lnanhkhoa/react-native-iconly`) for soft, rounded Material/modern clarity.
 * - iOS: renders Iconsax (`iconsax-react-nativejs`) as originally styled.
 */
function createAdaptiveIcon(
  IconsaxIcon: IconsaxComponent,
  IconlyIcon?: IconlyComponent,
): React.FC<AdaptiveIconProps> {
  const AdaptiveIcon: React.FC<AdaptiveIconProps> = ({
    size = 20,
    color = '#161514',
    variant = 'Linear',
  }) => {
    if (Platform.OS === 'android' && IconlyIcon) {
      return (
        <IconlyIcon
          size={size}
          primaryColor={color}
          set={mapVariantToIconlySet(variant)}
        />
      );
    }
    return <IconsaxIcon size={size} color={color} variant={variant} />;
  };
  return AdaptiveIcon;
}

// Navigation & Core Tabs
export const Home2 = createAdaptiveIcon(Iconsax.Home2, Iconly.Home);
export const SearchNormal1 = createAdaptiveIcon(
  Iconsax.SearchNormal1,
  Iconly.Search,
);
export const Calendar = createAdaptiveIcon(Iconsax.Calendar, Iconly.Calendar);
export const Notification = createAdaptiveIcon(
  Iconsax.Notification,
  Iconly.Notification,
);
export const NotificationBing = createAdaptiveIcon(
  Iconsax.NotificationBing,
  Iconly.Notification,
);
export const ProfileCircle = createAdaptiveIcon(
  Iconsax.ProfileCircle,
  Iconly.User,
);

// Arrows & Chevrons
export const ArrowDown2 = createAdaptiveIcon(
  Iconsax.ArrowDown2,
  Iconly.ChevronDown,
);
export const ArrowLeft2 = createAdaptiveIcon(
  Iconsax.ArrowLeft2,
  Iconly.ChevronLeft,
);
export const ArrowRight = createAdaptiveIcon(
  Iconsax.ArrowRight,
  Iconly.ArrowRight,
);
export const ArrowRight2 = createAdaptiveIcon(
  Iconsax.ArrowRight2,
  Iconly.ChevronRight,
);

// Actions & Feedback (Precision geometric SVG for frameless/circular clarity)
export const Add: React.FC<AdaptiveIconProps> = ({
  size = 20,
  color = '#161514',
  variant = 'Linear',
}) => {
  const strokeWidth = variant === 'Bold' ? 2.4 : 2;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 5.25V18.75M5.25 12H18.75"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

function isWhiteColor(color: string): boolean {
  const c = color.trim().toLowerCase();
  return c === '#fff' || c === '#ffffff' || c === 'white';
}

export const CloseCircle: React.FC<AdaptiveIconProps> = ({
  size = 20,
  color = '#161514',
  variant = 'Linear',
}) => {
  const maskId = useId();
  if (variant === 'Bold') {
    if (isWhiteColor(color)) {
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Defs>
            <Mask id={maskId}>
              <Rect x="0" y="0" width="24" height="24" fill="#FFFFFF" />
              <Path
                d="M9.15 9.15L14.85 14.85M14.85 9.15L9.15 14.85"
                stroke="#000000"
                strokeWidth={2.3}
                strokeLinecap="round"
              />
            </Mask>
          </Defs>
          <Circle cx="12" cy="12" r="10" fill={color} mask={`url(#${maskId})`} />
        </Svg>
      );
    }
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Circle cx="12" cy="12" r="10" fill={color} />
        <Path
          d="M9.15 9.15L14.85 14.85M14.85 9.15L9.15 14.85"
          stroke="#FFFFFF"
          strokeWidth={2.2}
          strokeLinecap="round"
        />
      </Svg>
    );
  }
  if (variant === 'Bulk') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Circle cx="12" cy="12" r="10" fill={color} fillOpacity={0.18} />
        <Path
          d="M9.15 9.15L14.85 14.85M14.85 9.15L9.15 14.85"
          stroke={color}
          strokeWidth={2.1}
          strokeLinecap="round"
        />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6.75 6.75L17.25 17.25M17.25 6.75L6.75 17.25"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
};

export const TickCircle: React.FC<AdaptiveIconProps> = ({
  size = 20,
  color = '#161514',
  variant = 'Linear',
}) => {
  const maskId = useId();
  if (variant === 'Bold') {
    if (isWhiteColor(color)) {
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Defs>
            <Mask id={maskId}>
              <Rect x="0" y="0" width="24" height="24" fill="#FFFFFF" />
              <Path
                d="M8.1 12.25L10.75 14.9L16.1 9.45"
                stroke="#000000"
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Mask>
          </Defs>
          <Circle cx="12" cy="12" r="10" fill={color} mask={`url(#${maskId})`} />
        </Svg>
      );
    }
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Circle cx="12" cy="12" r="10" fill={color} />
        <Path
          d="M8.1 12.25L10.75 14.9L16.1 9.45"
          stroke="#FFFFFF"
          strokeWidth={2.35}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  if (variant === 'Bulk') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Circle cx="12" cy="12" r="10" fill={color} fillOpacity={0.18} />
        <Path
          d="M8.1 12.25L10.75 14.9L16.1 9.45"
          stroke={color}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9.25" stroke={color} strokeWidth={1.75} />
      <Path
        d="M8.5 12.25L10.9 14.65L15.75 9.65"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};
export const Danger = createAdaptiveIcon(Iconsax.Danger, Iconly.Danger);
export const InfoCircle = createAdaptiveIcon(
  Iconsax.InfoCircle,
  Iconly.InfoCircle,
);
export const Refresh2 = createAdaptiveIcon(Iconsax.Refresh2, Iconly.Swap);
export const Send2 = createAdaptiveIcon(Iconsax.Send2, Iconly.Send);
export const Trash = createAdaptiveIcon(Iconsax.Trash, Iconly.Delete);

// Booking, Calendar & Time
export const CalendarAdd = createAdaptiveIcon(
  Iconsax.CalendarAdd,
  Iconly.Calendar,
);
export const CalendarEdit = createAdaptiveIcon(
  Iconsax.CalendarEdit,
  Iconly.EditSquare,
);
export const CalendarRemove = createAdaptiveIcon(Iconsax.CalendarRemove);
export const CalendarTick = createAdaptiveIcon(Iconsax.CalendarTick);
export const Clock = createAdaptiveIcon(Iconsax.Clock, Iconly.TimeCircle);

// Commerce, Loyalty & Discovery
export const Card = createAdaptiveIcon(Iconsax.Card, Iconly.Wallet);
export const Gift = createAdaptiveIcon(Iconsax.Gift, Iconly.TicketStar);
export const Heart = createAdaptiveIcon(Iconsax.Heart, Iconly.Heart);
export const Star1 = createAdaptiveIcon(Iconsax.Star1, Iconly.Star);
export const Ticket = createAdaptiveIcon(Iconsax.Ticket, Iconly.Ticket);
export const TicketDiscount = createAdaptiveIcon(
  Iconsax.TicketDiscount,
  Iconly.Discount,
);
export const Shop = createAdaptiveIcon(Iconsax.Shop, Iconly.Bag2);
export const Element3 = createAdaptiveIcon(Iconsax.Element3, Iconly.Category);
export const RowVertical = createAdaptiveIcon(
  Iconsax.RowVertical,
  Iconly.Document,
);
export const MagicStar = createAdaptiveIcon(Iconsax.MagicStar, Iconly.Star);
export const Magicpen = createAdaptiveIcon(Iconsax.Magicpen, Iconly.Edit);

// Location & Maps
export const Location = createAdaptiveIcon(Iconsax.Location, Iconly.Location);
export const Gps = createAdaptiveIcon(Iconsax.Gps, Iconly.Discovery);
export const Map = createAdaptiveIcon(Iconsax.Map, Iconly.Discovery);
export const Routing2 = createAdaptiveIcon(Iconsax.Routing2, Iconly.Discovery);
export const Global = createAdaptiveIcon(Iconsax.Global, Iconly.Discovery);

// Account, Security & Communication
export const User = createAdaptiveIcon(Iconsax.User, Iconly.User);
export const People = createAdaptiveIcon(Iconsax.People, Iconly.People);
export const Call = createAdaptiveIcon(Iconsax.Call, Iconly.Call);
export const Camera = createAdaptiveIcon(Iconsax.Camera, Iconly.Camera);
export const Gallery = createAdaptiveIcon(Iconsax.Gallery, Iconly.Image);
export const Eye = createAdaptiveIcon(Iconsax.Eye, Iconly.Show);
export const EyeSlash = createAdaptiveIcon(Iconsax.EyeSlash, Iconly.Hide);
export const Key = createAdaptiveIcon(Iconsax.Key, Iconly.Lock);
export const FingerScan = createAdaptiveIcon(Iconsax.FingerScan, Iconly.Scan);
export const LoginCurve = createAdaptiveIcon(Iconsax.LoginCurve, Iconly.Login);
export const LogoutCurve = createAdaptiveIcon(
  Iconsax.LogoutCurve,
  Iconly.Logout,
);
export const MessageText = createAdaptiveIcon(
  Iconsax.MessageText,
  Iconly.Chat,
);
export const Sms = createAdaptiveIcon(Iconsax.Sms, Iconly.Message);
export const Note = createAdaptiveIcon(Iconsax.Note, Iconly.Paper);
export const DocumentText = createAdaptiveIcon(
  Iconsax.DocumentText,
  Iconly.Document,
);
export const Setting2 = createAdaptiveIcon(Iconsax.Setting2, Iconly.Setting);
export const Setting4 = createAdaptiveIcon(Iconsax.Setting4, Iconly.Filter);
export const ShieldSecurity = createAdaptiveIcon(
  Iconsax.ShieldSecurity,
  Iconly.ShieldDone,
);
export const ShieldTick = createAdaptiveIcon(
  Iconsax.ShieldTick,
  Iconly.ShieldDone,
);
export const WifiSquare = createAdaptiveIcon(
  Iconsax.WifiSquare,
  Iconly.Activity,
);

// Specialty Barber / Weather / Theme icons (kept crisp via Iconsax on both platforms)
export const Scissor = createAdaptiveIcon(Iconsax.Scissor);
export const Flash = createAdaptiveIcon(Iconsax.Flash);
export const Drop = createAdaptiveIcon(Iconsax.Drop);
export const Sun1 = createAdaptiveIcon(Iconsax.Sun1);
export const SunFog = createAdaptiveIcon(Iconsax.SunFog);
export const Moon = createAdaptiveIcon(Iconsax.Moon);
