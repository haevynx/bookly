import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { animate, motion } from 'framer-motion';
import { parseDate, type DateValue } from '@internationalized/date';
import {
  Alert as HeroAlert,
  AlertDialog as HeroAlertDialog,
  Avatar as HeroAvatar,
  Button as HeroButton,
  Calendar as HeroCalendar,
  Card as HeroCard,
  Chip as HeroChip,
  DateField as HeroDateField,
  DatePicker as HeroDatePicker,
  Drawer as HeroDrawer,
  Input as HeroInput,
  Kbd as HeroKbd,
  ListBox as HeroListBox,
  Modal as HeroModal,
  ProgressBar as HeroProgressBar,
  ProgressCircle as HeroProgressCircle,
  SearchField as HeroSearchField,
  Select as HeroSelect,
  Separator as HeroSeparator,
  Skeleton as HeroSkeleton,
  Spinner as HeroSpinner,
  Surface as HeroSurface,
  Switch as HeroSwitch,
  Tabs as HeroTabs,
  Tooltip as HeroTooltip,
} from '@heroui/react';
import { BookingStatus } from '@bookly/shared-types';
import {
  cn,
  formatVnd,
  formatVndDigits,
  getBookingStatusVisual,
  getInitials,
  parseVndDigits,
} from '../../lib/utils';

// Re-export native HeroUI v3 compound primitives for direct rich compositions
export {
  HeroAlert,
  HeroAvatar,
  HeroButton,
  HeroCard,
  HeroChip,
  HeroDrawer,
  HeroInput,
  HeroKbd,
  HeroListBox,
  HeroModal,
  HeroProgressBar,
  HeroProgressCircle,
  HeroSearchField,
  HeroSelect,
  HeroSeparator,
  HeroSkeleton,
  HeroSpinner,
  HeroSurface,
  HeroSwitch,
  HeroTabs,
  HeroTooltip,
};

// ============================================================================
// Button (HeroUI v3 Button)
// ============================================================================

export type AdminButtonVariant =
  | 'primary'
  | 'brand'
  | 'secondary'
  | 'tertiary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'dangerSoft';

export type AdminButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'> {
  variant?: AdminButtonVariant;
  size?: AdminButtonSize;
  isLoading?: boolean;
  fullWidth?: boolean;
  onPress?: () => void;
}

function mapButtonVariant(
  variant: AdminButtonVariant,
): 'primary' | 'secondary' | 'tertiary' | 'outline' | 'ghost' | 'danger' | 'danger-soft' {
  switch (variant) {
    case 'brand':
    case 'primary':
      return 'primary';
    case 'secondary':
      return 'secondary';
    case 'tertiary':
      return 'tertiary';
    case 'outline':
      return 'outline';
    case 'ghost':
      return 'ghost';
    case 'danger':
      return 'danger';
    case 'dangerSoft':
      return 'danger-soft';
  }
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  disabled,
  isLoading,
  fullWidth,
  type = 'button',
  onClick,
  onPress,
  children,
  'aria-label': ariaLabel,
  title,
}: ButtonProps) {
  const isIconOnly = size === 'icon';
  const heroSize: 'sm' | 'md' | 'lg' = isIconOnly ? 'sm' : size;
  const heroVariant = mapButtonVariant(variant);

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else if (onClick) {
      onClick({
        stopPropagation: () => undefined,
        preventDefault: () => undefined,
      } as unknown as MouseEvent<HTMLButtonElement>);
    }
  };

  return (
    <HeroButton
      type={type}
      variant={heroVariant}
      size={heroSize}
      isIconOnly={isIconOnly}
      isDisabled={disabled || isLoading}
      isPending={isLoading}
      fullWidth={fullWidth}
      aria-label={ariaLabel}
      onPress={onPress || onClick ? handlePress : undefined}
      className={cn(
        'font-semibold',
        variant === 'primary' &&
          'bg-foreground text-background hover:opacity-90',
        variant === 'brand' &&
          'shadow-[0_8px_20px_-8px_color-mix(in_oklch,var(--accent)_65%,transparent)]',
        className,
      )}
    >
      {title ? <span title={title} className="inline-flex items-center gap-2">{children}</span> : children}
    </HeroButton>
  );
}

