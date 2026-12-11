import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Add,
  ArrowLeft2,
  ArrowRight2,
  Calendar,
  CalendarTick,
  Card as CardIcon,
  Clock,
  CloseCircle,
  Edit2,
  Element3,
  Gift,
  MoneyRecive,
  People,
  Play,
  Refresh2,
  RowVertical,
  ScanBarcode,
  Scissor,
  Shop,
  TickCircle,
  TicketDiscount,
  User,
  UserRemove,
} from '../../components/ui/Icons';
import { BookingStatus, PaymentStatus } from '@bookly/shared-types';
import { toast } from 'sonner';
import { PaginationBar } from '../../components/ui/PaginationBar';
import {
  Badge,
  BookingStatusBadge,
  Button,
  Card,
  ConfirmDialog,
  DatePickerField,
  DialogModal,
  Input,
  SearchInput,
  SegmentedTabs,
  SelectField,
  SheetDrawer,
  Skeleton,
} from '../../components/ui/primitives';
import { exportStyledExcel } from '../../lib/exportExcel';
import {
  cn,
  formatVnd,
  getBookingStatusVisual,
  getInitials,
} from '../../lib/utils';
import { adminApi, type AdminBookingItem } from '../../shared/api/adminApi';
import {
  BookingReceiptModal,
  PosCheckoutModal,
  QrCameraScanner,
  RescheduleBookingModal,
  WalkInBookingModal,
} from './BookingModals';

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

const START_HOUR = 8;
const END_HOUR = 21;
const HOUR_HEIGHT = 96;
const HOURS = Array.from(
  { length: END_HOUR - START_HOUR + 1 },
  (_, i) => START_HOUR + i,
);

