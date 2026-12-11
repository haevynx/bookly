import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type BusinessCustomerSegment,
  type BusinessWaitlistItem,
  WaitlistStatus,
} from '@bookly/shared-types';
import { toast } from 'sonner';
import {
  Add,
  Calendar,
  Call,
  Clock,
  Crown1,
  Danger,
  Gift,
  People,
  Refresh2,
  Shop,
  Sms,
  TickCircle,
} from '../../components/ui/Icons';
import { PaginationBar } from '../../components/ui/PaginationBar';
import {
  Avatar,
  Badge,
  BookingStatusBadge,
  Button,
  Card,
  Input,
  SearchInput,
  SegmentedTabs,
  SelectField,
  SheetDrawer,
  Skeleton,
} from '../../components/ui/primitives';
import { exportStyledExcel } from '../../lib/exportExcel';
import { cn, formatVnd } from '../../lib/utils';
import { adminApi } from '../../shared/api/adminApi';
import { WalkInBookingModal } from '../bookings/BookingModals';

const SEGMENT_META: Record<
  BusinessCustomerSegment,
  { label: string; variant: 'brand' | 'success' | 'info' | 'danger' }
> = {
  VIP: { label: 'Khách VIP', variant: 'brand' },
  RETURNING: { label: 'Khách quen', variant: 'success' },
  NEW: { label: 'Khách mới', variant: 'info' },
  AT_RISK: { label: 'Hay hủy / Vắng', variant: 'danger' },
};

const WAITLIST_META: Record<
  WaitlistStatus,
  { label: string; variant: 'warn' | 'info' | 'success' | 'muted' | 'danger' }
> = {
  [WaitlistStatus.ACTIVE]: { label: 'Đang chờ', variant: 'warn' },
  [WaitlistStatus.NOTIFIED]: { label: 'Đã báo slot', variant: 'info' },
  [WaitlistStatus.BOOKED]: { label: 'Đã đặt lịch', variant: 'success' },
  [WaitlistStatus.EXPIRED]: { label: 'Hết hạn', variant: 'muted' },
  [WaitlistStatus.CANCELLED]: { label: 'Đã hủy', variant: 'danger' },
};