// ============================================================================
// Badge & BookingStatusBadge (HeroUI v3 Chip)
// ============================================================================

export type AdminBadgeVariant =
  | 'success'
  | 'info'
  | 'warn'
  | 'brand'
  | 'danger'
  | 'muted';

function mapChipColor(
  variant: AdminBadgeVariant,
): 'success' | 'warning' | 'danger' | 'accent' | 'default' {
  switch (variant) {
    case 'success':
      return 'success';
    case 'warn':
      return 'warning';
    case 'danger':
      return 'danger';
    case 'brand':
      return 'accent';
    case 'info':
    case 'muted':
      return 'default';
  }
}

export function Badge({
  className,
  variant = 'muted',
  children,
}: {
  className?: string;
  variant?: AdminBadgeVariant;
  children: ReactNode;
}) {
  return (
    <HeroChip
      size="sm"
      variant="soft"
      color={mapChipColor(variant)}
      className={cn(
        'font-semibold whitespace-nowrap',
        variant === 'info' &&
          'bg-sky-500/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300',
        className,
      )}
    >
      <span className="inline-flex items-center gap-1.5">{children}</span>
    </HeroChip>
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
// Avatar (HeroUI v3 Avatar)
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
  return (
    <HeroAvatar
      size={size}
      color="accent"
      variant="soft"
      aria-label={name}
      className={cn('shrink-0 ring-1 ring-border', className)}
    >
      {src ? <HeroAvatar.Image src={src} alt={name} /> : null}
      <HeroAvatar.Fallback className="font-semibold">
        {getInitials(name)}
      </HeroAvatar.Fallback>
    </HeroAvatar>
  );
}

// ============================================================================
// Card (HeroUI v3 Card Surface)
// ============================================================================

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <HeroCard
      variant="default"
      className={cn(
        'gap-0 rounded-2xl border border-border/80 bg-surface p-0 shadow-[var(--surface-shadow)] transition-colors',
        className,
      )}
    >
      {children}
    </HeroCard>
  );
}

// ============================================================================
// Input & SearchInput (HeroUI v3 Input + SearchField)
// ============================================================================

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <HeroInput
      fullWidth
      variant="primary"
      className={cn(
        'h-10 rounded-xl border border-border bg-field-background px-3.5 text-sm text-foreground placeholder:text-muted/85',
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
    <HeroSearchField
      value={value}
      onChange={onChange}
      aria-label={placeholder}
      className={cn('w-full', className)}
    >
      <HeroSearchField.Group className="h-10 rounded-xl border border-border bg-field-background shadow-none">
        <HeroSearchField.SearchIcon className="text-muted" />
        <HeroSearchField.Input
          placeholder={placeholder}
          className="text-sm text-foreground placeholder:text-muted/85"
        />
        <HeroSearchField.ClearButton />
      </HeroSearchField.Group>
    </HeroSearchField>
  );
}

// ============================================================================
// SelectField (HeroUI v3 Select — replaces ugly native <select>)
// ============================================================================

export interface SelectFieldOption {
  value: string;
  label: string;
  description?: string;
}

const EMPTY_KEY = '__EMPTY__';

