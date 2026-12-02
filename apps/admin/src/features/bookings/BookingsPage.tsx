import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowsClockwise,
  CalendarBlank,
  Check,
  CheckCircle,
  Clock,
  Columns,
  CreditCard,
  MagnifyingGlass,
  Play,
  QrCode,
  Scissors,
  Table,
  User,
  UserMinus,
  WarningCircle,
  XCircle,
} from '@phosphor-icons/react';
import { BookingStatus, PaymentStatus } from '@bookly/shared-types';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Card,
  DialogModal,
  Input,
  SheetDrawer,
  Skeleton,
} from '../../components/ui/primitives';
import {
  cn,
  formatVnd,
  getBookingStatusVisual,
  getInitials,
} from '../../lib/utils';
import { adminApi, type AdminBookingItem } from '../../shared/api/adminApi';

const STATUS_TABS: Array<{ label: string; value: string }> = [
  { label: 'Tất cả', value: '' },
  { label: 'Chờ duyệt', value: BookingStatus.PENDING },
  { label: 'Đã xác nhận', value: BookingStatus.CONFIRMED },
  { label: 'Đang phục vụ', value: BookingStatus.IN_PROGRESS },
  { label: 'Hoàn thành', value: BookingStatus.COMPLETED },
  { label: 'Đã hủy', value: BookingStatus.CANCELLED },
];

const QUICK_REASONS = [
  'Thợ phụ trách bận đột xuất',
  'Khách yêu cầu hủy qua điện thoại',
  'Trùng lịch bảo trì chi nhánh',
];

