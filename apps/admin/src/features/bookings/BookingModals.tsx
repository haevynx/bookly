import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PaymentStatus } from '@bookly/shared-types';
import { toast } from 'sonner';
import {
  Add,
  Calendar,
  Card as CardIcon,
  Clock,
  MoneyRecive,
  ScanBarcode,
  TickCircle,
} from '../../components/ui/Icons';
import {
  Badge,
  Button,
  CurrencyInput,
  DatePickerField,
  DialogModal,
  Input,
  SelectField,
  Textarea,
} from '../../components/ui/primitives';
import { cn, formatVnd } from '../../lib/utils';
import {
  adminApi,
  type AdminBookingItem,
  type AdminBranchItem,
  type AdminStaffItem,
} from '../../shared/api/adminApi';

function getTodayDateStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

/* ============================================================================
   1. WALK-IN / PHONE BOOKING MODAL (3-Layer Idempotent Safe Booking)
   ============================================================================ */
export function WalkInBookingModal({
  open,
  onOpenChange,
  businessId,
  branches,
  staffList,
  defaultBranchId,
  defaultDate,
  defaultGuestName,
  defaultGuestPhone,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: string;
  branches: AdminBranchItem[];
  staffList: AdminStaffItem[];
  defaultBranchId?: string;
  defaultDate?: string;
  defaultGuestName?: string;
  defaultGuestPhone?: string;
  onCreated?: (booking: AdminBookingItem) => void;
}) {
  const queryClient = useQueryClient();
  const [branchId, setBranchId] = useState(
    defaultBranchId || branches[0]?.id || '',
  );
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [staffId, setStaffId] = useState<string>('');
  const [date, setDate] = useState(defaultDate || getTodayDateStr());
  const [selectedStartAt, setSelectedStartAt] = useState<string>('');
  const [guestName, setGuestName] = useState(defaultGuestName ?? '');
  const [guestPhone, setGuestPhone] = useState(defaultGuestPhone ?? '');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) {
      setBranchId(defaultBranchId || branches[0]?.id || '');
      setDate(defaultDate || getTodayDateStr());
      setGuestName(defaultGuestName ?? '');
      setGuestPhone(defaultGuestPhone ?? '');
      setSelectedStartAt('');
      setNote('');
    }
  }, [
    open,
    defaultBranchId,
    defaultDate,
    defaultGuestName,
    defaultGuestPhone,
    branches,
  ]);

  const branchServicesQuery = useQuery({
    queryKey: ['admin-walkin-services', businessId, branchId],
    queryFn: () => adminApi.listBranchServices(businessId, branchId),
    enabled: open && Boolean(branchId),
  });

  const availableServices = useMemo(
    () =>
      (branchServicesQuery.data ?? []).filter(
        (s) => s.isAvailable && s.service.isActive,
      ),
    [branchServicesQuery.data],
  );

  const branchStaff = useMemo(
    () =>
      staffList.filter(
        (s) => s.isActive && s.isBookable && s.branch.id === branchId,
      ),
    [staffList, branchId],
  );

  const availabilityQuery = useQuery({
    queryKey: [
      'admin-walkin-availability',
      branchId,
      date,
      selectedServiceIds.join(','),
      staffId,
    ],
    queryFn: () =>
      adminApi.getBranchAvailability(branchId, {
        date,
        serviceIds: selectedServiceIds,
        staffId: staffId || undefined,
      }),
    enabled: open && Boolean(branchId) && Boolean(date) && selectedServiceIds.length > 0,
  });

  const summary = useMemo(() => {
    const selected = availableServices.filter((s) =>
      selectedServiceIds.includes(s.serviceId),
    );
    return {
      totalPrice: selected.reduce((sum, s) => sum + s.effectivePriceAmount, 0),
      totalMinutes: selected.reduce(
        (sum, s) => sum + s.effectiveDurationMinutes,
        0,
      ),
    };
  }, [availableServices, selectedServiceIds]);

  const createMutation = useMutation({
    mutationFn: () => {
      const idempotencyKey =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `walkin-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      return adminApi.createBooking(
        {
          branchId,
          serviceIds: selectedServiceIds,
          staffId: staffId || null,
          startAt: selectedStartAt,
          bookedForName: guestName.trim(),
          bookedForPhone: guestPhone.trim() || undefined,
          customerNote: note.trim() || undefined,
        },
        idempotencyKey,
      );
    },
    onSuccess: (created) => {
      toast.success(`Đã tạo lịch hẹn ${created.bookingCode} cho ${guestName.trim()}`);
      void queryClient.invalidateQueries({ queryKey: ['admin-bookings'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-customers'] });
      onCreated?.(created);
      onOpenChange(false);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Không thể tạo lịch hẹn');
    },
  });

  const toggleService = (serviceId: string) => {
    setSelectedStartAt('');
    setSelectedServiceIds((prev) => {
      if (prev.includes(serviceId)) {
        return prev.filter((id) => id !== serviceId);
      }
      if (prev.length >= 5) {
        toast.info('Tối đa 5 dịch vụ trong 1 lịch hẹn');
        return prev;
      }
      return [...prev, serviceId];
    });
  };

  const slots = availabilityQuery.data?.slots ?? [];

  return (
    <DialogModal
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title="Tạo lịch hẹn nhanh (Walk-in / Điện thoại)"
      description="Kiểm tra khung giờ trống trực tiếp và chống trùng lịch 3 lớp cho khách đến trực tiếp hoặc đặt qua hotline."
    >
      <div className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              Tên khách hàng *
            </label>
            <Input
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="VD: Nguyễn Minh Quân"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              Số điện thoại
            </label>
            <Input
              value={guestPhone}
              onChange={(e) => setGuestPhone(e.target.value)}
              placeholder="0909123456"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              Chi nhánh *
            </label>
            <SelectField
              value={branchId}
              onChange={(val) => {
                setBranchId(val);
                setSelectedServiceIds([]);
                setStaffId('');
                setSelectedStartAt('');
              }}
              options={branches.map((b) => ({ value: b.id, label: b.name }))}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              Chuyên viên
            </label>
            <SelectField
              value={staffId}
              onChange={(val) => {
                setStaffId(val);
                setSelectedStartAt('');
              }}
              options={[
                { value: '', label: 'Bất kỳ thợ trống' },
                ...branchStaff.map((s) => ({
                  value: s.id,
                  label: s.displayName,
                })),
              ]}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              Ngày hẹn *
            </label>
            <DatePickerField
              value={date}
              onChange={(val) => {
                setDate(val);
                setSelectedStartAt('');
              }}
            />
          </div>
        </div>

        {/* Service selector */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-semibold text-foreground">
              Chọn dịch vụ ({selectedServiceIds.length}/5) *
            </label>
            {summary.totalMinutes > 0 ? (
              <span className="tabular-nums text-xs font-bold text-accent">
                {summary.totalMinutes} phút · {formatVnd(summary.totalPrice)}
              </span>
            ) : null}
          </div>
          <div className="grid max-h-[150px] gap-2 overflow-y-auto rounded-[14px] border border-border bg-surface-secondary/40 p-2.5 sm:grid-cols-2">
            {availableServices.length === 0 ? (
              <p className="col-span-2 py-4 text-center text-xs text-muted">
                Chi nhánh này chưa bật dịch vụ nào.
              </p>
            ) : (
              availableServices.map((svc) => {
                const active = selectedServiceIds.includes(svc.serviceId);
                return (
                  <button
                    key={svc.serviceId}
                    type="button"
                    onClick={() => toggleService(svc.serviceId)}
                    className={cn(
                      'flex items-center justify-between rounded-[10px] border px-3 py-2 text-left text-xs transition-all',
                      active
                        ? 'border-accent bg-accent/15 text-foreground'
                        : 'border-border/70 bg-surface text-muted hover:border-accent/40 hover:text-foreground',
                    )}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate font-semibold text-foreground">
                        {svc.service.name}
                      </div>
                      <div className="text-[11px] text-muted">
                        {svc.effectiveDurationMinutes} phút
                      </div>
                    </div>
                    <span className="tabular-nums shrink-0 font-bold text-accent">
                      {formatVnd(svc.effectivePriceAmount)}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Available slots */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-foreground">
            Khung giờ còn trống *
          </label>
          {selectedServiceIds.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-border p-4 text-center text-xs text-muted">
              Chọn ít nhất 1 dịch vụ để xem các khung giờ còn trống.
            </div>
          ) : availabilityQuery.isLoading ? (
            <div className="rounded-[12px] border border-border p-4 text-center text-xs text-muted">
              Đang kiểm tra lịch trống...
            </div>
          ) : slots.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-amber-500/40 bg-amber-500/5 p-4 text-center text-xs text-amber-500">
              Không còn khung giờ trống vào ngày này. Hãy chọn ngày khác hoặc chuyển sang "Bất kỳ thợ trống".
            </div>
          ) : (
            <div className="grid max-h-[140px] grid-cols-4 gap-2 overflow-y-auto rounded-[14px] border border-border bg-surface-secondary/35 p-2.5 sm:grid-cols-6">
              {slots.map((slot) => {
                const picked = selectedStartAt === slot.startAt;
                return (
                  <button
                    key={slot.startAt}
                    type="button"
                    onClick={() => setSelectedStartAt(slot.startAt)}
                    className={cn(
                      'tabular-nums rounded-[8px] border py-1.5 text-xs font-bold transition-all',
                      picked
                        ? 'border-accent bg-accent text-accent-foreground shadow-sm'
                        : 'border-border bg-surface text-foreground hover:border-accent/50',
                    )}
                  >
                    {slot.localStartTime}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-foreground">
            Ghi chú yêu cầu của khách
          </label>
          <Textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="VD: Khách vãng lai tại quầy, cắt Skin Fade giữ mái dài..."
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button
            variant="brand"
            disabled={
              !guestName.trim() ||
              !branchId ||
              selectedServiceIds.length === 0 ||
              !selectedStartAt ||
              createMutation.isPending
            }
            onClick={() => createMutation.mutate()}
          >
            <Add size={16} color="currentColor" />
            {createMutation.isPending ? 'Đang đặt lịch...' : 'Xác nhận đặt lịch'}
          </Button>
        </div>
      </div>
    </DialogModal>
  );
}

/* ============================================================================
   2. RESCHEDULE BOOKING MODAL (Change Date / Time / Staff)
   ============================================================================ */
export function RescheduleBookingModal({
  booking,
  staffList,
  onClose,
  onUpdated,
}: {
  booking: AdminBookingItem | null;
  staffList: AdminStaffItem[];
  onClose: () => void;
  onUpdated?: (updated: AdminBookingItem) => void;
}) {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(getTodayDateStr());
  const [staffId, setStaffId] = useState('');
  const [startAt, setStartAt] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (booking) {
      const d = new Date(booking.startAt);
      setDate(
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate(),
        ).padStart(2, '0')}`,
      );
      setStaffId(booking.staff.id);
      setStartAt('');
      setReason('');
    }
  }, [booking]);

  const branchStaff = useMemo(
    () =>
      booking
        ? staffList.filter(
            (s) => s.isActive && s.isBookable && s.branch.id === booking.branch.id,
          )
        : [],
    [booking, staffList],
  );

  // Need base serviceIds from branch services matching booking items or fallback
  const branchServicesQuery = useQuery({
    queryKey: ['admin-reschedule-services', booking?.branch.id],
    queryFn: () =>
      adminApi.listBranchServices(
        // Use branch services endpoint via staff/branch info - pass through if available
        booking!.branch.id,
        booking!.branch.id,
      ),
    enabled: false,
  });
  void branchServicesQuery;

  // Build local time slots cleanly (08:00 - 20:30 every 15 mins) so shop can pick exact time
  // Backend rescheduleBooking still enforces strict working hours + advisory lock + Exclusion Constraint!
  const quickTimeSlots = useMemo(() => {
    const list: Array<{ label: string; iso: string }> = [];
    if (!date) return list;
    for (let h = 8; h <= 20; h++) {
      for (const m of [0, 15, 30, 45]) {
        if (h === 20 && m > 30) continue;
        const hh = String(h).padStart(2, '0');
        const mm = String(m).padStart(2, '0');
        const localDate = new Date(`${date}T${hh}:${mm}:00`);
        list.push({ label: `${hh}:${mm}`, iso: localDate.toISOString() });
      }
    }
    return list;
  }, [date]);

  const rescheduleMutation = useMutation({
    mutationFn: () =>
      adminApi.rescheduleBooking(booking!.id, {
        startAt,
        staffId: staffId || undefined,
        reason: reason.trim() || undefined,
      }),
    onSuccess: (updated) => {
      toast.success(`Đã đổi lịch ${updated.bookingCode} thành công`);
      void queryClient.invalidateQueries({ queryKey: ['admin-bookings'] });
      onUpdated?.(updated);
      onClose();
    },
    onError: (err) => {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Khung giờ hoặc thợ mới không khả dụng',
      );
    },
  });

  return (
    <DialogModal
      open={Boolean(booking)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`Đổi giờ / Đổi thợ (${booking?.bookingCode ?? ''})`}
      description="Hệ thống tự động kiểm tra ca làm của thợ mới và giữ nguyên lịch cũ nếu khung giờ mới bị trùng."
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              Ngày mới *
            </label>
            <DatePickerField
              value={date}
              onChange={(v) => {
                setDate(v);
                setStartAt('');
              }}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              Chuyên viên phụ trách
            </label>
            <SelectField
              value={staffId}
              onChange={setStaffId}
              options={branchStaff.map((s) => ({
                value: s.id,
                label: s.displayName,
              }))}
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-foreground">
            Chọn giờ bắt đầu mới *
          </label>
          <div className="grid max-h-[160px] grid-cols-4 gap-1.5 overflow-y-auto rounded-[12px] border border-border bg-surface-secondary/40 p-2 sm:grid-cols-6">
            {quickTimeSlots.map((slot) => (
              <button
                key={slot.label}
                type="button"
                onClick={() => setStartAt(slot.iso)}
                className={cn(
                  'tabular-nums rounded-[8px] border py-1.5 text-xs font-bold transition-all',
                  startAt === slot.iso
                    ? 'border-accent bg-accent text-accent-foreground'
                    : 'border-border bg-surface text-foreground hover:border-accent/50',
                )}
              >
                {slot.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-foreground">
            Lý do đổi lịch (tùy chọn)
          </label>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="VD: Khách gọi xin lùi 30 phút"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Quay lại
          </Button>
          <Button
            variant="brand"
            disabled={!startAt || rescheduleMutation.isPending}
            onClick={() => rescheduleMutation.mutate()}
          >
            <Calendar size={15} color="currentColor" />
            {rescheduleMutation.isPending ? 'Đang cập nhật...' : 'Lưu lịch mới'}
          </Button>
        </div>
      </div>
    </DialogModal>
  );
}

/* ============================================================================
   3. POS CHECKOUT MODAL (Cash / VietQR / Card + Tip + Receipt)
   ============================================================================ */
const POS_METHODS = [
  { key: 'Tiền mặt', label: 'Tiền mặt' },
  { key: 'Chuyển khoản VietQR', label: 'VietQR / Chuyển khoản' },
  { key: 'Quẹt thẻ POS', label: 'Thẻ ngân hàng' },
] as const;

export function PosCheckoutModal({
  booking,
  mode,
  onClose,
  onCompleted,
}: {
  booking: AdminBookingItem | null;
  mode: 'complete' | 'markPaid';
  onClose: () => void;
  onCompleted: (updated: AdminBookingItem) => void;
}) {
  const queryClient = useQueryClient();
  const [method, setMethod] = useState<string>(POS_METHODS[0].key);
  const [tipAmount, setTipAmount] = useState<number>(0);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (booking) {
      setMethod(POS_METHODS[0].key);
      setTipAmount(0);
      setNote(booking.internalNote ?? '');
    }
  }, [booking]);

  const checkoutMutation = useMutation({
    mutationFn: async () => {
      if (!booking) throw new Error('No booking');
      const posTag = [
        `Hình thức: ${method}`,
        tipAmount > 0 ? `Tip thợ: ${formatVnd(tipAmount)}` : null,
        note.trim() ? `Ghi chú: ${note.trim()}` : null,
      ]
        .filter(Boolean)
        .join(' · ');

      if (mode === 'complete') {
        return adminApi.completeBooking(booking.id, {
          paymentStatus: PaymentStatus.PAID,
          internalNote: posTag,
        });
      }
      await adminApi.updateInternalNote(booking.id, posTag);
      return adminApi.updatePaymentStatus(booking.id, PaymentStatus.PAID);
    },
    onSuccess: (updated) => {
      toast.success(
        mode === 'complete'
          ? `Đã hoàn tất & thu tiền đơn ${updated.bookingCode}`
          : `Đã ghi nhận thanh toán đơn ${updated.bookingCode}`,
      );
      void queryClient.invalidateQueries({ queryKey: ['admin-bookings'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-customers'] });
      onCompleted(updated);
      onClose();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Lỗi thu ngân');
    },
  });

  if (!booking) return null;
  const grandTotal = booking.totalPriceAmount + Math.max(0, tipAmount);

  return (
    <DialogModal
      open={Boolean(booking)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`Thu ngân POS · ${booking.bookingCode}`}
      description="Ghi nhận hình thức thanh toán tại quầy, tiền tip cho thợ và tự động cộng tem thành viên."
    >
      <div className="space-y-4">
        <div className="rounded-[14px] border border-border bg-surface-secondary/45 p-3.5 text-sm">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Khách hàng</span>
            <span className="font-semibold text-foreground">
              {booking.bookedForName ?? booking.customer?.fullName ?? 'Khách lẻ'}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-muted">
            <span>Tiền dịch vụ</span>
            <span className="tabular-nums font-semibold text-foreground">
              {formatVnd(booking.totalPriceAmount)}
            </span>
          </div>
          {tipAmount > 0 ? (
            <div className="mt-1 flex items-center justify-between text-xs text-emerald-500">
              <span>Tip cho {booking.staff.displayName}</span>
              <span className="tabular-nums font-semibold">
                +{formatVnd(tipAmount)}
              </span>
            </div>
          ) : null}
          <div className="mt-2.5 flex items-center justify-between border-t border-border pt-2.5 text-base font-bold">
            <span>Tổng thu tại quầy</span>
            <span className="tabular-nums text-accent">
              {formatVnd(grandTotal)}
            </span>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-foreground">
            Hình thức thanh toán tại cửa hàng
          </label>
          <div className="grid grid-cols-3 gap-2">
            {POS_METHODS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setMethod(item.key)}
                className={cn(
                  'rounded-[10px] border px-2.5 py-2 text-xs font-semibold transition-all',
                  method === item.key
                    ? 'border-accent bg-accent/15 text-accent'
                    : 'border-border bg-surface text-muted hover:text-foreground',
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-foreground">
            Tiền Tip cho thợ (tùy chọn)
          </label>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {[0, 20000, 50000, 100000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setTipAmount(v)}
                className={cn(
                  'tabular-nums rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                  tipAmount === v
                    ? 'border-accent bg-accent/15 text-accent'
                    : 'border-border bg-surface-secondary text-muted',
                )}
              >
                {v === 0 ? 'Không tip' : `+${formatVnd(v)}`}
              </button>
            ))}
          </div>
          <CurrencyInput
            value={tipAmount > 0 ? String(tipAmount) : ''}
            onChange={(raw) => setTipAmount(Number(raw) || 0)}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-foreground">
            Ghi chú nội bộ / quầy thu ngân
          </label>
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="VD: Đã xuất hóa đơn, khách hài lòng kiểu Fade..."
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Đóng
          </Button>
          <Button
            variant="brand"
            disabled={checkoutMutation.isPending}
            onClick={() => checkoutMutation.mutate()}
          >
            <MoneyRecive size={16} color="currentColor" variant="Bold" />
            {checkoutMutation.isPending
              ? 'Đang xử lý...'
              : 'Xác nhận thu tiền & Xem biên lai'}
          </Button>
        </div>
      </div>
    </DialogModal>
  );
}

/* ============================================================================
   4. PRINTABLE RECEIPT MODAL (Salon Invoice)
   ============================================================================ */
export function BookingReceiptModal({
  booking,
  businessName,
  onClose,
}: {
  booking: AdminBookingItem | null;
  businessName: string;
  onClose: () => void;
}) {
  if (!booking) return null;

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=420,height=640');
    if (!win) {
      window.print();
      return;
    }
    const itemsHtml = booking.items
      .map(
        (it) =>
          `<tr><td style="padding:6px 0">${it.serviceName} (${it.durationMinutes}p)</td><td style="text-align:right;font-weight:600">${formatVnd(it.unitPrice)}</td></tr>`,
      )
      .join('');
    win.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Biên lai ${booking.bookingCode}</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 20px; color: #111; max-width: 340px; margin: 0 auto; }
      h1 { font-size: 18px; margin: 0 0 4px; text-align: center; }
      .sub { font-size: 12px; color: #555; text-align: center; margin-bottom: 16px; }
      .line { border-top: 1px dashed #999; margin: 12px 0; }
      table { width: 100%; border-collapse: collapse; font-size: 13px; }
      .total { font-size: 16px; font-weight: 700; }
      .note { font-size: 11px; color: #555; margin-top: 10px; }
      .footer { text-align: center; font-size: 11px; color: #777; margin-top: 18px; }
    </style>
  </head>
  <body>
    <h1>${businessName}</h1>
    <div class="sub">${booking.branch.name}<br/>Biên lai dịch vụ · ${booking.bookingCode}</div>
    <div class="line"></div>
    <table>
      <tr><td>Khách hàng:</td><td style="text-align:right;font-weight:600">${booking.bookedForName ?? booking.customer?.fullName ?? 'Khách lẻ'}</td></tr>
      <tr><td>Chuyên viên:</td><td style="text-align:right">${booking.staff.displayName}</td></tr>
      <tr><td>Thời gian:</td><td style="text-align:right">${new Date(booking.startAt).toLocaleString('vi-VN')}</td></tr>
    </table>
    <div class="line"></div>
    <table>${itemsHtml}</table>
    <div class="line"></div>
    <table>
      ${booking.discountAmount ? `<tr><td>Giảm giá (${booking.voucherCodeSnapshot ?? 'Voucher'})</td><td style="text-align:right">-${formatVnd(booking.discountAmount)}</td></tr>` : ''}
      <tr class="total"><td>TỔNG THANH TOÁN</td><td style="text-align:right">${formatVnd(booking.totalPriceAmount)}</td></tr>
    </table>
    ${booking.internalNote ? `<div class="note">${booking.internalNote}</div>` : ''}
    <div class="footer">Cảm ơn quý khách đã sử dụng dịch vụ tại Bookly!<br/>Hẹn gặp lại quý khách.</div>
    <script>window.onload = function(){ window.print(); };</script>
  </body>
</html>`);
    win.document.close();
  };

  return (
    <DialogModal
      open={Boolean(booking)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Biên lai thanh toán"
      description="Biên lai điện tử chuẩn khổ in nhiệt 80mm hoặc lưu PDF cho khách hàng."
    >
      <div className="space-y-4">
        <div className="rounded-[16px] border border-dashed border-border bg-surface-secondary/50 p-5 text-sm">
          <div className="text-center">
            <div className="font-display text-base font-extrabold text-foreground">
              {businessName}
            </div>
            <div className="text-xs text-muted">{booking.branch.name}</div>
            <div className="mt-1 inline-flex items-center gap-1.5">
              <Badge variant="brand">{booking.bookingCode}</Badge>
              <Badge
                variant={
                  booking.paymentStatus === PaymentStatus.PAID
                    ? 'success'
                    : 'warn'
                }
              >
                {booking.paymentStatus === PaymentStatus.PAID
                  ? 'Đã thanh toán'
                  : 'Chưa thanh toán'}
              </Badge>
            </div>
          </div>

          <div className="my-3.5 space-y-1.5 border-y border-dashed border-border py-3 text-xs">
            <div className="flex justify-between">
              <span className="text-muted">Khách hàng</span>
              <span className="font-semibold text-foreground">
                {booking.bookedForName ?? booking.customer?.fullName ?? 'Khách lẻ'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Chuyên viên</span>
              <span className="font-semibold text-foreground">
                {booking.staff.displayName}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Thời gian</span>
              <span className="tabular-nums text-foreground">
                {new Date(booking.startAt).toLocaleString('vi-VN')}
              </span>
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            {booking.items.map((it) => (
              <div key={it.id} className="flex justify-between">
                <span className="text-foreground">
                  {it.serviceName}{' '}
                  <span className="text-muted">({it.durationMinutes}p)</span>
                </span>
                <span className="tabular-nums font-semibold">
                  {formatVnd(it.unitPrice)}
                </span>
              </div>
            ))}
            {booking.discountAmount ? (
              <div className="flex justify-between text-emerald-500">
                <span>Giảm giá ({booking.voucherCodeSnapshot ?? 'Ưu đãi'})</span>
                <span className="tabular-nums">
                  -{formatVnd(booking.discountAmount)}
                </span>
              </div>
            ) : null}
          </div>

          <div className="mt-3.5 flex items-center justify-between border-t border-dashed border-border pt-3 text-base font-extrabold">
            <span>Tổng thanh toán</span>
            <span className="tabular-nums text-accent">
              {formatVnd(booking.totalPriceAmount)}
            </span>
          </div>

          {booking.internalNote ? (
            <div className="mt-2.5 rounded-[10px] bg-surface/70 px-3 py-2 text-[11px] text-muted">
              {booking.internalNote}
            </div>
          ) : null}
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Đóng
          </Button>
          <Button variant="brand" onClick={handlePrint}>
            <CardIcon size={15} color="currentColor" variant="Bold" />
            In / Lưu PDF biên lai
          </Button>
        </div>
      </div>
    </DialogModal>
  );
}

/* ============================================================================
   5. WEBCAM QR SCANNER WIDGET (BarcodeDetector API with graceful fallback)
   ============================================================================ */
export function QrCameraScanner({
  onDetected,
}: {
  onDetected: (code: string) => void;
}) {
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let rafId = 0;

    async function startCamera() {
      try {
        setError(null);
        if (!navigator.mediaDevices?.getUserMedia) {
          setError('Trình duyệt không hỗ trợ truy cập Camera.');
          setActive(false);
          return;
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const BarcodeDetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts: { formats: string[] }) => {
              detect: (
                el: HTMLVideoElement,
              ) => Promise<Array<{ rawValue?: string }>>;
            };
          }
        ).BarcodeDetector;

        if (!BarcodeDetectorCtor) {
          setError(
            'Camera đã bật nhưng trình duyệt này chưa hỗ trợ tự nhận diện QR (hỗ trợ tốt trên Chrome/Edge/macOS). Bạn có thể nhập mã trực tiếp bên dưới.',
          );
          return;
        }

        const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
        const scan = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            const results = await detector.detect(videoRef.current);
            const raw = results[0]?.rawValue?.trim();
            if (raw) {
              const match = raw.match(/BK-[A-Z0-9-]+/i);
              const extracted = (match ? match[0] : raw).toUpperCase();
              onDetected(extracted);
              setActive(false);
              return;
            }
          } catch {
            // Keep scanning
          }
          rafId = requestAnimationFrame(() => {
            void scan();
          });
        };
        rafId = requestAnimationFrame(() => {
          void scan();
        });
      } catch {
        setError(
          'Không thể mở Camera (chưa cấp quyền hoặc thiết bị không có webcam). Hãy nhập mã thủ công.',
        );
        setActive(false);
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [active, onDetected]);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-muted">
          <Clock size={13} color="currentColor" />
          Quét nhanh từ màn hình điện thoại khách
        </span>
        <Button
          size="sm"
          variant={active ? 'dangerSoft' : 'outline'}
          onClick={() => setActive((v) => !v)}
        >
          <ScanBarcode size={14} color="currentColor" />
          {active ? 'Tắt Camera' : 'Mở Camera quét QR'}
        </Button>
      </div>

      {active ? (
        <div className="relative overflow-hidden rounded-[14px] border border-accent/40 bg-black">
          <video
            ref={videoRef}
            muted
            playsInline
            className="h-48 w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-32 w-32 rounded-2xl border-2 border-accent shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
          </div>
        </div>
      ) : null}

      {error ? (
        <p className="rounded-[10px] border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-400">
          {error}
        </p>
      ) : null}

      <div className="hidden">
        <TickCircle size={12} color="currentColor" />
      </div>
    </div>
  );
}