export function SelectField({
  value,
  onChange,
  options,
  placeholder = 'Chọn...',
  ariaLabel,
  icon,
  disabled,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectFieldOption[];
  placeholder?: string;
  ariaLabel?: string;
  icon?: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  const mappedValue = value === '' ? EMPTY_KEY : value;
  const activeOption = options.find((o) => o.value === value);

  return (
    <HeroSelect
      aria-label={ariaLabel ?? placeholder}
      placeholder={placeholder}
      isDisabled={disabled}
      value={mappedValue}
      onChange={(nextKey) => {
        if (nextKey == null) return;
        const raw = String(nextKey);
        onChange(raw === EMPTY_KEY ? '' : raw);
      }}
      className={cn('min-w-[180px]', className)}
    >
      <HeroSelect.Trigger className="h-10 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:border-accent/50">
        <span className="flex min-w-0 items-center gap-2 truncate">
          {icon ? <span className="shrink-0 text-accent">{icon}</span> : null}
          <span className="truncate">
            {activeOption?.label ?? placeholder}
          </span>
        </span>
        <HeroSelect.Indicator className="text-muted" />
      </HeroSelect.Trigger>
      <HeroSelect.Popover className="z-50 min-w-[220px] rounded-2xl border border-border bg-overlay p-1.5 shadow-[var(--overlay-shadow)]">
        <HeroListBox className="max-h-72 overflow-y-auto outline-none">
          {options.map((opt) => {
            const id = opt.value === '' ? EMPTY_KEY : opt.value;
            return (
              <HeroListBox.Item
                key={id}
                id={id}
                textValue={opt.label}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-medium text-foreground outline-none transition-colors data-[hovered=true]:bg-surface-secondary data-[selected=true]:bg-accent/12 data-[selected=true]:font-semibold data-[selected=true]:text-accent"
              >
                <div className="min-w-0">
                  <div className="truncate">{opt.label}</div>
                  {opt.description ? (
                    <div className="truncate text-[11px] text-muted">
                      {opt.description}
                    </div>
                  ) : null}
                </div>
                <HeroListBox.ItemIndicator />
              </HeroListBox.Item>
            );
          })}
        </HeroListBox>
      </HeroSelect.Popover>
    </HeroSelect>
  );
}

// ============================================================================
// CurrencyInput (Live VND Formatting e.g. 590.000 VNĐ)
// ============================================================================

export function CurrencyInput({
  id,
  value,
  onChange,
  placeholder = '150.000',
  required,
  disabled,
  suffix = '₫',
  className,
}: {
  id?: string;
  value: string;
  onChange: (rawDigits: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  suffix?: string;
  className?: string;
}) {
  return (
    <div className={cn('relative flex items-center', className)}>
      <HeroInput
        id={id}
        fullWidth
        type="text"
        inputMode="numeric"
        required={required}
        disabled={disabled}
        placeholder={formatVndDigits(placeholder) || placeholder}
        value={formatVndDigits(value)}
        onChange={(e) => onChange(parseVndDigits(e.target.value))}
        className="tabular-nums h-10 rounded-xl border border-border bg-field-background pr-11 pl-3.5 text-sm font-semibold text-foreground placeholder:font-normal placeholder:text-muted/85"
      />
      <span className="pointer-events-none absolute right-2.5 rounded-md bg-surface-secondary px-1.5 py-0.5 text-[11px] font-bold text-muted">
        {suffix}
      </span>
    </div>
  );
}

// ============================================================================
// AnimatedCurrency & AnimatedCounter (Silky Spring Number Roll)
// ============================================================================

export function AnimatedCurrency({
  amount,
  className,
}: {
  amount: number;
  className?: string;
}) {
  const prevRef = useRef(0);
  const [display, setDisplay] = useState(amount);

  useEffect(() => {
    const start = prevRef.current;
    const controls = animate(start, amount, {
      duration: 0.65,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        const rounded = Math.round(latest);
        prevRef.current = rounded;
        setDisplay(rounded);
      },
    });
    return () => controls.stop();
  }, [amount]);

  return (
    <span className={cn('tabular-nums', className)}>{formatVnd(display)}</span>
  );
}

export function AnimatedCounter({
  value,
  suffix = '',
  className,
}: {
  value: number;
  suffix?: string;
  className?: string;
}) {
  const prevRef = useRef(0);
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const start = prevRef.current;
    const controls = animate(start, value, {
      duration: 0.55,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        const rounded = Math.round(latest);
        prevRef.current = rounded;
        setDisplay(rounded);
      },
    });
    return () => controls.stop();
  }, [value]);

  return (
    <span className={cn('tabular-nums', className)}>
      {display.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
      {suffix}
    </span>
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
      <span className="font-semibold text-foreground">{formatVnd(amount)}</span>
      {compareAtAmount && compareAtAmount !== amount ? (
        <span className="text-xs text-muted line-through">
          {formatVnd(compareAtAmount)}
        </span>
      ) : null}
    </span>
  );
}