export function BookingsPage({ businessId }: { businessId: string }) {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<'table' | 'board'>('board');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selectedBooking, setSelectedBooking] =
    useState<AdminBookingItem | null>(null);
  const [reasonModal, setReasonModal] = useState<{
    mode: 'reject' | 'cancel';
    booking: AdminBookingItem;
  } | null>(null);
  const [reasonText, setReasonText] = useState('');
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkInCode, setCheckInCode] = useState('');

  const checkInMutation = useMutation({
    mutationFn: (code: string) => adminApi.checkInBooking(businessId, code),
    onSuccess: (updated) => {
      refreshAll(updated);
      setCheckInOpen(false);
      setCheckInCode('');
      setSelectedBooking(updated);
      toast.success(`Đã check-in thành công (${updated.bookingCode})`);
    },
    onError: (err) => toast.error(err.message),
  });

  const bookingsQuery = useQuery({
    queryKey: ['admin-bookings', businessId, statusFilter, search],
    queryFn: () =>
      adminApi.listBusinessBookings(businessId, {
        status: statusFilter || undefined,
        search: search || undefined,
      }),
  });

  const staffQuery = useQuery({
    queryKey: ['admin-staff', businessId],
    queryFn: () => adminApi.listStaff(businessId),
  });

  const refreshAll = (updated?: AdminBookingItem) => {
    if (updated && selectedBooking?.id === updated.id) {
      setSelectedBooking(updated);
    }
    void queryClient.invalidateQueries({ queryKey: ['admin-bookings'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
  };

  const actionMutation = useMutation({
    mutationFn: async (action: {
      type:
        | 'confirm'
        | 'reject'
        | 'start'
        | 'complete'
        | 'noShow'
        | 'cancel'
        | 'markPaid';
      booking: AdminBookingItem;
      reason?: string;
    }) => {
      switch (action.type) {
        case 'confirm':
          return adminApi.confirmBooking(action.booking.id);
        case 'reject':
          return adminApi.rejectBooking(
            action.booking.id,
            action.reason?.trim() || '',
          );
        case 'start':
          return adminApi.startBooking(action.booking.id);
        case 'complete':
          return adminApi.completeBooking(
            action.booking.id,
            PaymentStatus.PAID,
          );
        case 'noShow':
          return adminApi.markNoShow(action.booking.id);
        case 'cancel':
          return adminApi.cancelBooking(
            action.booking.id,
            action.reason?.trim() || '',
          );
        case 'markPaid':
          return adminApi.updatePaymentStatus(
            action.booking.id,
            PaymentStatus.PAID,
          );
      }
    },
    onSuccess: (updated, vars) => {
      refreshAll(updated);
      setReasonModal(null);
      setReasonText('');
      const labels: Record<typeof vars.type, string> = {
        confirm: 'Đã xác nhận lịch hẹn',
        reject: 'Đã từ chối lịch hẹn',
        start: 'Đã bắt đầu phục vụ khách',
        complete: 'Hoàn tất & ghi nhận thanh toán',
        noShow: 'Đã đánh dấu khách không đến',
        cancel: 'Đã hủy lịch hẹn',
        markPaid: 'Đã cập nhật thanh toán PAID',
      };
      toast.success(`${labels[vars.type]} (${vars.booking.bookingCode})`);
    },
    onError: (err) => toast.error(err.message),
  });

  const openReasonModal = (
    mode: 'reject' | 'cancel',
    booking: AdminBookingItem,
  ) => {
    setReasonText('');
    setReasonModal({ mode, booking });
  };

  const bookings = useMemo(
    () => bookingsQuery.data?.data ?? [],
    [bookingsQuery.data?.data],
  );

  // Build Squire/Fresha-style Staff Columns for Board View
  const staffColumns = useMemo(() => {
    const map = new Map<
      string,
      { staffId: string; staffName: string; branchName: string; items: AdminBookingItem[] }
    >();

    for (const s of staffQuery.data ?? []) {
      map.set(s.id, {
        staffId: s.id,
        staffName: s.displayName,
        branchName: s.branch.name,
        items: [],
      });
    }

    for (const bk of bookings) {
      const existing = map.get(bk.staff.id);
      if (existing) {
        existing.items.push(bk);
      } else {
        map.set(bk.staff.id, {
          staffId: bk.staff.id,
          staffName: bk.staff.displayName,
          branchName: bk.branch.name,
          items: [bk],
        });
      }
    }

    return Array.from(map.values());
  }, [bookings, staffQuery.data]);

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
            APPOINTMENT DISPATCH
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-atelier-text">
            Lịch hẹn &amp; Điều phối
          </h1>
          <p className="mt-1 text-sm text-atelier-muted">
            Chuyển đổi giữa bảng điều phối theo ghế thợ (Squire Board) và danh sách chi tiết
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Board / Table Switcher */}
          <div className="inline-flex rounded-xl border border-atelier-border bg-atelier-subtle p-1">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                viewMode === 'board'
                  ? 'bg-atelier-surface text-atelier-text shadow-xs'
                  : 'text-atelier-muted hover:text-atelier-text',
              )}
            >
              <Columns size={15} weight="duotone" />
              Cột theo Thợ
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                viewMode === 'table'
                  ? 'bg-atelier-surface text-atelier-text shadow-xs'
                  : 'text-atelier-muted hover:text-atelier-text',
              )}
            >
              <Table size={15} weight="duotone" />
              Dạng Bảng
            </button>
          </div>

          <div className="relative">
            <MagnifyingGlass
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-atelier-muted"
            />
            <Input
              placeholder="Tìm mã BK-..., khách, SĐT..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9.5 w-60 pl-9 text-xs"
            />
          </div>

          <Button
            variant="brand"
            size="md"
            onClick={() => {
              setCheckInCode('');
              setCheckInOpen(true);
            }}
          >
            <QrCode size={16} weight="bold" />
            Check-in QR
          </Button>

          <Button
            variant="secondary"
            size="md"
            onClick={() => void bookingsQuery.refetch()}
          >
            <ArrowsClockwise size={15} />
            Làm mới
          </Button>
        </div>
      </div>

      {/* Animated Status Filter Pills */}
      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-atelier-border bg-atelier-subtle p-1">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.value;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={cn(
                'relative z-10 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                active
                  ? 'text-atelier-text'
                  : 'text-atelier-muted hover:text-atelier-text',
              )}
            >
              {active ? (
                <motion.span
                  layoutId="bookings-status-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  className="absolute inset-0 -z-10 rounded-lg bg-atelier-surface shadow-xs"
                />
              ) : null}
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      {bookingsQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="space-y-3 p-5">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </Card>
          ))}
        </div>
      ) : bookingsQuery.isError ? (
        <div className="flex items-center gap-2.5 rounded-2xl border border-rose-500/25 bg-rose-500/10 p-4 text-sm text-rose-600">
          <WarningCircle size={20} weight="fill" />
          <span>{bookingsQuery.error.message}</span>
        </div>
      ) : viewMode === 'board' ? (
        /* Squire / Fresha Staff Columns Board */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {staffColumns.map((col) => (
            <Card key={col.staffId} className="flex flex-col overflow-hidden">
              <div className="flex items-center justify-between border-b border-atelier-border bg-atelier-bg/60 px-4 py-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full border border-atelier-brand/30 bg-atelier-brand-soft text-xs font-extrabold text-atelier-brand">
                    {getInitials(col.staffName)}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-atelier-text">
                      {col.staffName}
                    </div>
                    <div className="text-[11px] text-atelier-muted">
                      {col.branchName}
                    </div>
                  </div>
                </div>
                <Badge variant="muted" className="tabular-nums">
                  {col.items.length} lịch
                </Badge>
              </div>

              <div className="flex-1 space-y-2.5 p-3.5">
                {col.items.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-atelier-border py-10 text-xs text-atelier-muted">
                    <CalendarBlank size={22} weight="duotone" className="mb-1.5 opacity-60" />
                    Trống lịch trong bộ lọc hiện tại
                  </div>
                ) : (
                  col.items.map((bk) => {
                    const st = getBookingStatusVisual(bk.status);
                    return (
                      <div
                        key={bk.id}
                        onClick={() => setSelectedBooking(bk)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            setSelectedBooking(bk);
                          }
                        }}
                        className={cn(
                          'group cursor-pointer rounded-xl border border-atelier-border border-l-4 bg-atelier-surface p-3.5 shadow-2xs transition hover:-translate-y-0.5 hover:border-atelier-border-strong hover:shadow-sm',
                          st.cardBorderClass,
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="tabular-nums text-xs font-extrabold text-atelier-text">
                            {new Date(bk.startAt).toLocaleTimeString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}{' '}
                            <span className="font-medium text-atelier-muted">
                              • {new Date(bk.startAt).toLocaleDateString('vi-VN')}
                            </span>
                          </span>
                          <Badge variant={st.variant}>{st.label}</Badge>
                        </div>

                        <div className="mt-2 font-bold text-atelier-text">
                          {bk.customer?.fullName ?? 'Khách hàng'}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-atelier-muted">
                          {bk.items.map((i) => i.serviceName).join(', ')}
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-atelier-border/70 pt-2.5">
                          <span className="tabular-nums text-xs font-extrabold text-atelier-brand">
                            {formatVnd(bk.totalPriceAmount)}
                          </span>
                          <span className="tabular-nums text-[11px] font-semibold text-atelier-muted">
                            {bk.bookingCode}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        /* High-Density Table View */
        <Card className="overflow-hidden">
          {bookings.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-atelier-muted">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-atelier-brand-soft text-atelier-brand">
                <CalendarBlank size={24} weight="duotone" />
              </div>
              <strong className="text-atelier-text">Không có lịch hẹn phù hợp</strong>
              <span className="text-xs">Thử đổi trạng thái hoặc từ khóa tìm kiếm.</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-atelier-border bg-atelier-bg/70 text-[11px] font-bold tracking-wider text-atelier-muted uppercase">
                  <tr>
                    <th className="px-5 py-3">Mã lịch</th>
                    <th className="px-4 py-3">Thời gian</th>
                    <th className="px-4 py-3">Chi nhánh / Thợ</th>
                    <th className="px-4 py-3">Khách hàng</th>
                    <th className="px-4 py-3">Dịch vụ &amp; Tổng tiền</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-5 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-atelier-border">
                  {bookings.map((bk) => {
                    const st = getBookingStatusVisual(bk.status);
                    return (
                      <tr
                        key={bk.id}
                        onClick={() => setSelectedBooking(bk)}
                        className="cursor-pointer transition-colors hover:bg-atelier-bg/50"
                      >
                        <td className="tabular-nums px-5 py-3.5 font-bold">
                          {bk.bookingCode}
                        </td>
                        <td className="tabular-nums px-4 py-3.5">
                          <div className="font-semibold">
                            {new Date(bk.startAt).toLocaleTimeString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                          <div className="text-xs text-atelier-muted">
                            {new Date(bk.startAt).toLocaleDateString('vi-VN')}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold">{bk.branch.name}</div>
                          <div className="text-xs text-atelier-muted">
                            {bk.staff.displayName}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold">
                            {bk.customer?.fullName ?? 'Khách'}
                          </div>
                          <div className="text-xs text-atelier-muted">
                            {bk.customer?.phone ?? bk.customer?.email ?? ''}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="max-w-[220px] truncate text-xs font-medium">
                            {bk.items.map((i) => i.serviceName).join(', ')}
                          </div>
                          <div className="tabular-nums mt-0.5 text-xs font-bold text-atelier-brand">
                            {formatVnd(bk.totalPriceAmount)} • {bk.paymentStatus}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={st.variant}>
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dotClass}`} />
                            {st.label}
                          </Badge>
                        </td>
                        <td
                          className="px-5 py-3.5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            {bk.status === BookingStatus.PENDING ? (
                              <>
                                <Button
                                  size="sm"
                                  disabled={actionMutation.isPending}
                                  onClick={() =>
                                    actionMutation.mutate({
                                      type: 'confirm',
                                      booking: bk,
                                    })
                                  }
                                >
                                  <Check size={14} weight="bold" />
                                  Duyệt
                                </Button>
                                <Button
                                  variant="dangerSoft"
                                  size="sm"
                                  disabled={actionMutation.isPending}
                                  onClick={() => openReasonModal('reject', bk)}
                                >
                                  Từ chối
                                </Button>
                              </>
                            ) : null}

                            {bk.status === BookingStatus.CONFIRMED ? (
                              <Button
                                variant="brand"
                                size="sm"
                                disabled={actionMutation.isPending}
                                onClick={() =>
                                  actionMutation.mutate({
                                    type: 'complete',
                                    booking: bk,
                                  })
                                }
                              >
                                <CheckCircle size={14} weight="bold" />
                                Hoàn tất
                              </Button>
                            ) : null}

                            {bk.status === BookingStatus.IN_PROGRESS ? (
                              <Button
                                variant="brand"
                                size="sm"
                                disabled={actionMutation.isPending}
                                onClick={() =>
                                  actionMutation.mutate({
                                    type: 'complete',
                                    booking: bk,
                                  })
                                }
                              >
                                Hoàn tất &amp; PAID
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Radix Sheet Inspector Drawer */}
      <SheetDrawer
        open={Boolean(selectedBooking)}
        onOpenChange={(open) => {
          if (!open) setSelectedBooking(null);
        }}
        title={selectedBooking ? `Lịch hẹn ${selectedBooking.bookingCode}` : ''}
        description={
          selectedBooking
            ? `${selectedBooking.branch.name} • Chuyên viên ${selectedBooking.staff.displayName}`
            : undefined
        }
      >
        {selectedBooking ? (
          <>
            <div className="flex items-center justify-between">
              <Badge variant={getBookingStatusVisual(selectedBooking.status).variant}>
                {getBookingStatusVisual(selectedBooking.status).label}
              </Badge>
              <Badge
                variant={
                  selectedBooking.paymentStatus === PaymentStatus.PAID
                    ? 'success'
                    : 'warn'
                }
              >
                <CreditCard size={13} />
                {selectedBooking.paymentStatus}
              </Badge>
            </div>

            <div className="space-y-2.5 rounded-2xl border border-atelier-border bg-atelier-bg/70 p-4 text-xs">
              <div className="flex items-center gap-2.5 font-semibold text-atelier-text">
                <Clock size={16} weight="duotone" className="text-atelier-brand" />
                <span className="tabular-nums">
                  {new Date(selectedBooking.startAt).toLocaleString('vi-VN')} (
                  {selectedBooking.totalDurationMinutes} phút)
                </span>
              </div>
              <div className="flex items-center gap-2.5 text-atelier-muted">
                <User size={16} weight="duotone" className="text-atelier-brand" />
                <span>
                  <strong className="text-atelier-text">
                    {selectedBooking.customer?.fullName ?? 'Khách hàng'}
                  </strong>
                  {selectedBooking.customer?.phone
                    ? ` • ${selectedBooking.customer.phone}`
                    : ''}
                </span>
              </div>
            </div>

            <div>
              <div className="mb-2 text-[11px] font-bold tracking-wider text-atelier-muted uppercase">
                Chi tiết dịch vụ (Snapshot)
              </div>
              <div className="space-y-2">
                {selectedBooking.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl border border-atelier-border px-3.5 py-2.5"
                  >
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-semibold">
                        <Scissors size={14} className="text-atelier-brand" />
                        {item.serviceName}
                      </div>
                      <div className="text-xs text-atelier-muted">
                        {item.durationMinutes} phút
                      </div>
                    </div>
                    <strong className="tabular-nums text-sm">
                      {formatVnd(item.unitPrice)}
                    </strong>
                  </div>
                ))}
                <div className="flex items-center justify-between border-t border-atelier-border pt-3 text-base font-extrabold">
                  <span>Tổng cộng</span>
                  <span className="tabular-nums text-atelier-brand">
                    {formatVnd(selectedBooking.totalPriceAmount)}
                  </span>
                </div>
              </div>
            </div>

            {selectedBooking.customerNote ? (
              <div className="rounded-xl border border-atelier-brand/25 bg-atelier-brand-soft p-3.5 text-xs">
                <div className="mb-1 font-bold text-atelier-brand uppercase">
                  Ghi chú từ khách hàng
                </div>
                <div className="text-atelier-text">{selectedBooking.customerNote}</div>
              </div>
            ) : null}

            {/* State Machine Action Bar */}
            <div className="mt-auto space-y-2 border-t border-atelier-border pt-4">
              {selectedBooking.status === BookingStatus.PENDING ? (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    onClick={() =>
                      actionMutation.mutate({
                        type: 'confirm',
                        booking: selectedBooking,
                      })
                    }
                  >
                    <Check size={16} weight="bold" />
                    Xác nhận
                  </Button>
                  <Button
                    variant="dangerSoft"
                    onClick={() => openReasonModal('reject', selectedBooking)}
                  >
                    <XCircle size={16} weight="bold" />
                    Từ chối
                  </Button>
                </div>
              ) : null}

              {selectedBooking.status === BookingStatus.CONFIRMED ? (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="secondary"
                      onClick={() =>
                        actionMutation.mutate({
                          type: 'start',
                          booking: selectedBooking,
                        })
                      }
                    >
                      <Play size={15} weight="fill" />
                      Bắt đầu
                    </Button>
                    <Button
                      variant="brand"
                      onClick={() =>
                        actionMutation.mutate({
                          type: 'complete',
                          booking: selectedBooking,
                        })
                      }
                    >
                      <CheckCircle size={16} weight="bold" />
                      Hoàn tất &amp; PAID
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="secondary"
                      onClick={() =>
                        actionMutation.mutate({
                          type: 'noShow',
                          booking: selectedBooking,
                        })
                      }
                    >
                      <UserMinus size={15} />
                      No-show
                    </Button>
                    <Button
                      variant="dangerSoft"
                      onClick={() => openReasonModal('cancel', selectedBooking)}
                    >
                      <XCircle size={15} />
                      Hủy lịch
                    </Button>
                  </div>
                </>
              ) : null}

              {selectedBooking.status === BookingStatus.IN_PROGRESS ? (
                <Button
                  variant="brand"
                  className="w-full"
                  onClick={() =>
                    actionMutation.mutate({
                      type: 'complete',
                      booking: selectedBooking,
                    })
                  }
                >
                  <CheckCircle size={16} weight="bold" />
                  Hoàn tất &amp; Ghi nhận đã thu tiền
                </Button>
              ) : null}

              {selectedBooking.status === BookingStatus.COMPLETED &&
              selectedBooking.paymentStatus !== PaymentStatus.PAID ? (
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={() =>
                    actionMutation.mutate({
                      type: 'markPaid',
                      booking: selectedBooking,
                    })
                  }
                >
                  <CreditCard size={16} />
                  Đánh dấu đã thanh toán (PAID)
                </Button>
              ) : null}
            </div>
          </>
        ) : null}
      </SheetDrawer>

      {/* Reject / Cancel Reason Modal */}
      <DialogModal
        open={Boolean(reasonModal)}
        onOpenChange={(open) => {
          if (!open) setReasonModal(null);
        }}
        title={
          reasonModal?.mode === 'reject'
            ? `Từ chối lịch ${reasonModal.booking.bookingCode}`
            : `Hủy lịch ${reasonModal?.booking.bookingCode ?? ''}`
        }
        description="Lý do sẽ được ghi vào lịch sử trạng thái và gửi thông báo tới khách hàng."
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_REASONS.map((preset) => (
              <Button
                key={preset}
                variant="secondary"
                size="sm"
                onClick={() => setReasonText(preset)}
              >
                {preset}
              </Button>
            ))}
          </div>
          <div>
            <label
              htmlFor="reason-input"
              className="mb-1.5 block text-xs font-bold text-atelier-text"
            >
              Lý do chi tiết (tối thiểu 3 ký tự)
            </label>
            <textarea
              id="reason-input"
              rows={3}
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              placeholder="Nhập lý do rõ ràng cho khách hàng..."
              className="w-full rounded-xl border border-atelier-border-strong bg-atelier-surface p-3 text-sm text-atelier-text outline-none focus:border-atelier-brand focus:ring-2 focus:ring-atelier-brand/20"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setReasonModal(null)}>
              Đóng
            </Button>
            <Button
              variant="danger"
              disabled={
                reasonText.trim().length < 3 ||
                actionMutation.isPending ||
                !reasonModal
              }
              onClick={() => {
                if (!reasonModal) return;
                actionMutation.mutate({
                  type: reasonModal.mode,
                  booking: reasonModal.booking,
                  reason: reasonText.trim(),
                });
              }}
            >
              {actionMutation.isPending ? 'Đang xử lý...' : 'Xác nhận'}
            </Button>
          </div>
        </div>
      </DialogModal>

      <DialogModal
        open={checkInOpen}
        onOpenChange={setCheckInOpen}
        title="Check-in QR tại quầy lễ tân"
        description="Quét mã QR trên vé Bookly của khách hoặc nhập mã đặt lịch (VD: BK-261130-A1B2) để chuyển nhanh sang Đang phục vụ."
      >
        <div className="space-y-4">
          <div>
            <label
              htmlFor="checkin-code-input"
              className="mb-1.5 block text-xs font-bold text-atelier-text"
            >
              Mã đặt lịch (Booking Code)
            </label>
            <Input
              id="checkin-code-input"
              placeholder="BK-261130-XXXX"
              value={checkInCode}
              onChange={(e) => setCheckInCode(e.target.value.toUpperCase())}
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCheckInOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="brand"
              disabled={checkInCode.trim().length < 4 || checkInMutation.isPending}
              onClick={() => checkInMutation.mutate(checkInCode.trim())}
            >
              <QrCode size={16} weight="bold" />
              {checkInMutation.isPending ? 'Đang check-in...' : 'Xác nhận Check-in'}
            </Button>
          </div>
        </div>
      </DialogModal>
    </div>
  );
}