function getLocalDateStr(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftDateStr(dateStr: string, deltaDays: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return getLocalDateStr(d);
}

function formatTimeHHMM(iso: string): string {
  return new Date(iso).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateTimeVi(iso: string): string {
  return new Date(iso).toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function getTimelineCardColors(status: BookingStatus): string {
  switch (status) {
    case BookingStatus.CONFIRMED:
      return 'border-blue-500/40 bg-blue-500/12 hover:border-blue-400/65 hover:bg-blue-500/18 text-blue-950 dark:text-blue-100';
    case BookingStatus.IN_PROGRESS:
      return 'border-[#D96838]/50 bg-[#D96838]/14 hover:border-[#F08A5D]/75 hover:bg-[#D96838]/20 text-atelier-text';
    case BookingStatus.COMPLETED:
      return 'border-emerald-500/40 bg-emerald-500/12 hover:border-emerald-400/65 hover:bg-emerald-500/18 text-emerald-950 dark:text-emerald-100';
    case BookingStatus.PENDING:
      return 'border-amber-500/45 bg-amber-500/12 hover:border-amber-400/70 hover:bg-amber-500/18 text-amber-950 dark:text-amber-100';
    default:
      return 'border-stone-500/35 bg-stone-500/10 text-atelier-muted opacity-75';
  }
}

function getTimelineStatusDot(status: BookingStatus): string {
  switch (status) {
    case BookingStatus.CONFIRMED:
      return 'bg-blue-400';
    case BookingStatus.IN_PROGRESS:
      return 'bg-[#F08A5D]';
    case BookingStatus.COMPLETED:
      return 'bg-emerald-400';
    case BookingStatus.PENDING:
      return 'bg-amber-400';
    default:
      return 'bg-stone-400';
  }
}

export function BookingsPage({ businessId }: { businessId: string }) {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<'timeline' | 'board' | 'table'>(
    'timeline',
  );
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getLocalDateStr(),
  );
  const [branchId, setBranchId] = useState<string>('');
  const [staffFilter, setStaffFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedBooking, setSelectedBooking] =
    useState<AdminBookingItem | null>(null);
  const [reasonModal, setReasonModal] = useState<{
    mode: 'reject' | 'cancel';
    booking: AdminBookingItem;
  } | null>(null);
  const [reasonText, setReasonText] = useState('');
  const [confirmBookingAction, setConfirmBookingAction] = useState<{
    type: 'noShow' | 'complete' | 'markPaid';
    booking: AdminBookingItem;
  } | null>(null);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkInCode, setCheckInCode] = useState('');
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] =
    useState<AdminBookingItem | null>(null);
  const [posTarget, setPosTarget] = useState<{
    booking: AdminBookingItem;
    mode: 'complete' | 'markPaid';
  } | null>(null);
  const [receiptBooking, setReceiptBooking] =
    useState<AdminBookingItem | null>(null);
  const [editingNote, setEditingNote] = useState('');
  const [noteDirty, setNoteDirty] = useState(false);

  const businessQuery = useQuery({
    queryKey: ['admin-business', businessId],
    queryFn: () => adminApi.getBusinessWithBranches(businessId),
  });

  const pageSize = viewMode === 'table' ? 20 : 50;
  const timelineDateRange = useMemo(() => {
    if (viewMode !== 'timeline' || !selectedDate) return null;
    const fromDate = new Date(`${selectedDate}T00:00:00`);
    const toDate = new Date(`${selectedDate}T23:59:59.999`);
    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
      return null;
    }
    return {
      dateFrom: fromDate.toISOString(),
      dateTo: toDate.toISOString(),
    };
  }, [viewMode, selectedDate]);

  const bookingsQuery = useQuery({
    queryKey: [
      'admin-bookings',
      businessId,
      branchId,
      staffFilter,
      statusFilter,
      search,
      viewMode === 'table' ? page : 1,
      pageSize,
      timelineDateRange?.dateFrom ?? '',
      timelineDateRange?.dateTo ?? '',
    ],
    queryFn: () =>
      adminApi.listBusinessBookings(businessId, {
        branchId: branchId || undefined,
        staffId: viewMode !== 'timeline' && staffFilter ? staffFilter : undefined,
        status: viewMode !== 'timeline' && statusFilter ? statusFilter : undefined,
        search: viewMode !== 'timeline' && search ? search : undefined,
        dateFrom: timelineDateRange?.dateFrom,
        dateTo: timelineDateRange?.dateTo,
        page: viewMode === 'table' ? page : 1,
        limit: pageSize,
      }),
  });

  const internalNoteMutation = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) =>
      adminApi.updateInternalNote(id, note || null),
    onSuccess: (updated) => {
      toast.success('Đã lưu ghi chú nội bộ');
      setSelectedBooking(updated);
      setNoteDirty(false);
      void queryClient.invalidateQueries({ queryKey: ['admin-bookings'] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Không thể lưu ghi chú');
    },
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
      const msgMap: Record<typeof vars.type, string> = {
        confirm: 'Đã xác nhận lịch hẹn',
        reject: 'Đã từ chối lịch hẹn',
        start: 'Đã bắt đầu phục vụ khách',
        complete: 'Đã hoàn tất lịch & ghi nhận thanh toán',
        noShow: 'Đã đánh dấu khách không đến',
        cancel: 'Đã hủy lịch hẹn',
        markPaid: 'Đã cập nhật đã thanh toán',
      };
      toast.success(msgMap[vars.type]);
    },
    onError: (err) => toast.error(err.message),
  });

  const bookings = useMemo(
    () => bookingsQuery.data?.data ?? [],
    [bookingsQuery.data?.data],
  );

  const visibleStaff = useMemo(() => {
    const all = (staffQuery.data ?? []).filter((s) => s.isActive);
    return branchId ? all.filter((s) => s.branch.id === branchId) : all;
  }, [branchId, staffQuery.data]);

  const timelineBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (
        b.status === BookingStatus.CANCELLED ||
        b.status === BookingStatus.REJECTED
      ) {
        return false;
      }
      return getLocalDateStr(new Date(b.startAt)) === selectedDate;
    });
  }, [bookings, selectedDate]);

  const boardColumns = useMemo(() => {
    const cols: Array<{
      key: BookingStatus;
      title: string;
      dot: string;
      items: AdminBookingItem[];
    }> = [
      {
        key: BookingStatus.PENDING,
        title: 'Chờ duyệt',
        dot: 'bg-amber-500',
        items: [],
      },
      {
        key: BookingStatus.CONFIRMED,
        title: 'Đã xác nhận',
        dot: 'bg-blue-500',
        items: [],
      },
      {
        key: BookingStatus.IN_PROGRESS,
        title: 'Đang phục vụ',
        dot: 'bg-[#D96838]',
        items: [],
      },
      {
        key: BookingStatus.COMPLETED,
        title: 'Hoàn thành',
        dot: 'bg-emerald-500',
        items: [],
      },
    ];
    for (const bk of bookings) {
      const col = cols.find((c) => c.key === bk.status);
      if (col) col.items.push(bk);
    }
    return cols;
  }, [bookings]);

  const isToday = selectedDate === getLocalDateStr();
  const now = new Date();
  const nowMinutesFromStart =
    (now.getHours() - START_HOUR) * 60 + now.getMinutes();
  const nowTopPx =
    isToday &&
    nowMinutesFromStart >= 0 &&
    nowMinutesFromStart <= (END_HOUR - START_HOUR) * 60
      ? (nowMinutesFromStart / 60) * HOUR_HEIGHT
      : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
            APPOINTMENTS &amp; RESOURCE CALENDAR
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-atelier-text sm:text-3xl">
            Lịch hẹn &amp; Điều phối thợ
          </h1>
          <p className="mt-1 text-sm text-atelier-muted">
            Xem lịch trực quan theo cột chuyên viên, duyệt đơn, check-in QR và
            cập nhật trạng thái phục vụ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="brand"
            size="sm"
            onClick={() => setWalkInOpen(true)}
          >
            <Add size={16} color="currentColor" variant="Bold" />
            <span>Tạo lịch Walk-in</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setCheckInOpen(true)}
          >
            <ScanBarcode size={16} color="currentColor" variant="Bold" />
            <span>Check-in QR</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={bookings.length === 0}
            onClick={() => {
              const totalMoney = bookings.reduce(
                (s, b) => s + b.totalPriceAmount,
                0,
              );
              const bizName =
                businessQuery.data?.name ?? 'Bookly Salon & Barber';
              exportStyledExcel({
                filename: `bookly-lich-hen-${selectedDate}.xlsx`,
                sheetName: 'Danh sach lich hen',
                title: `BÁO CÁO LỊCH HẸN — ${bizName.toUpperCase()}`,
                subtitle: `Ngày xem: ${selectedDate} · Tổng ${bookings.length} lịch hẹn · Xuất lúc ${new Date().toLocaleString('vi-VN')}`,
                columns: [
                  { header: 'STT', type: 'center', minWidth: 7 },
                  { header: 'Mã lịch', type: 'center', minWidth: 18 },
                  { header: 'Thời gian', type: 'center', minWidth: 20 },
                  { header: 'Khách hàng', type: 'text', minWidth: 22 },
                  { header: 'Số điện thoại', type: 'center', minWidth: 16 },
                  { header: 'Chi nhánh', type: 'text', minWidth: 22 },
                  { header: 'Chuyên viên', type: 'text', minWidth: 20 },
                  { header: 'Dịch vụ', type: 'text', minWidth: 28 },
                  { header: 'Tổng tiền', type: 'currency', minWidth: 18 },
                  { header: 'Trạng thái', type: 'center', minWidth: 16 },
                  { header: 'Thanh toán', type: 'center', minWidth: 16 },
                  { header: 'Ghi chú nội bộ', type: 'text', minWidth: 24 },
                ],
                rows: bookings.map((bk, idx) => [
                  idx + 1,
                  bk.bookingCode,
                  formatDateTimeVi(bk.startAt),
                  bk.bookedForName ?? bk.customer?.fullName ?? '',
                  bk.bookedForPhone ?? bk.customer?.phone ?? '',
                  bk.branch.name,
                  bk.staff.displayName,
                  bk.items.map((i) => i.serviceName).join(' + '),
                  bk.totalPriceAmount,
                  getBookingStatusVisual(bk.status).label,
                  bk.paymentStatus === PaymentStatus.PAID
                    ? 'Đã thanh toán'
                    : 'Chưa thanh toán',
                  bk.internalNote ?? '',
                ]),
                summaryRow: [
                  '',
                  'TỔNG CỘNG',
                  `${bookings.length} lịch hẹn`,
                  '',
                  '',
                  '',
                  '',
                  '',
                  totalMoney,
                  '',
                  '',
                  '',
                ],
              });
              toast.success(`Đã xuất ${bookings.length} lịch hẹn ra file Excel (.xlsx)`);
            }}
          >
            <span>Xuất Excel</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void bookingsQuery.refetch();
            }}
          >
            <Refresh2 size={15} color="currentColor" variant="Linear" />
            <span>Làm mới</span>
          </Button>
        </div>
      </div>

      {/* Unified Toolbar */}
      <Card className="flex-row flex-wrap items-center justify-between gap-3 p-3.5">
        {/* View Mode Switch */}
        <SegmentedTabs
          value={viewMode}
          onChange={setViewMode}
          ariaLabel="Chế độ xem lịch hẹn"
          items={[
            {
              key: 'timeline',
              label: 'Lịch thợ',
              icon: (
                <Calendar
                  size={15}
                  color="currentColor"
                  variant={viewMode === 'timeline' ? 'Bold' : 'Linear'}
                />
              ),
            },
            {
              key: 'board',
              label: 'Bảng Kanban',
              icon: (
                <Element3
                  size={15}
                  color="currentColor"
                  variant={viewMode === 'board' ? 'Bold' : 'Linear'}
                />
              ),
            },
            {
              key: 'table',
              label: 'Danh sách',
              icon: (
                <RowVertical
                  size={15}
                  color="currentColor"
                  variant={viewMode === 'table' ? 'Bold' : 'Linear'}
                />
              ),
            },
          ]}
        />

        {/* Contextual Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <SelectField
            value={branchId}
            onChange={(val) => {
              setBranchId(val);
              setStaffFilter('');
              setPage(1);
            }}
            ariaLabel="Chọn chi nhánh"
            icon={<Shop size={14} color="currentColor" variant="Bulk" />}
            options={[
              { value: '', label: 'Tất cả chi nhánh' },
              ...(businessQuery.data?.branches ?? []).map((b) => ({
                value: b.id,
                label: b.name,
              })),
            ]}
            className="w-[205px]"
          />

          {viewMode === 'timeline' ? (
            <div className="inline-flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="icon"
                onPress={() => setSelectedDate((d) => shiftDateStr(d, -1))}
                aria-label="Ngày trước"
              >
                <ArrowLeft2 size={15} color="currentColor" variant="Linear" />
              </Button>
              <DatePickerField
                value={selectedDate}
                onChange={(val) => {
                  if (val) setSelectedDate(val);
                }}
                ariaLabel="Chọn ngày xem lịch"
                className="w-[156px]"
              />
              <Button
                variant="secondary"
                size="icon"
                onPress={() => setSelectedDate((d) => shiftDateStr(d, 1))}
                aria-label="Ngày sau"
              >
                <ArrowRight2 size={15} color="currentColor" variant="Linear" />
              </Button>
              {!isToday ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onPress={() => setSelectedDate(getLocalDateStr())}
                >
                  Hôm nay
                </Button>
              ) : null}
            </div>
          ) : (
            <>
              <SelectField
                value={staffFilter}
                onChange={(val) => {
                  setStaffFilter(val);
                  setPage(1);
                }}
                ariaLabel="Lọc theo chuyên viên"
                icon={<People size={14} color="currentColor" variant="Bulk" />}
                options={[
                  { value: '', label: 'Tất cả chuyên viên' },
                  ...visibleStaff.map((s) => ({
                    value: s.id,
                    label: s.displayName,
                  })),
                ]}
                className="w-[190px]"
              />
              <SearchInput
                value={search}
                onChange={(val) => {
                  setSearch(val);
                  setPage(1);
                }}
                placeholder="Tìm mã BK-, tên khách, SĐT..."
                className="w-60"
              />
            </>
          )}
        </div>
      </Card>

      {/* Status Filter Pills (for Table / Board) */}
      {viewMode !== 'timeline' ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                  active
                    ? 'bg-atelier-brand text-white'
                    : 'border border-atelier-border bg-atelier-surface text-atelier-muted hover:text-atelier-text',
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Content */}
      {bookingsQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-64 p-5">
              <Skeleton className="h-full w-full" />
            </Card>
          ))}
        </div>
      ) : viewMode === 'timeline' ? (
        /* ================= STAFF RESOURCE TIMELINE CALENDAR ================= */
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-atelier-border px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-atelier-text">
              <Calendar
                size={15}
                color="currentColor"
                variant="Bulk"
                className="text-atelier-brand"
              />
              <span>
                Lịch ngày{' '}
                {new Date(`${selectedDate}T00:00:00`).toLocaleDateString(
                  'vi-VN',
                  {
                    weekday: 'long',
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                  },
                )}
              </span>
              <Badge variant="brand">{timelineBookings.length} lịch hẹn</Badge>
            </div>
            <div className="hidden items-center gap-3 text-[11px] text-atelier-muted sm:flex">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-500" /> Chờ duyệt
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-blue-500" /> Xác nhận
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#D96838]" /> Đang làm
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Xong
              </span>
            </div>
          </div>

          {visibleStaff.length === 0 ? (
            <div className="p-12 text-center text-sm text-atelier-muted">
              Chưa có chuyên viên hoạt động ở chi nhánh này.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="w-max min-w-full">
                {/* Staff Column Headers */}
                <div
                  className="grid border-b border-atelier-border bg-atelier-subtle/40"
                  style={{
                    gridTemplateColumns: `72px repeat(${visibleStaff.length}, minmax(195px, 1fr))`,
                  }}
                >
                  <div className="sticky left-0 z-30 flex items-center justify-center border-r border-atelier-border bg-surface py-3 text-[11px] font-semibold text-atelier-muted uppercase">
                    Giờ
                  </div>
                  {visibleStaff.map((stf) => {
                    const count = timelineBookings.filter(
                      (b) => b.staff.id === stf.id,
                    ).length;
                    return (
                      <div
                        key={stf.id}
                        className="flex items-center justify-between gap-2 border-r border-atelier-border px-3.5 py-2.5 last:border-r-0"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-atelier-brand-soft text-xs font-bold text-atelier-brand">
                            {getInitials(stf.displayName)}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-atelier-text">
                              {stf.displayName}
                            </div>
                            <div className="truncate text-[11px] text-atelier-muted">
                              {stf.branch.name}
                            </div>
                          </div>
                        </div>
                        <Badge variant={count > 0 ? 'brand' : 'muted'}>
                          {count}
                        </Badge>
                      </div>
                    );
                  })}
                </div>

                {/* Time Grid Body */}
                <div
                  className="relative grid"
                  style={{
                    gridTemplateColumns: `72px repeat(${visibleStaff.length}, minmax(195px, 1fr))`,
                    height: `${HOURS.length * HOUR_HEIGHT}px`,
                  }}
                >
                  {/* Time Axis */}
                  <div className="sticky left-0 z-30 border-r border-atelier-border bg-surface">
                    {HOURS.map((h) => (
                      <div
                        key={h}
                        style={{ height: `${HOUR_HEIGHT}px` }}
                        className="border-b border-atelier-border/60 pr-2.5 pt-1.5 text-right font-mono text-[11px] font-medium text-atelier-muted"
                      >
                        {String(h).padStart(2, '0')}:00
                      </div>
                    ))}
                  </div>

                  {/* Staff Swimlanes */}
                  {visibleStaff.map((stf) => {
                    const stfBookings = timelineBookings.filter(
                      (b) => b.staff.id === stf.id,
                    );
                    return (
                      <div
                        key={stf.id}
                        className="relative border-r border-atelier-border last:border-r-0"
                      >
                        {HOURS.map((h) => (
                          <div
                            key={h}
                            style={{ height: `${HOUR_HEIGHT}px` }}
                            className="border-b border-atelier-border/50"
                          />
                        ))}

                        {/* Live Now Line */}
                        {nowTopPx !== null ? (
                          <div
                            style={{ top: `${nowTopPx}px` }}
                            className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
                          >
                            <span className="h-2 w-2 -translate-x-1 rounded-full bg-atelier-brand" />
                            <div className="h-[1.5px] flex-1 bg-atelier-brand/70" />
                          </div>
                        ) : null}

                        {/* Positioned Booking Cards */}
                        {stfBookings.map((bk) => {
                          const start = new Date(bk.startAt);
                          const minsFromStart =
                            (start.getHours() - START_HOUR) * 60 +
                            start.getMinutes();
                          const topPx = Math.max(
                            1,
                            (minsFromStart / 60) * HOUR_HEIGHT + 1,
                          );
                          const heightPx = Math.max(
                            26,
                            (bk.totalDurationMinutes / 60) * HOUR_HEIGHT - 3,
                          );
                          return (
                            <motion.button
                              key={bk.id}
                              type="button"
                              initial={{ opacity: 0, scale: 0.97 }}
                              animate={{ opacity: 1, scale: 1 }}
                              onClick={() => setSelectedBooking(bk)}
                              style={{
                                top: `${topPx}px`,
                                height: `${heightPx}px`,
                              }}
                              className={cn(
                                'absolute inset-x-1.5 z-20 flex flex-col justify-start gap-0.5 overflow-hidden rounded-[10px] border px-2.5 py-1.5 text-left transition-all',
                                getTimelineCardColors(bk.status),
                              )}
                            >
                              <div className="flex items-center justify-between gap-1 leading-tight">
                                <span className="tabular-nums flex items-center gap-1.5 text-[11px] font-bold">
                                  <span
                                    className={cn(
                                      'h-1.5 w-1.5 shrink-0 rounded-full',
                                      getTimelineStatusDot(bk.status),
                                    )}
                                  />
                                  {formatTimeHHMM(bk.startAt)} –{' '}
                                  {formatTimeHHMM(bk.endAt)}
                                </span>
                                {bk.packageNameSnapshot ? (
                                  <Gift
                                    size={12}
                                    color="currentColor"
                                    variant="Bold"
                                  />
                                ) : null}
                              </div>
                              {heightPx >= 36 ? (
                                <div className="truncate text-xs font-bold leading-snug">
                                  {bk.bookedForName
                                    ? `${bk.bookedForName} (Đặt hộ)`
                                    : (bk.customer?.fullName ?? bk.bookingCode)}
                                </div>
                              ) : null}
                              {heightPx >= 64 ? (
                                <div className="truncate text-[11px] leading-snug opacity-80">
                                  {bk.items.map((i) => i.serviceName).join(', ')}
                                </div>
                              ) : null}
                            </motion.button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </Card>
      ) : viewMode === 'board' ? (
        /* ================= KANBAN BOARD VIEW ================= */
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {boardColumns.map((col) => (
            <div
              key={col.key}
              className="flex flex-col rounded-2xl border border-atelier-border bg-atelier-subtle/40 p-3"
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className={cn('h-2.5 w-2.5 rounded-full', col.dot)} />
                  <span className="text-xs font-bold text-atelier-text">
                    {col.title}
                  </span>
                </div>
                <Badge variant="muted">{col.items.length}</Badge>
              </div>
              <div className="space-y-2.5">
                {col.items.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-atelier-border py-8 text-center text-xs text-atelier-muted">
                    Trống
                  </div>
                ) : (
                  col.items.map((bk) => (
                    <button
                      key={bk.id}
                      type="button"
                      onClick={() => setSelectedBooking(bk)}
                      className="w-full rounded-xl border border-atelier-border bg-atelier-surface p-3.5 text-left transition-all hover:border-atelier-brand/50 hover:shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-atelier-brand">
                          {bk.bookingCode}
                        </span>
                        <span className="tabular-nums text-[11px] font-semibold text-atelier-muted">
                          {formatTimeHHMM(bk.startAt)}
                        </span>
                      </div>
                      <div className="mt-1.5 text-sm font-bold text-atelier-text">
                        {bk.bookedForName
                          ? `${bk.bookedForName}`
                          : (bk.customer?.fullName ?? 'Khách hàng')}
                      </div>
                      {bk.bookedForName ? (
                        <div className="mt-0.5 text-[11px] font-medium text-atelier-brand">
                          Đặt hộ bởi {bk.customer?.fullName}
                        </div>
                      ) : null}
                      <div className="mt-1 truncate text-xs text-atelier-muted">
                        {bk.staff.displayName} ·{' '}
                        {bk.items.map((i) => i.serviceName).join(', ')}
                      </div>
                      <div className="mt-2.5 flex items-center justify-between border-t border-atelier-border pt-2">
                        <span className="tabular-nums text-xs font-bold text-atelier-text">
                          {formatVnd(bk.totalPriceAmount)}
                        </span>
                        {bk.packageNameSnapshot ? (
                          <Badge variant="brand">Trừ gói buổi</Badge>
                        ) : (
                          <span className="text-[11px] text-atelier-muted">
                            {bk.totalDurationMinutes} phút
                          </span>
                        )}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* ================= DENSE TABLE VIEW ================= */
        <Card className="overflow-hidden">
          {bookings.length === 0 ? (
            <div className="p-12 text-center text-sm text-atelier-muted">
              Không tìm thấy lịch hẹn nào khớp bộ lọc.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-atelier-border bg-atelier-subtle/50 text-[11.5px] font-semibold text-atelier-muted uppercase">
                    <th className="px-4 py-3">Mã / Thời gian</th>
                    <th className="px-4 py-3">Khách hàng</th>
                    <th className="px-4 py-3">Chi nhánh &amp; Thợ</th>
                    <th className="px-4 py-3">Dịch vụ</th>
                    <th className="px-4 py-3 text-right">Tổng tiền</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-atelier-border">
                  {bookings.map((bk) => (
                    <tr
                      key={bk.id}
                      onClick={() => setSelectedBooking(bk)}
                      className="cursor-pointer transition-colors hover:bg-atelier-subtle/40"
                    >
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-bold text-atelier-brand">
                          {bk.bookingCode}
                        </div>
                        <div className="tabular-nums text-xs text-atelier-muted">
                          {formatDateTimeVi(bk.startAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-atelier-text">
                          {bk.bookedForName ?? bk.customer?.fullName ?? '—'}
                        </div>
                        <div className="text-xs text-atelier-muted">
                          {bk.bookedForName
                            ? `Đặt hộ · ${bk.bookedForPhone ?? bk.customer?.phone ?? ''}`
                            : (bk.customer?.phone ?? bk.customer?.email ?? '')}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-semibold text-atelier-text">
                          {bk.staff.displayName}
                        </div>
                        <div className="text-xs text-atelier-muted">
                          {bk.branch.name}
                        </div>
                      </td>
                      <td className="max-w-[200px] px-4 py-3">
                        <div className="truncate text-xs text-atelier-text">
                          {bk.items.map((i) => i.serviceName).join(', ')}
                        </div>
                        {bk.packageNameSnapshot ? (
                          <div className="text-[11px] font-semibold text-atelier-brand">
                            Gói: {bk.packageNameSnapshot}
                          </div>
                        ) : null}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right font-bold text-atelier-text">
                        {formatVnd(bk.totalPriceAmount)}
                      </td>
                      <td className="px-4 py-3">
                        <BookingStatusBadge status={bk.status} />
                      </td>
                      <td
                        className="px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          variant="ghost"
                          size="sm"
                          onPress={() => setSelectedBooking(bk)}
                        >
                          Chi tiết
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PaginationBar
            page={bookingsQuery.data?.meta.page ?? page}
            totalPages={bookingsQuery.data?.meta.totalPages ?? 1}
            total={bookingsQuery.data?.meta.total ?? bookings.length}
            pageSize={pageSize}
            onPageChange={setPage}
            itemLabel="lịch hẹn"
          />
        </Card>
      )}

      {/* ================= BOOKING DETAIL & STATE MACHINE DRAWER ================= */}
      <SheetDrawer
        open={Boolean(selectedBooking)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedBooking(null);
            setNoteDirty(false);
          }
        }}
        title={selectedBooking?.bookingCode ?? 'Chi tiết lịch hẹn'}
        description={
          selectedBooking
            ? `${selectedBooking.branch.name} · ${formatDateTimeVi(selectedBooking.startAt)}`
            : undefined
        }
      >
        {selectedBooking ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between rounded-xl border border-atelier-border bg-atelier-subtle/50 px-4 py-3">
              <span className="text-xs font-semibold text-atelier-muted">
                Trạng thái hiện tại
              </span>
              <BookingStatusBadge status={selectedBooking.status} />
            </div>

            <div className="space-y-2.5 rounded-xl border border-atelier-border p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-atelier-muted">
                  <User size={15} color="currentColor" variant="Linear" /> Khách
                  đặt
                </span>
                <span className="font-semibold text-atelier-text">
                  {selectedBooking.customer?.fullName ?? '—'}
                </span>
              </div>
              {selectedBooking.bookedForName ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-atelier-brand">
                    <People size={15} color="currentColor" variant="Bold" /> Đặt
                    hộ cho
                  </span>
                  <span className="font-semibold text-atelier-text">
                    {selectedBooking.bookedForName}
                    {selectedBooking.bookedForPhone
                      ? ` · ${selectedBooking.bookedForPhone}`
                      : ''}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-atelier-muted">
                  <Scissor size={15} color="currentColor" variant="Linear" />{' '}
                  Chuyên viên
                </span>
                <span className="font-semibold text-atelier-text">
                  {selectedBooking.staff.displayName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-atelier-muted">
                  <Clock size={15} color="currentColor" variant="Linear" /> Thời
                  lượng
                </span>
                <span className="tabular-nums font-semibold text-atelier-text">
                  {selectedBooking.totalDurationMinutes} phút
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-atelier-muted">
                  <CardIcon size={15} color="currentColor" variant="Linear" />{' '}
                  Thanh toán
                </span>
                <Badge
                  variant={
                    selectedBooking.paymentStatus === PaymentStatus.PAID
                      ? 'success'
                      : 'warn'
                  }
                >
                  {selectedBooking.paymentStatus === PaymentStatus.PAID
                    ? 'Đã thanh toán'
                    : 'Chưa thanh toán'}
                </Badge>
              </div>
            </div>

            {/* Services */}
            <div className="space-y-2 rounded-xl border border-atelier-border p-4">
              <div className="text-xs font-bold text-atelier-muted uppercase">
                Dịch vụ đã chọn
              </div>
              {selectedBooking.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="text-atelier-text">
                    {item.serviceName}{' '}
                    <span className="text-xs text-atelier-muted">
                      ({item.durationMinutes}p)
                    </span>
                  </span>
                  <span className="tabular-nums font-semibold text-atelier-text">
                    {formatVnd(item.unitPrice)}
                  </span>
                </div>
              ))}
              {selectedBooking.packageNameSnapshot ? (
                <div className="flex items-center justify-between border-t border-atelier-border pt-2 text-xs font-semibold text-atelier-brand">
                  <span className="flex items-center gap-1.5">
                    <Gift size={14} color="currentColor" variant="Bold" />
                    Gói: {selectedBooking.packageNameSnapshot}
                  </span>
                  <span>Trừ 1 buổi</span>
                </div>
              ) : selectedBooking.voucherCodeSnapshot ? (
                <div className="flex items-center justify-between border-t border-atelier-border pt-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <span className="flex items-center gap-1.5">
                    <TicketDiscount
                      size={14}
                      color="currentColor"
                      variant="Bold"
                    />
                    Voucher {selectedBooking.voucherCodeSnapshot}
                  </span>
                  <span>-{formatVnd(selectedBooking.discountAmount ?? 0)}</span>
                </div>
              ) : null}
              <div className="flex items-center justify-between border-t border-atelier-border pt-2.5 text-base font-bold">
                <span className="text-atelier-text">Tổng thanh toán</span>
                <span className="tabular-nums text-atelier-brand">
                  {formatVnd(selectedBooking.totalPriceAmount)}
                </span>
              </div>
            </div>

            {selectedBooking.customerNote ? (
              <div className="rounded-xl border border-atelier-border bg-atelier-subtle/50 p-3.5 text-xs leading-relaxed text-atelier-text">
                <div className="mb-1 font-bold text-atelier-muted uppercase">
                  Ghi chú từ khách hàng
                </div>
                {selectedBooking.customerNote}
              </div>
            ) : null}

            {/* Internal POS / Reception Note */}
            <div className="space-y-2 rounded-xl border border-atelier-border bg-atelier-subtle/35 p-3.5">
              <div className="flex items-center justify-between text-xs font-bold text-atelier-muted uppercase">
                <span>Ghi chú nội bộ &amp; Thu ngân</span>
                {noteDirty ? (
                  <button
                    type="button"
                    disabled={internalNoteMutation.isPending}
                    onClick={() =>
                      internalNoteMutation.mutate({
                        id: selectedBooking.id,
                        note: editingNote,
                      })
                    }
                    className="text-atelier-brand hover:underline"
                  >
                    {internalNoteMutation.isPending ? 'Đang lưu...' : 'Lưu ghi chú'}
                  </button>
                ) : null}
              </div>
              <Input
                value={noteDirty ? editingNote : (selectedBooking.internalNote ?? '')}
                onChange={(e) => {
                  setEditingNote(e.target.value);
                  setNoteDirty(true);
                }}
                placeholder="Ghi chú kiểu tóc, dị ứng thuốc, phương thức thanh toán..."
              />
            </div>

            {/* Quick Utilities: Reschedule + Receipt */}
            <div className="grid grid-cols-2 gap-2">
              {selectedBooking.status === BookingStatus.PENDING ||
              selectedBooking.status === BookingStatus.CONFIRMED ? (
                <Button
                  size="sm"
                  variant="outline"
                  fullWidth
                  onClick={() => setRescheduleTarget(selectedBooking)}
                >
                  <CalendarTick size={15} color="currentColor" />
                  Đổi giờ / Đổi thợ
                </Button>
              ) : (
                <div />
              )}
              <Button
                size="sm"
                variant="outline"
                fullWidth
                onClick={() => setReceiptBooking(selectedBooking)}
              >
                <Edit2 size={14} color="currentColor" />
                Xem / In biên lai
              </Button>
            </div>

            {/* State Machine Actions */}
            <div className="space-y-2 border-t border-atelier-border pt-4">
              <div className="text-xs font-bold text-atelier-muted uppercase">
                Thao tác điều phối ({getBookingStatusVisual(selectedBooking.status).label})
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {selectedBooking.status === BookingStatus.PENDING ? (
                  <>
                    <Button
                      variant="brand"
                      fullWidth
                      disabled={actionMutation.isPending}
                      onClick={() =>
                        actionMutation.mutate({
                          type: 'confirm',
                          booking: selectedBooking,
                        })
                      }
                    >
                      <TickCircle
                        size={16}
                        color="currentColor"
                        variant="Bold"
                      />
                      Xác nhận
                    </Button>
                    <Button
                      variant="dangerSoft"
                      fullWidth
                      disabled={actionMutation.isPending}
                      onClick={() =>
                        setReasonModal({
                          mode: 'reject',
                          booking: selectedBooking,
                        })
                      }
                    >
                      <CloseCircle
                        size={16}
                        color="currentColor"
                        variant="Bold"
                      />
                      Từ chối
                    </Button>
                  </>
                ) : null}

                {selectedBooking.status === BookingStatus.CONFIRMED ? (
                  <>
                    <Button
                      variant="brand"
                      fullWidth
                      className="col-span-2"
                      disabled={actionMutation.isPending}
                      onClick={() =>
                        actionMutation.mutate({
                          type: 'start',
                          booking: selectedBooking,
                        })
                      }
                    >
                      <Play size={16} color="currentColor" variant="Bold" />
                      Bắt đầu phục vụ
                    </Button>
                    <Button
                      variant="secondary"
                      fullWidth
                      disabled={actionMutation.isPending}
                      onClick={() =>
                        setConfirmBookingAction({
                          type: 'noShow',
                          booking: selectedBooking,
                        })
                      }
                    >
                      <UserRemove
                        size={16}
                        color="currentColor"
                        variant="Linear"
                      />
                      Vắng mặt
                    </Button>
                    <Button
                      variant="dangerSoft"
                      fullWidth
                      disabled={actionMutation.isPending}
                      onClick={() =>
                        setReasonModal({
                          mode: 'cancel',
                          booking: selectedBooking,
                        })
                      }
                    >
                      <CloseCircle
                        size={16}
                        color="currentColor"
                        variant="Linear"
                      />
                      Hủy lịch hẹn
                    </Button>
                  </>
                ) : null}

                {selectedBooking.status === BookingStatus.IN_PROGRESS ? (
                  <Button
                    variant="brand"
                    fullWidth
                    className="col-span-2"
                    disabled={actionMutation.isPending}
                    onClick={() =>
                      setPosTarget({
                        booking: selectedBooking,
                        mode: 'complete',
                      })
                    }
                  >
                    <MoneyRecive size={16} color="currentColor" variant="Bold" />
                    Thu ngân POS &amp; Hoàn thành
                  </Button>
                ) : null}

                {selectedBooking.status === BookingStatus.COMPLETED &&
                selectedBooking.paymentStatus !== PaymentStatus.PAID ? (
                  <Button
                    variant="secondary"
                    fullWidth
                    className="col-span-2"
                    disabled={actionMutation.isPending}
                    onClick={() =>
                      setPosTarget({
                        booking: selectedBooking,
                        mode: 'markPaid',
                      })
                    }
                  >
                    <CardIcon size={16} color="currentColor" variant="Bold" />
                    Thu ngân POS &amp; Xuất biên lai
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
        </SheetDrawer>

      {/* Critical Booking State Confirm AlertDialog */}
      <ConfirmDialog
        open={Boolean(confirmBookingAction)}
        onOpenChange={(open) => {
          if (!open) setConfirmBookingAction(null);
        }}
        status={
          confirmBookingAction?.type === 'noShow'
            ? 'danger'
            : confirmBookingAction?.type === 'complete'
              ? 'success'
              : 'accent'
        }
        title={
          confirmBookingAction?.type === 'noShow'
            ? `Đánh dấu vắng mặt (${confirmBookingAction.booking.bookingCode})?`
            : confirmBookingAction?.type === 'complete'
              ? `Hoàn thành & thu tiền (${confirmBookingAction.booking.bookingCode})?`
              : `Xác nhận đã thu tiền (${confirmBookingAction?.booking.bookingCode ?? ''})?`
        }
        description={
          confirmBookingAction?.type === 'noShow' ? (
            <>
              Khách hàng{' '}
              <strong className="text-foreground">
                {confirmBookingAction.booking.bookedForName ||
                  confirmBookingAction.booking.customer?.fullName ||
                  'Khách hàng'}
              </strong>{' '}
              sẽ được ghi nhận vắng mặt (No-show) và không thể hoàn tác.
            </>
          ) : confirmBookingAction?.type === 'complete' ? (
            <>
              Xác nhận đã hoàn tất dịch vụ và ghi nhận doanh thu{' '}
              <strong className="text-foreground">
                {formatVnd(confirmBookingAction.booking.totalPriceAmount)}
              </strong>{' '}
              (tự động cộng điểm thành viên nếu đủ điều kiện).
            </>
          ) : (
            <>
              Xác nhận khách đã thanh toán đủ{' '}
              <strong className="text-foreground">
                {formatVnd(confirmBookingAction?.booking.totalPriceAmount ?? 0)}
              </strong>{' '}
              tại quầy cho lịch hẹn này.
            </>
          )
        }
        confirmLabel={
          confirmBookingAction?.type === 'noShow'
            ? 'Đánh dấu vắng mặt'
            : confirmBookingAction?.type === 'complete'
              ? 'Hoàn thành ngay'
              : 'Xác nhận đã thu'
        }
        isLoading={actionMutation.isPending}
        onConfirm={() => {
          if (!confirmBookingAction) return;
          actionMutation.mutate(confirmBookingAction, {
            onSettled: () => setConfirmBookingAction(null),
          });
        }}
      />

      {/* QR Check-in Modal (with Webcam Scanner) */}
      <DialogModal
        open={checkInOpen}
        onOpenChange={setCheckInOpen}
        title="Check-in khách bằng mã QR"
        description="Quét trực tiếp bằng camera hoặc nhập mã lịch hẹn (VD: BK-261205-AE19) từ điện thoại khách."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (checkInCode.trim()) {
              checkInMutation.mutate(checkInCode.trim().toUpperCase());
            }
          }}
          className="space-y-4"
        >
          <QrCameraScanner
            onDetected={(code) => {
              setCheckInCode(code);
              toast.success(`Đã quét được mã ${code}`);
              checkInMutation.mutate(code);
            }}
          />
          <Input
            value={checkInCode}
            onChange={(e) => setCheckInCode(e.target.value.toUpperCase())}
            placeholder="BK-261205-XXXX"
            autoFocus
            className="font-mono uppercase"
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setCheckInOpen(false)}
            >
              Đóng
            </Button>
            <Button
              type="submit"
              variant="brand"
              disabled={!checkInCode.trim() || checkInMutation.isPending}
            >
              {checkInMutation.isPending
                ? 'Đang check-in...'
                : 'Xác nhận Check-in'}
            </Button>
          </div>
        </form>
      </DialogModal>

      {/* Walk-in / Phone Booking Modal */}
      <WalkInBookingModal
        open={walkInOpen}
        onOpenChange={setWalkInOpen}
        businessId={businessId}
        branches={businessQuery.data?.branches ?? []}
        staffList={staffQuery.data ?? []}
        defaultBranchId={branchId || undefined}
        defaultDate={selectedDate}
      />

      {/* Reschedule Booking Modal */}
      <RescheduleBookingModal
        booking={rescheduleTarget}
        staffList={staffQuery.data ?? []}
        onClose={() => setRescheduleTarget(null)}
        onUpdated={(updated) => setSelectedBooking(updated)}
      />

      {/* POS Checkout Modal */}
      <PosCheckoutModal
        booking={posTarget?.booking ?? null}
        mode={posTarget?.mode ?? 'complete'}
        onClose={() => setPosTarget(null)}
        onCompleted={(updated) => {
          setSelectedBooking(updated);
          setReceiptBooking(updated);
        }}
      />

      {/* Printable Salon Receipt Modal */}
      <BookingReceiptModal
        booking={receiptBooking}
        businessName={businessQuery.data?.name ?? 'Bookly Salon'}
        onClose={() => setReceiptBooking(null)}
      />

      {/* Reject / Cancel Reason Modal */}
      <DialogModal
        open={Boolean(reasonModal)}
        onOpenChange={(open) => {
          if (!open) {
            setReasonModal(null);
            setReasonText('');
          }
        }}
        title={
          reasonModal?.mode === 'reject'
            ? 'Từ chối lịch hẹn'
            : 'Hủy lịch hẹn khách hàng'
        }
        description="Khách hàng sẽ nhận được thông báo ngay lập tức kèm lý do bên dưới."
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReasonText(r)}
                className="rounded-full border border-atelier-border bg-atelier-subtle px-3 py-1 text-xs font-medium text-atelier-secondary-text hover:border-atelier-brand hover:text-atelier-brand"
              >
                {r}
              </button>
            ))}
          </div>
          <Input
            value={reasonText}
            onChange={(e) => setReasonText(e.target.value)}
            placeholder="Nhập lý do chi tiết..."
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setReasonModal(null);
                setReasonText('');
              }}
            >
              Quay lại
            </Button>
            <Button
              variant="danger"
              disabled={actionMutation.isPending}
              onClick={() => {
                if (!reasonModal) return;
                actionMutation.mutate({
                  type: reasonModal.mode,
                  booking: reasonModal.booking,
                  reason: reasonText,
                });
              }}
            >
              Xác nhận
            </Button>
          </div>
        </div>
      </DialogModal>
    </div>
  );
}