// ============================================================================
// Switch (HeroUI v3 Switch)
// ============================================================================

export function SwitchToggle({
  checked,
  onCheckedChange,
  disabled,
  ariaLabel,
  'aria-label': ariaLabelProp,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
  'aria-label'?: string;
}) {
  return (
    <HeroSwitch
      isSelected={checked}
      onChange={onCheckedChange}
      isDisabled={disabled}
      aria-label={ariaLabel ?? ariaLabelProp ?? 'Toggle'}
      size="md"
    >
      <HeroSwitch.Control>
        <HeroSwitch.Thumb />
      </HeroSwitch.Control>
    </HeroSwitch>
  );
}

export const Switch = SwitchToggle;

// ============================================================================
// SegmentedTabs (Apple / HeroUI Pro Pill Tabs with Spring Indicator, No Clip)
// ============================================================================

export interface SegmentedTabItem<T extends string = string> {
  key: T;
  label: string;
  icon?: ReactNode;
}

export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  fullWidth,
  className,
}: {
  items: ReadonlyArray<SegmentedTabItem<T>>;
  value: T;
  onChange: (key: T) => void;
  ariaLabel?: string;
  fullWidth?: boolean;
  className?: string;
}) {
  const layoutGroupId = useId();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full border border-border/80 bg-surface-secondary/90 p-1',
        fullWidth && 'flex w-full',
        className,
      )}
    >
      {items.map((item) => {
        const active = item.key === value;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.key)}
            className={cn(
              'relative inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40',
              fullWidth && 'flex-1 px-2.5',
              active
                ? 'text-foreground'
                : 'text-muted hover:text-foreground',
            )}
          >
            {active ? (
              <motion.span
                layoutId={`segmented-pill-${layoutGroupId}`}
                transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                className="absolute inset-0 rounded-full bg-surface shadow-[0_1px_6px_-1px_rgba(0,0,0,0.14),0_0_0_1px_var(--border)] dark:bg-surface-tertiary"
              />
            ) : null}
            {item.icon ? (
              <span
                className={cn(
                  'relative z-10 inline-flex shrink-0 items-center',
                  active ? 'text-accent' : 'text-muted',
                )}
              >
                {item.icon}
              </span>
            ) : null}
            <span className="relative z-10">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ============================================================================
// DatePickerField (HeroUI v3 DatePicker + Calendar — replaces ugly native date)
// ============================================================================

function safeParseDate(iso?: string | null): DateValue | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  try {
    return parseDate(iso);
  } catch {
    return null;
  }
}

