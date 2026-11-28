import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { cva, type VariantProps } from 'class-variance-authority';
import { AnimatePresence, motion } from 'framer-motion';
import { CloseCircle, Danger, SearchNormal1 } from 'iconsax-reactjs';
import { BookingStatus } from '@bookly/shared-types';
import { motionDuration, motionEasing } from '@bookly/design-tokens';
import {
  cn,
  formatVnd,
  getBookingStatusVisual,
  getInitials,
} from '../../lib/utils';

// ============================================================================
// Button & IconButton
// ============================================================================

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-atelier-brand/35 disabled:pointer-events-none disabled:opacity-45 active:scale-[0.985]',
  {
    variants: {
      variant: {
        primary:
          'bg-stone-900 text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-950 dark:hover:bg-white',
        brand:
          'bg-atelier-brand text-white hover:bg-atelier-brand-hover dark:text-stone-950',
        secondary:
          'border border-atelier-border-strong bg-atelier-surface text-atelier-text hover:bg-atelier-subtle',
        ghost:
          'bg-transparent text-atelier-muted hover:bg-atelier-subtle hover:text-atelier-text',
        danger: 'bg-red-700 text-white hover:bg-red-800',
        dangerSoft:
          'border border-red-600/20 bg-red-600/10 text-red-700 hover:bg-red-600/15 dark:text-red-400',
      },
      size: {
        sm: 'h-9 px-3 text-xs',
        md: 'h-10 px-4 text-[13.5px]',
        lg: 'h-12 px-5 text-sm',
        icon: 'h-9 w-9 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <button
      type={props.type ?? 'button'}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

// ============================================================================
// Badge & BookingStatusBadge
// ============================================================================

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
  {
    variants: {
      variant: {
        success:
          'bg-emerald-700/10 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
        info: 'bg-blue-700/10 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300',
        warn: 'bg-amber-700/12 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300',
        brand: 'bg-atelier-brand-soft text-atelier-brand',
        danger:
          'bg-red-700/10 text-red-700 dark:bg-red-400/15 dark:text-red-300',
        muted: 'bg-atelier-subtle text-atelier-muted',
      },
    },
    defaultVariants: {
      variant: 'muted',
    },
  },
);

export function Badge({
  className,
  variant,
  children,
}: {
  className?: string;
  variant?: VariantProps<typeof badgeVariants>['variant'];
  children: ReactNode;
}) {
  return (
    <span className={cn(badgeVariants({ variant }), className)}>{children}</span>
  );
}

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const st = getBookingStatusVisual(status);
  return (
    <Badge variant={st.variant}>
      <span className={cn('h-1.5 w-1.5 rounded-full', st.dotClass)} />
      {st.label}
    </Badge>
  );
}

// ============================================================================
// Avatar & AvatarGroup
// ============================================================================

export function Avatar({
  name,
  src,
  size = 'md',
  className,
}: {
  name: string;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizeClass =
    size === 'sm'
      ? 'h-7 w-7 text-[11px]'
      : size === 'lg'
        ? 'h-11 w-11 text-sm'
        : 'h-9 w-9 text-xs';

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-atelier-border bg-atelier-subtle font-semibold text-atelier-text',
        sizeClass,
        className,
      )}
      aria-label={name}
    >
      {src ? (
        <img src={src} alt={name} className="h-full w-full object-cover" />
      ) : (
        getInitials(name)
      )}
    </div>
  );
}

// ============================================================================
// Card (Restrained hairline surface)
// ============================================================================

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'rounded-xl border border-atelier-border bg-atelier-surface transition-colors',
        className,
      )}
    >
      {children}
    </div>
  );
}