export function CustomersPage({
  businessId,
  isOwner,
}: {
  businessId: string;
  isOwner: boolean;
}) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'crm' | 'waitlist'>('crm');
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('');
  const [customerSort, setCustomerSort] = useState<
    'spent' | 'visits' | 'stamps' | 'recent'
  >('spent');
  const [customerPage, setCustomerPage] = useState(1);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    null,
  );

  // Loyalty adjust form
  const [stampsDelta, setStampsDelta] = useState(1);
  const [loyaltyReason, setLoyaltyReason] = useState(
    'Tặng tem tri ân khách hàng tại quầy',
  );

  // Waitlist filters
  const [waitlistBranchId, setWaitlistBranchId] = useState('');
  const [waitlistStatus, setWaitlistStatus] = useState<string>('');
  const [waitlistSearch, setWaitlistSearch] = useState('');
  const [waitlistPage, setWaitlistPage] = useState(1);

  // Quick walk-in from CRM or Waitlist
  const [quickWalkIn, setQuickWalkIn] = useState<{
    guestName: string;
    guestPhone?: string;
    branchId?: string;
    date?: string;
    waitlistEntryId?: string;
  } | null>(null);

  const businessQuery = useQuery({
    queryKey: ['admin-business', businessId],
    queryFn: () => adminApi.getBusinessWithBranches(businessId),
  });

  const staffQuery = useQuery({
    queryKey: ['admin-staff', businessId],
    queryFn: () => adminApi.listStaff(businessId),
  });

  const customersQuery = useQuery({
    queryKey: ['admin-customers', businessId, search, segmentFilter],
    queryFn: () =>
      adminApi.listBusinessCustomers(businessId, {
        search: search || undefined,
        segment: segmentFilter || undefined,
      }),
  });

  const customerDetailQuery = useQuery({
    queryKey: ['admin-customer-detail', businessId, selectedCustomerId],
    queryFn: () =>
      adminApi.getBusinessCustomerDetail(businessId, selectedCustomerId!),
    enabled: Boolean(selectedCustomerId),
  });

  const waitlistQuery = useQuery({
    queryKey: ['admin-waitlist', businessId, waitlistBranchId, waitlistStatus],
    queryFn: () =>
      adminApi.listBusinessWaitlist(businessId, {
        branchId: waitlistBranchId || undefined,
        status: (waitlistStatus as WaitlistStatus) || undefined,
      }),
  });

  const adjustLoyaltyMutation = useMutation({
    mutationFn: () =>
      adminApi.adjustCustomerLoyalty(businessId, selectedCustomerId!, {
        stampsDelta,
        reason: loyaltyReason.trim() || 'Điều chỉnh tem tại quầy',
      }),
    onSuccess: (res) => {
      toast.success(`Đã cập nhật thẻ tích tem (${res.stampsCount}/5 tem)`);
      void queryClient.invalidateQueries({
        queryKey: ['admin-customer-detail', businessId, selectedCustomerId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['admin-customers', businessId],
      });
    },
    onError: (err) => toast.error(err.message),
  });

  const updateWaitlistMutation = useMutation({
    mutationFn: ({
      entryId,
      status,
    }: {
      entryId: string;
      status: WaitlistStatus;
    }) => adminApi.updateBusinessWaitlistStatus(businessId, entryId, status),
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái danh sách chờ');
      void queryClient.invalidateQueries({
        queryKey: ['admin-waitlist', businessId],
      });
    },
    onError: (err) => toast.error(err.message),
  });

  const customers = useMemo(() => {
    const raw = [...(customersQuery.data ?? [])];
    if (customerSort === 'visits') {
      raw.sort((a, b) => b.completedBookings - a.completedBookings);
    } else if (customerSort === 'stamps') {
      raw.sort((a, b) => b.stampsCount - a.stampsCount);
    } else if (customerSort === 'recent') {
      raw.sort(
        (a, b) =>
          (b.lastVisitAt ? new Date(b.lastVisitAt).getTime() : 0) -
          (a.lastVisitAt ? new Date(a.lastVisitAt).getTime() : 0),
      );
    } else {
      raw.sort((a, b) => b.totalSpentAmount - a.totalSpentAmount);
    }
    return raw;
  }, [customersQuery.data, customerSort]);

  const CUSTOMER_PAGE_SIZE = 12;
  const customerTotalPages = Math.max(
    1,
    Math.ceil(customers.length / CUSTOMER_PAGE_SIZE),
  );
  const safeCustomerPage = Math.min(customerPage, customerTotalPages);
  const pagedCustomers = useMemo(
    () =>
      customers.slice(
        (safeCustomerPage - 1) * CUSTOMER_PAGE_SIZE,
        safeCustomerPage * CUSTOMER_PAGE_SIZE,
      ),
    [customers, safeCustomerPage],
  );

  const waitlist = useMemo(() => {
    const raw = waitlistQuery.data ?? [];
    const q = waitlistSearch.trim().toLowerCase();
    if (!q) return raw;
    return raw.filter((w) =>
      `${w.customerName} ${w.customerPhone ?? ''} ${w.branchName} ${w.staffName ?? ''}`
        .toLowerCase()
        .includes(q),
    );
  }, [waitlistQuery.data, waitlistSearch]);

  const WAITLIST_PAGE_SIZE = 10;
  const waitlistTotalPages = Math.max(
    1,
    Math.ceil(waitlist.length / WAITLIST_PAGE_SIZE),
  );
  const safeWaitlistPage = Math.min(waitlistPage, waitlistTotalPages);
  const pagedWaitlist = useMemo(
    () =>
      waitlist.slice(
        (safeWaitlistPage - 1) * WAITLIST_PAGE_SIZE,
        safeWaitlistPage * WAITLIST_PAGE_SIZE,
      ),
    [waitlist, safeWaitlistPage],
  );
  const activeWaitlistCount = useMemo(
    () =>
      waitlist.filter(
        (w) =>
          w.status === WaitlistStatus.ACTIVE ||
          w.status === WaitlistStatus.NOTIFIED,
      ).length,
    [waitlist],
  );

  const kpi = useMemo(() => {
    const vipCount = customers.filter((c) => c.segment === 'VIP').length;
    const totalSpent = customers.reduce((s, c) => s + c.totalSpentAmount, 0);
    const totalStamps = customers.reduce((s, c) => s + c.stampsCount, 0);
    return { total: customers.length, vipCount, totalSpent, totalStamps };
  }, [customers]);

  const handleExportCustomers = () => {
    const bizName = businessQuery.data?.name ?? 'Bookly Salon & Barber';
    const totalVisits = customers.reduce((s, c) => s + c.completedBookings, 0);
    const totalSpent = customers.reduce((s, c) => s + c.totalSpentAmount, 0);
    const totalStamps = customers.reduce((s, c) => s + c.stampsCount, 0);
    exportStyledExcel({
      filename: `bookly-khach-hang-${new Date().toISOString().slice(0, 10)}.xlsx`,
      sheetName: 'Khach hang CRM',
      title: `DANH BẠ KHÁCH HÀNG CRM — ${bizName.toUpperCase()}`,
      subtitle: `Tổng ${customers.length} khách hàng · Xuất lúc ${new Date().toLocaleString('vi-VN')}`,
      columns: [
        { header: 'STT', type: 'center', minWidth: 7 },
        { header: 'Họ và tên', type: 'text', minWidth: 24 },
        { header: 'Số điện thoại', type: 'center', minWidth: 16 },
        { header: 'Email', type: 'text', minWidth: 26 },
        { header: 'Phân khúc', type: 'center', minWidth: 16 },
        { header: 'Lượt hoàn tất', type: 'number', minWidth: 15 },
        { header: 'Tổng chi tiêu', type: 'currency', minWidth: 20 },
        { header: 'Tem Loyalty', type: 'number', minWidth: 14 },
        { header: 'Chất tóc', type: 'text', minWidth: 16 },
        { header: 'Lưu ý dị ứng', type: 'text', minWidth: 20 },
        { header: 'Lần ghé gần nhất', type: 'center', minWidth: 20 },
      ],
      rows: customers.map((c, idx) => [
        idx + 1,
        c.fullName,
        c.phone ?? '',
        c.email,
        SEGMENT_META[c.segment].label,
        c.completedBookings,
        c.totalSpentAmount,
        c.stampsCount,
        c.hairType ?? '',
        c.allergyNote ?? '',
        c.lastVisitAt ? new Date(c.lastVisitAt).toLocaleString('vi-VN') : '',
      ]),
      summaryRow: [
        '',
        `TỔNG CỘNG (${customers.length} khách hàng)`,
        '',
        '',
        '',
        totalVisits,
        totalSpent,
        totalStamps,
        '',
        '',
        '',
      ],
    });
    toast.success(`Đã xuất ${customers.length} hồ sơ khách hàng ra file Excel (.xlsx)`);
  };

  const openBookFromWaitlist = (entry: BusinessWaitlistItem) => {
    setQuickWalkIn({
      guestName: entry.customerName,
      guestPhone: entry.customerPhone ?? undefined,
      branchId: entry.branchId,
      date: entry.preferredDate,
      waitlistEntryId: entry.id,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
            CRM, LOYALTY &amp; WAITLIST
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-atelier-text">
            Khách hàng &amp; Danh sách chờ
          </h1>
          <p className="mt-1 text-sm text-atelier-muted">
            Quản lý hồ sơ khách quen, ghi chú kiểu tóc/dị ứng, thẻ tích tem
            Loyalty và danh sách khách đang chờ slot trống
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedTabs
            value={activeTab}
            onChange={setActiveTab}
            ariaLabel="Chuyển tab CRM"
            items={[
              {
                key: 'crm',
                label: `Khách hàng (${customers.length})`,
                icon: <People size={15} color="currentColor" />,
              },
              {
                key: 'waitlist',
                label: `Danh sách chờ (${activeWaitlistCount})`,
                icon: <Clock size={15} color="currentColor" />,
              },
            ]}
          />
          {activeTab === 'crm' ? (
            <Button
              size="sm"
              variant="outline"
              disabled={customers.length === 0}
              onClick={handleExportCustomers}
            >
              Xuất Excel
            </Button>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void waitlistQuery.refetch()}
            >
              <Refresh2 size={14} color="currentColor" />
              Làm mới
            </Button>
          )}
        </div>
      </div>

      {activeTab === 'crm' ? (
        <>
          {/* CRM Summary Strip */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <div className="text-xs font-semibold text-muted">
                Tổng khách hàng tại tiệm
              </div>
              <div className="tabular-nums mt-1.5 font-display text-2xl font-extrabold text-foreground">
                {kpi.total}
              </div>
              <div className="mt-0.5 text-[11px] text-muted">
                Đã phát sinh ít nhất 1 lịch hẹn
              </div>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-muted">
                <span>Khách hàng VIP</span>
                <Crown1 size={15} color="currentColor" variant="Bulk" className="text-accent" />
              </div>
              <div className="tabular-nums mt-1.5 font-display text-2xl font-extrabold text-accent">
                {kpi.vipCount}
              </div>
              <div className="mt-0.5 text-[11px] text-muted">
                ≥ 4 lượt hoặc ≥ 600.000 ₫
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs font-semibold text-muted">
                Doanh thu trọn đời (LTV)
              </div>
              <div className="tabular-nums mt-1.5 font-display text-2xl font-extrabold text-foreground">
                {formatVnd(kpi.totalSpent)}
              </div>
              <div className="mt-0.5 text-[11px] text-muted">
                Từ các đơn đã hoàn tất
              </div>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-muted">
                <span>Tem Loyalty đang lưu hành</span>
                <Gift size={15} color="currentColor" variant="Bulk" className="text-emerald-500" />
              </div>
              <div className="tabular-nums mt-1.5 font-display text-2xl font-extrabold text-emerald-500">
                {kpi.totalStamps} tem
              </div>
              <div className="mt-0.5 text-[11px] text-muted">
                5 tem đổi voucher 50.000 ₫
              </div>
            </Card>
          </div>

          {/* Search, Sort & Segment Filter */}
          <Card className="flex-row flex-wrap items-center justify-between gap-3 p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={search}
                onChange={(val) => {
                  setSearch(val);
                  setCustomerPage(1);
                }}
                placeholder="Tìm tên khách, số điện thoại hoặc email..."
                className="w-full sm:w-[270px]"
              />
              <SelectField
                value={customerSort}
                onChange={(val) => {
                  setCustomerSort(
                    val as 'spent' | 'visits' | 'stamps' | 'recent',
                  );
                  setCustomerPage(1);
                }}
                ariaLabel="Sắp xếp khách hàng"
                options={[
                  { value: 'spent', label: 'Chi tiêu cao nhất' },
                  { value: 'visits', label: 'Lượt đến nhiều nhất' },
                  { value: 'stamps', label: 'Tem Loyalty cao nhất' },
                  { value: 'recent', label: 'Ghé gần đây nhất' },
                ]}
                className="w-[190px]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: '', label: 'Tất cả' },
                { key: 'VIP', label: 'Khách VIP' },
                { key: 'RETURNING', label: 'Khách quen' },
                { key: 'NEW', label: 'Khách mới' },
                { key: 'AT_RISK', label: 'Hay hủy / Vắng' },
              ].map((seg) => (
                <button
                  key={seg.key}
                  type="button"
                  onClick={() => {
                    setSegmentFilter(seg.key);
                    setCustomerPage(1);
                  }}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-semibold transition-all',
                    segmentFilter === seg.key
                      ? 'border-accent bg-accent text-accent-foreground'
                      : 'border-border bg-surface-secondary/50 text-muted hover:text-foreground',
                  )}
                >
                  {seg.label}
                </button>
              ))}
            </div>
          </Card>

          {/* CRM Table */}
          <Card className="overflow-hidden">
            {customersQuery.isLoading ? (
              <div className="space-y-3 p-6">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : customers.length === 0 ? (
              <div className="p-12 text-center text-sm text-muted">
                Không tìm thấy hồ sơ khách hàng phù hợp.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-surface-secondary/40 text-[11px] font-bold tracking-wider text-muted uppercase">
                    <tr>
                      <th className="px-5 py-3">Khách hàng</th>
                      <th className="px-4 py-3">Phân khúc</th>
                      <th className="px-4 py-3 text-right">Tổng chi tiêu</th>
                      <th className="px-4 py-3 text-center">Lượt đến</th>
                      <th className="px-4 py-3">Thẻ tích tem</th>
                      <th className="px-4 py-3">Lần ghé gần nhất</th>
                      <th className="px-5 py-3 text-right">Hồ sơ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {pagedCustomers.map((c) => {
                      const seg = SEGMENT_META[c.segment];
                      return (
                        <tr
                          key={c.customerId}
                          onClick={() => setSelectedCustomerId(c.customerId)}
                          className="cursor-pointer transition-colors hover:bg-surface-secondary/40"
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <Avatar name={c.fullName} size="sm" />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 font-bold text-foreground">
                                  <span className="truncate">{c.fullName}</span>
                                  {c.allergyNote ? (
                                    <span
                                      title={`Lưu ý dị ứng: ${c.allergyNote}`}
                                      className="text-rose-500"
                                    >
                                      <Danger size={13} color="currentColor" variant="Bold" />
                                    </span>
                                  ) : null}
                                </div>
                                <div className="truncate text-xs text-muted">
                                  {c.phone || c.email}
                                  {c.hairType ? ` · Tóc: ${c.hairType}` : ''}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <Badge variant={seg.variant}>{seg.label}</Badge>
                          </td>
                          <td className="tabular-nums px-4 py-3.5 text-right font-bold text-foreground">
                            {formatVnd(c.totalSpentAmount)}
                          </td>
                          <td className="tabular-nums px-4 py-3.5 text-center">
                            <span className="font-bold text-foreground">
                              {c.completedBookings}
                            </span>
                            <span className="text-xs text-muted">
                              /{c.totalBookings}
                            </span>
                            {c.noShowBookings > 0 ? (
                              <div className="text-[10.5px] font-semibold text-rose-500">
                                {c.noShowBookings} vắng
                              </div>
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1">
                              {[0, 1, 2, 3, 4].map((slot) => (
                                <span
                                  key={slot}
                                  className={cn(
                                    'h-2.5 w-2.5 rounded-[3px]',
                                    slot < c.stampsCount
                                      ? 'bg-accent shadow-[0_0_6px_rgba(240,138,93,0.6)]'
                                      : 'bg-surface-secondary border border-border',
                                  )}
                                />
                              ))}
                              <span className="tabular-nums ml-1.5 text-xs font-semibold text-muted">
                                {c.stampsCount}/5
                              </span>
                            </div>
                          </td>
                          <td className="tabular-nums px-4 py-3.5 text-xs text-muted">
                            {c.lastVisitAt
                              ? new Date(c.lastVisitAt).toLocaleDateString('vi-VN')
                              : '—'}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedCustomerId(c.customerId);
                              }}
                            >
                              Chi tiết
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <PaginationBar
              page={safeCustomerPage}
              totalPages={customerTotalPages}
              total={customers.length}
              pageSize={CUSTOMER_PAGE_SIZE}
              onPageChange={setCustomerPage}
              itemLabel="khách hàng"
            />
          </Card>
        </>
      ) : (
        /* ================= WAITLIST RECEPTION TAB ================= */
        <div className="space-y-4">
          <Card className="flex-row flex-wrap items-center justify-between gap-3 p-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <SearchInput
                value={waitlistSearch}
                onChange={(val) => {
                  setWaitlistSearch(val);
                  setWaitlistPage(1);
                }}
                placeholder="Tìm tên khách, SĐT, thợ..."
                className="w-full sm:w-[230px]"
              />
              <SelectField
                value={waitlistBranchId}
                onChange={(val) => {
                  setWaitlistBranchId(val);
                  setWaitlistPage(1);
                }}
                ariaLabel="Lọc chi nhánh"
                icon={<Shop size={14} color="currentColor" variant="Bulk" />}
                options={[
                  { value: '', label: 'Tất cả chi nhánh' },
                  ...(businessQuery.data?.branches ?? []).map((b) => ({
                    value: b.id,
                    label: b.name,
                  })),
                ]}
                className="w-[210px]"
              />
              <SelectField
                value={waitlistStatus}
                onChange={(val) => {
                  setWaitlistStatus(val);
                  setWaitlistPage(1);
                }}
                ariaLabel="Lọc trạng thái chờ"
                options={[
                  { value: '', label: 'Tất cả trạng thái' },
                  { value: WaitlistStatus.ACTIVE, label: 'Đang chờ' },
                  { value: WaitlistStatus.NOTIFIED, label: 'Đã báo slot' },
                  { value: WaitlistStatus.BOOKED, label: 'Đã đặt lịch' },
                  { value: WaitlistStatus.CANCELLED, label: 'Đã hủy' },
                ]}
                className="w-[180px]"
              />
            </div>
            <Badge variant="brand">{waitlist.length} yêu cầu</Badge>
          </Card>

          <Card className="overflow-hidden">
            {waitlistQuery.isLoading ? (
              <div className="space-y-3 p-6">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : waitlist.length === 0 ? (
              <div className="p-12 text-center text-sm text-muted">
                Hiện không có khách hàng nào trong danh sách chờ slot trống.
              </div>
            ) : (
              <div className="divide-y divide-border/70">
                {pagedWaitlist.map((entry) => {
                  const meta = WAITLIST_META[entry.status];
                  return (
                    <div
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-foreground">
                            {entry.customerName}
                          </span>
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                          <Badge variant="muted">{entry.branchName}</Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                          <span className="inline-flex items-center gap-1">
                            <Calendar size={13} color="currentColor" />
                            Ngày mong muốn:{' '}
                            <strong className="text-foreground">
                              {entry.preferredDate}
                            </strong>
                            {entry.preferredStartTime
                              ? ` · ${entry.preferredStartTime}`
                              : ''}
                          </span>
                          {entry.staffName ? (
                            <span>Thợ: {entry.staffName}</span>
                          ) : (
                            <span>Bất kỳ thợ trống</span>
                          )}
                          {entry.customerPhone ? (
                            <a
                              href={`tel:${entry.customerPhone}`}
                              className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
                            >
                              <Call size={12} color="currentColor" />
                              {entry.customerPhone}
                            </a>
                          ) : null}
                        </div>
                        {entry.serviceNames.length > 0 ? (
                          <div className="text-xs text-muted">
                            Dịch vụ: {entry.serviceNames.join(', ')}
                          </div>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {entry.status === WaitlistStatus.ACTIVE ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={updateWaitlistMutation.isPending}
                            onClick={() =>
                              updateWaitlistMutation.mutate({
                                entryId: entry.id,
                                status: WaitlistStatus.NOTIFIED,
                              })
                            }
                          >
                            <TickCircle size={14} color="currentColor" />
                            Đã liên hệ
                          </Button>
                        ) : null}
                        {entry.status === WaitlistStatus.ACTIVE ||
                        entry.status === WaitlistStatus.NOTIFIED ? (
                          <>
                            <Button
                              size="sm"
                              variant="brand"
                              onClick={() => openBookFromWaitlist(entry)}
                            >
                              <Add size={14} color="currentColor" />
                              Đặt lịch ngay
                            </Button>
                            <Button
                              size="sm"
                              variant="dangerSoft"
                              disabled={updateWaitlistMutation.isPending}
                              onClick={() =>
                                updateWaitlistMutation.mutate({
                                  entryId: entry.id,
                                  status: WaitlistStatus.CANCELLED,
                                })
                              }
                            >
                              Hủy
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <PaginationBar
              page={safeWaitlistPage}
              totalPages={waitlistTotalPages}
              total={waitlist.length}
              pageSize={WAITLIST_PAGE_SIZE}
              onPageChange={setWaitlistPage}
              itemLabel="yêu cầu chờ"
            />
          </Card>
        </div>
      )}

      {/* ================= CUSTOMER CRM DETAIL DRAWER ================= */}
      <SheetDrawer
        open={Boolean(selectedCustomerId)}
        onOpenChange={(open) => {
          if (!open) setSelectedCustomerId(null);
        }}
        title={customerDetailQuery.data?.fullName ?? 'Hồ sơ khách hàng'}
        description={
          customerDetailQuery.data
            ? `${customerDetailQuery.data.phone ?? customerDetailQuery.data.email}`
            : undefined
        }
      >
        {customerDetailQuery.isLoading || !customerDetailQuery.data ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          <div className="space-y-5">
            {/* Quick Summary & Action */}
            <div className="flex items-center justify-between gap-3 rounded-[16px] border border-border bg-surface-secondary/50 p-4">
              <div>
                <Badge
                  variant={SEGMENT_META[customerDetailQuery.data.segment].variant}
                >
                  {SEGMENT_META[customerDetailQuery.data.segment].label}
                </Badge>
                <div className="tabular-nums mt-2 font-display text-xl font-extrabold text-accent">
                  {formatVnd(customerDetailQuery.data.totalSpentAmount)}
                </div>
                <div className="text-xs text-muted">
                  {customerDetailQuery.data.completedBookings} lượt hoàn tất ·{' '}
                  {customerDetailQuery.data.cancelledBookings} hủy ·{' '}
                  {customerDetailQuery.data.noShowBookings} vắng
                </div>
              </div>
              <Button
                size="sm"
                variant="brand"
                onClick={() =>
                  setQuickWalkIn({
                    guestName: customerDetailQuery.data!.fullName,
                    guestPhone: customerDetailQuery.data!.phone ?? undefined,
                  })
                }
              >
                <Add size={14} color="currentColor" />
                Đặt lịch mới
              </Button>
            </div>

            {/* Contact & Hair / Allergy Notes */}
            <div className="space-y-2 rounded-[16px] border border-border p-4 text-xs">
              <div className="font-bold tracking-wider text-muted uppercase">
                Thông tin &amp; Ghi chú kiểu tóc
              </div>
              <div className="flex items-center gap-2 text-foreground">
                <Sms size={14} color="currentColor" className="text-muted" />
                <span>{customerDetailQuery.data.email}</span>
              </div>
              {customerDetailQuery.data.phone ? (
                <div className="flex items-center gap-2 text-foreground">
                  <Call size={14} color="currentColor" className="text-muted" />
                  <span>{customerDetailQuery.data.phone}</span>
                </div>
              ) : null}
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-border/70 pt-2">
                <div>
                  <span className="text-muted">Chất tóc: </span>
                  <strong className="text-foreground">
                    {customerDetailQuery.data.hairType || 'Chưa cập nhật'}
                  </strong>
                </div>
                <div>
                  <span className="text-muted">Dị ứng: </span>
                  <strong
                    className={
                      customerDetailQuery.data.allergyNote
                        ? 'text-rose-500'
                        : 'text-foreground'
                    }
                  >
                    {customerDetailQuery.data.allergyNote || 'Không có'}
                  </strong>
                </div>
              </div>
              {customerDetailQuery.data.styleNote ? (
                <div className="rounded-[10px] bg-surface-secondary/60 p-2.5 text-foreground">
                  Gu cắt: {customerDetailQuery.data.styleNote}
                </div>
              ) : null}
            </div>

            {/* Loyalty Stamp Card + Owner Manual Adjust */}
            <div className="space-y-3 rounded-[16px] border border-border p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-muted uppercase">
                  <Gift size={14} color="currentColor" variant="Bulk" className="text-accent" />
                  Thẻ tích tem Loyalty
                </span>
                <Badge variant="brand">
                  {customerDetailQuery.data.stampsCount} / 5 tem
                </Badge>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {[0, 1, 2, 3, 4].map((slot) => (
                  <div
                    key={slot}
                    className={cn(
                      'flex h-10 items-center justify-center rounded-[10px] border text-xs font-bold',
                      slot < customerDetailQuery.data!.stampsCount
                        ? 'border-accent bg-accent/20 text-accent'
                        : 'border-dashed border-border bg-surface-secondary/40 text-muted',
                    )}
                  >
                    {slot < customerDetailQuery.data!.stampsCount ? '★' : slot + 1}
                  </div>
                ))}
              </div>

              {isOwner ? (
                <div className="space-y-2 border-t border-border/70 pt-3">
                  <div className="text-[11px] font-semibold text-muted">
                    Điều chỉnh tem thủ công (Chủ tiệm)
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[-1, 1, 2].map((delta) => (
                      <button
                        key={delta}
                        type="button"
                        onClick={() => setStampsDelta(delta)}
                        className={cn(
                          'rounded-lg border px-2.5 py-1 text-xs font-bold',
                          stampsDelta === delta
                            ? 'border-accent bg-accent text-accent-foreground'
                            : 'border-border bg-surface-secondary text-muted',
                        )}
                      >
                        {delta > 0 ? `+${delta} tem` : `${delta} tem`}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      value={loyaltyReason}
                      onChange={(e) => setLoyaltyReason(e.target.value)}
                      placeholder="Lý do cộng/trừ tem..."
                      className="flex-1"
                    />
                    <Button
                      size="md"
                      variant="brand"
                      className="shrink-0"
                      disabled={adjustLoyaltyMutation.isPending}
                      onClick={() => adjustLoyaltyMutation.mutate()}
                    >
                      Áp dụng
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Visit History */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold tracking-wider text-muted uppercase">
                Lịch sử ghé tiệm ({customerDetailQuery.data.recentBookings.length})
              </div>
              {customerDetailQuery.data.recentBookings.map((bk) => (
                <div
                  key={bk.id}
                  className="rounded-[14px] border border-border bg-surface-secondary/35 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-accent">
                      {bk.bookingCode}
                    </span>
                    <BookingStatusBadge status={bk.status} />
                  </div>
                  <div className="mt-1 font-semibold text-foreground">
                    {bk.serviceNames.join(', ')}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-muted">
                    <span>
                      {new Date(bk.startAt).toLocaleString('vi-VN')} ·{' '}
                      {bk.staffName}
                    </span>
                    <span className="tabular-nums font-bold text-foreground">
                      {formatVnd(bk.totalPriceAmount)}
                    </span>
                  </div>
                  {bk.internalNote ? (
                    <div className="mt-1.5 rounded bg-surface/60 px-2 py-1 text-[11px] text-muted">
                      Ghi chú: {bk.internalNote}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        )}
      </SheetDrawer>

      {/* Quick Walk-In Booking Modal (from CRM or Waitlist) */}
      <WalkInBookingModal
        open={Boolean(quickWalkIn)}
        onOpenChange={(open) => {
          if (!open) setQuickWalkIn(null);
        }}
        businessId={businessId}
        branches={businessQuery.data?.branches ?? []}
        staffList={staffQuery.data ?? []}
        defaultBranchId={quickWalkIn?.branchId}
        defaultDate={quickWalkIn?.date}
        defaultGuestName={quickWalkIn?.guestName}
        defaultGuestPhone={quickWalkIn?.guestPhone}
        onCreated={() => {
          if (quickWalkIn?.waitlistEntryId) {
            updateWaitlistMutation.mutate({
              entryId: quickWalkIn.waitlistEntryId,
              status: WaitlistStatus.BOOKED,
            });
          }
        }}
      />
    </div>
  );
}