export function DatePickerField({
  value,
  onChange,
  ariaLabel = 'Chọn ngày',
  disabled,
  className,
}: {
  value: string;
  onChange: (isoDate: string) => void;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}) {
  const parsed = safeParseDate(value);

  return (
    <HeroDatePicker
      aria-label={ariaLabel}
      isDisabled={disabled}
      value={parsed}
      onChange={(next) => {
        onChange(next ? next.toString() : '');
      }}
      className={cn('w-[172px]', className)}
    >
      <HeroDateField.Group
        fullWidth
        className="h-9.5 rounded-xl border border-border bg-surface px-2.5 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:border-accent/50"
      >
        <HeroDateField.Input className="tabular-nums text-xs font-semibold">
          {(segment) => <HeroDateField.Segment segment={segment} />}
        </HeroDateField.Input>
        <HeroDateField.Suffix>
          <HeroDatePicker.Trigger className="text-muted hover:text-accent">
            <HeroDatePicker.TriggerIndicator />
          </HeroDatePicker.Trigger>
        </HeroDateField.Suffix>
      </HeroDateField.Group>
      <HeroDatePicker.Popover className="z-50 rounded-2xl border border-border bg-overlay p-3 shadow-[var(--overlay-shadow)]">
        <HeroCalendar aria-label={ariaLabel}>
          <HeroCalendar.Header>
            <HeroCalendar.YearPickerTrigger>
              <HeroCalendar.YearPickerTriggerHeading />
              <HeroCalendar.YearPickerTriggerIndicator />
            </HeroCalendar.YearPickerTrigger>
            <HeroCalendar.NavButton slot="previous" />
            <HeroCalendar.NavButton slot="next" />
          </HeroCalendar.Header>
          <HeroCalendar.Grid>
            <HeroCalendar.GridHeader>
              {(day) => <HeroCalendar.HeaderCell>{day}</HeroCalendar.HeaderCell>}
            </HeroCalendar.GridHeader>
            <HeroCalendar.GridBody>
              {(date) => <HeroCalendar.Cell date={date} />}
            </HeroCalendar.GridBody>
          </HeroCalendar.Grid>
          <HeroCalendar.YearPickerGrid>
            <HeroCalendar.YearPickerGridBody>
              {({ year }) => <HeroCalendar.YearPickerCell year={year} />}
            </HeroCalendar.YearPickerGridBody>
          </HeroCalendar.YearPickerGrid>
        </HeroCalendar>
      </HeroDatePicker.Popover>
    </HeroDatePicker>
  );
}

// ============================================================================
// Tooltip (HeroUI v3 Tooltip)
// ============================================================================

export function Tooltip({
  content,
  children,
  triggerClassName,
}: {
  content: string;
  children: ReactNode;
  triggerClassName?: string;
}) {
  return (
    <HeroTooltip delay={200}>
      <HeroTooltip.Trigger className={triggerClassName}>
        {children}
      </HeroTooltip.Trigger>
      <HeroTooltip.Content showArrow>
        <HeroTooltip.Arrow />
        <p className="text-xs font-medium">{content}</p>
      </HeroTooltip.Content>
    </HeroTooltip>
  );
}