// ============================================================================
// Input & SearchInput
// ============================================================================

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'h-10 w-full rounded-lg border border-atelier-border-strong bg-atelier-surface px-3 text-sm text-atelier-text placeholder:text-atelier-muted/85 transition focus:border-atelier-brand focus:outline-none focus:ring-2 focus:ring-atelier-brand/20',
        className,
      )}
      {...props}
    />
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Tìm kiếm...',
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn('relative', className)}>
      <SearchNormal1
        size={16}
        color="currentColor"
        variant="Linear"
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-atelier-muted"
      />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pr-8 pl-9"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Xóa từ khóa"
          className="absolute top-1/2 right-2.5 -translate-y-1/2 text-atelier-muted hover:text-atelier-text"
        >
          <CloseCircle size={15} color="currentColor" variant="Linear" />
        </button>
      ) : null}
    </div>
  );
}

// ============================================================================
// PriceDisplay
// ============================================================================

export function PriceDisplay({
  amount,
  compareAtAmount,
  className,
}: {
  amount: number;
  compareAtAmount?: number | null;
  className?: string;
}) {
  return (
    <span className={cn('tabular-nums inline-flex items-baseline gap-1.5', className)}>
      <span className="font-semibold text-atelier-text">{formatVnd(amount)}</span>
      {compareAtAmount && compareAtAmount !== amount ? (
        <span className="text-xs text-atelier-muted line-through">
          {formatVnd(compareAtAmount)}
        </span>
      ) : null}
    </span>
  );
}

// ============================================================================
// Radix Switch
// ============================================================================

export function SwitchToggle({
  checked,
  onCheckedChange,
  disabled,
  ariaLabel,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel: string;
}) {
  return (
    <SwitchPrimitive.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cn(
        'relative inline-flex h-5.5 w-10 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-atelier-brand/40 disabled:cursor-not-allowed disabled:opacity-45',
        checked ? 'bg-emerald-700' : 'bg-atelier-border-strong',
      )}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          'pointer-events-none block h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform',
          checked ? 'translate-x-4.5' : 'translate-x-0',
        )}
      />
    </SwitchPrimitive.Root>
  );
}

// ============================================================================
// Radix Tabs, Tooltip & DropdownMenu exports
// ============================================================================

export const Tabs = TabsPrimitive.Root;
export const TabsList = ({
  className,
  ...props
}: TabsPrimitive.TabsListProps) => (
  <TabsPrimitive.List
    className={cn(
      'inline-flex items-center gap-1 rounded-lg border border-atelier-border bg-atelier-subtle p-1',
      className,
    )}
    {...props}
  />
);
export const TabsTrigger = ({
  className,
  ...props
}: TabsPrimitive.TabsTriggerProps) => (
  <TabsPrimitive.Trigger
    className={cn(
      'rounded-md px-3 py-1.5 text-xs font-semibold text-atelier-muted transition data-[state=active]:bg-atelier-surface data-[state=active]:text-atelier-text data-[state=active]:shadow-2xs',
      className,
    )}
    {...props}
  />
);
export const TabsContent = TabsPrimitive.Content;

export const TooltipProvider = TooltipPrimitive.Provider;
export function Tooltip({
  content,
  children,
}: {
  content: string;
  children: ReactNode;
}) {
  return (
    <TooltipPrimitive.Root delayDuration={200}>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          sideOffset={6}
          className="z-50 rounded-md bg-stone-900 px-2.5 py-1 text-xs font-medium text-white shadow-md dark:bg-stone-100 dark:text-stone-950"
        >
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

export const DropdownMenu = DropdownMenuPrimitive.Root;
export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;
export const DropdownMenuContent = ({
  className,
  ...props
}: DropdownMenuPrimitive.DropdownMenuContentProps) => (
  <DropdownMenuPrimitive.Portal>
    <DropdownMenuPrimitive.Content
      sideOffset={6}
      className={cn(
        'z-50 min-w-44 rounded-xl border border-atelier-border bg-atelier-surface p-1 shadow-lg',
        className,
      )}
      {...props}
    />
  </DropdownMenuPrimitive.Portal>
);
export const DropdownMenuItem = ({
  className,
  ...props
}: DropdownMenuPrimitive.DropdownMenuItemProps) => (
  <DropdownMenuPrimitive.Item
    className={cn(
      'flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-atelier-text outline-none transition hover:bg-atelier-subtle focus:bg-atelier-subtle',
      className,
    )}
    {...props}
  />
);

// ============================================================================
// Radix Dialog Modal & Sheet Drawer
// ============================================================================

export function DialogModal({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open ? (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: motionDuration.micro / 1000 }}
                className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-[2px]"
              />
            </Dialog.Overlay>
            <Dialog.Content asChild>
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                <motion.div
                  initial={{ opacity: 0, scale: 0.97, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, y: 6 }}
                  transition={{
                    duration: motionDuration.standard / 1000,
                    ease: motionEasing.standard,
                  }}
                  className="w-full max-w-md rounded-2xl border border-atelier-border bg-atelier-surface p-6 shadow-xl"
                >
                  <div className="mb-4 flex items-start justify-between gap-4">
                    <div>
                      <Dialog.Title className="font-display text-lg font-semibold text-atelier-text">
                        {title}
                      </Dialog.Title>
                      {description ? (
                        <Dialog.Description className="mt-1 text-xs leading-relaxed text-atelier-muted">
                          {description}
                        </Dialog.Description>
                      ) : null}
                    </div>
                    <Dialog.Close asChild>
                      <Button variant="ghost" size="icon" aria-label="Đóng">
                        <CloseCircle size={18} color="currentColor" variant="Linear" />
                      </Button>
                    </Dialog.Close>
                  </div>
                  {children}
                </motion.div>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        ) : null}
      </AnimatePresence>
    </Dialog.Root>
  );
}

export function SheetDrawer({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open ? (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: motionDuration.micro / 1000 }}
                className="fixed inset-0 z-50 bg-stone-950/45 backdrop-blur-[2px]"
              />
            </Dialog.Overlay>
            <Dialog.Content asChild>
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{
                  duration: motionDuration.transition / 1000,
                  ease: motionEasing.standard,
                }}
                className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[460px] flex-col overflow-y-auto border-l border-atelier-border bg-atelier-surface p-6 shadow-2xl"
              >
                <div className="mb-5 flex items-start justify-between gap-4 border-b border-atelier-border pb-4">
                  <div>
                    <Dialog.Title className="font-display text-lg font-semibold text-atelier-text">
                      {title}
                    </Dialog.Title>
                    {description ? (
                      <Dialog.Description className="mt-1 text-xs text-atelier-muted">
                        {description}
                      </Dialog.Description>
                    ) : null}
                  </div>
                  <Dialog.Close asChild>
                    <Button variant="ghost" size="icon" aria-label="Đóng">
                      <CloseCircle size={18} color="currentColor" variant="Linear" />
                    </Button>
                  </Dialog.Close>
                </div>
                <div className="flex flex-1 flex-col gap-4">{children}</div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        ) : null}
      </AnimatePresence>
    </Dialog.Root>
  );
}

// ============================================================================
// Skeleton, EmptyState & ErrorState
// ============================================================================

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn('animate-pulse rounded-md bg-atelier-subtle', className)} />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
      {icon ? (
        <div className="mb-1 flex h-11 w-11 items-center justify-center rounded-xl bg-atelier-subtle text-atelier-brand">
          {icon}
        </div>
      ) : null}
      <p className="text-sm font-semibold text-atelier-text">{title}</p>
      {description ? (
        <p className="max-w-sm text-xs leading-relaxed text-atelier-muted">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-600/20 bg-red-600/8 px-4 py-3 text-xs text-red-700 dark:text-red-400"
    >
      <div className="flex items-center gap-2.5 font-medium">
        <Danger size={18} color="currentColor" variant="Bold" className="shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Thử lại
        </Button>
      ) : null}
    </div>
  );
}