// ============================================================================
// ConfirmDialog (HeroUI v3 AlertDialog for Destructive / Critical Actions)
// ============================================================================

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy bỏ',
  status = 'danger',
  isLoading,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  status?: 'danger' | 'warning' | 'accent' | 'success';
  isLoading?: boolean;
  onConfirm: () => void;
}) {
  const confirmVariant: AdminButtonVariant =
    status === 'danger'
      ? 'danger'
      : status === 'warning' || status === 'accent'
        ? 'brand'
        : 'primary';

  return (
    <HeroAlertDialog.Backdrop
      isOpen={open}
      onOpenChange={onOpenChange}
      variant="blur"
      className="z-50"
    >
      <HeroAlertDialog.Container placement="center" size="sm">
        <HeroAlertDialog.Dialog className="w-full max-w-[420px] rounded-3xl border border-border bg-overlay p-6 shadow-[var(--overlay-shadow)]">
          <HeroAlertDialog.CloseTrigger />
          <HeroAlertDialog.Header className="items-start gap-3 pb-2 pr-8">
            <HeroAlertDialog.Icon status={status} />
            <HeroAlertDialog.Heading className="font-display text-base font-bold leading-snug text-foreground">
              {title}
            </HeroAlertDialog.Heading>
          </HeroAlertDialog.Header>
          <HeroAlertDialog.Body className="py-2 text-xs leading-relaxed text-muted">
            {description}
          </HeroAlertDialog.Body>
          <HeroAlertDialog.Footer className="mt-4 flex items-center justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={isLoading}
              onPress={() => onOpenChange(false)}
            >
              {cancelLabel}
            </Button>
            <Button
              variant={confirmVariant}
              size="sm"
              isLoading={isLoading}
              onPress={onConfirm}
            >
              {isLoading ? 'Đang xử lý...' : confirmLabel}
            </Button>
          </HeroAlertDialog.Footer>
        </HeroAlertDialog.Dialog>
      </HeroAlertDialog.Container>
    </HeroAlertDialog.Backdrop>
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-xl border border-border bg-field-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted/85 outline-none transition-colors focus:border-accent disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

// ============================================================================
// DialogModal (HeroUI v3 Modal) & SheetDrawer (HeroUI v3 Drawer)
// ============================================================================

export function DialogModal({
  open,
  onOpenChange,
  title,
  description,
  size = 'md',
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg';
  children: ReactNode;
}) {
  const maxWidthClass =
    size === 'lg' ? 'max-w-2xl' : size === 'sm' ? 'max-w-md' : 'max-w-lg';
  return (
    <HeroModal.Backdrop
      isOpen={open}
      onOpenChange={onOpenChange}
      variant="blur"
      className="z-50"
    >
      <HeroModal.Container placement="center" scroll="inside" size={size}>
        <HeroModal.Dialog
          className={cn(
            'w-full rounded-3xl border border-border bg-overlay p-6 shadow-[var(--overlay-shadow)]',
            maxWidthClass,
          )}
        >
          <HeroModal.CloseTrigger />
          <HeroModal.Header className="mb-3 pr-8">
            <HeroModal.Heading className="font-display text-lg font-bold tracking-tight text-foreground">
              {title}
            </HeroModal.Heading>
            {description ? (
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {description}
              </p>
            ) : null}
          </HeroModal.Header>
          <HeroModal.Body className="overflow-visible px-0 py-1">
            {children}
          </HeroModal.Body>
        </HeroModal.Dialog>
      </HeroModal.Container>
    </HeroModal.Backdrop>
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
    <HeroDrawer.Backdrop
      isOpen={open}
      onOpenChange={onOpenChange}
      variant="blur"
      className="z-50"
    >
      <HeroDrawer.Content placement="right">
        <HeroDrawer.Dialog className="flex h-full w-full max-w-[460px] flex-col rounded-none border-l border-border bg-overlay p-6 shadow-2xl sm:rounded-l-3xl">
          <HeroDrawer.CloseTrigger />
          <HeroDrawer.Header className="mb-4 border-b border-separator pb-4 pr-10">
            <HeroDrawer.Heading className="font-display text-lg font-bold tracking-tight text-foreground">
              {title}
            </HeroDrawer.Heading>
            {description ? (
              <p className="mt-1 text-xs text-muted">{description}</p>
            ) : null}
          </HeroDrawer.Header>
          <HeroDrawer.Body className="flex flex-1 flex-col gap-4 overflow-y-auto px-0 py-1">
            {children}
          </HeroDrawer.Body>
        </HeroDrawer.Dialog>
      </HeroDrawer.Content>
    </HeroDrawer.Backdrop>
  );
}

// ============================================================================
// Skeleton, EmptyState & ErrorState (HeroUI v3 Skeleton + Alert)
// ============================================================================

export function Skeleton({ className }: { className?: string }) {
  return <HeroSkeleton className={cn('rounded-xl', className)} />;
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
    <div className="flex flex-col items-center justify-center gap-2.5 py-16 text-center">
      {icon ? (
        <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/12 text-accent ring-1 ring-accent/20">
          {icon}
        </div>
      ) : null}
      <p className="font-display text-sm font-bold text-foreground">{title}</p>
      {description ? (
        <p className="max-w-sm text-xs leading-relaxed text-muted">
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
    <HeroAlert status="danger" className="rounded-2xl">
      <HeroAlert.Indicator />
      <HeroAlert.Content>
        <HeroAlert.Title className="text-xs font-semibold">
          Đã xảy ra lỗi tải dữ liệu
        </HeroAlert.Title>
        <HeroAlert.Description className="text-xs">
          {message}
        </HeroAlert.Description>
      </HeroAlert.Content>
      {onRetry ? (
        <Button variant="secondary" size="sm" onPress={onRetry}>
          Thử lại
        </Button>
      ) : null}
    </HeroAlert>
  );
}
