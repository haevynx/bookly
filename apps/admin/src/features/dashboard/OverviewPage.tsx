import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  Chart2,
  Clock,
  Crown1,
  MoneyRecive,
  People,
  Scissor,
  Shop,
  TicketDiscount,
  TrendUp,
} from '../../components/ui/Icons';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookingStatus } from '@bookly/shared-types';
import type { AdminTabKey } from '../../components/ui/CommandMenu';
import {
  AnimatedCounter,
  AnimatedCurrency,
  Avatar,
  Badge,
  Button,
  Card,
  ErrorState,
  HeroChip,
  HeroProgressBar,
  HeroProgressCircle,
  SegmentedTabs,
  SelectField,
  Skeleton,
} from '../../components/ui/primitives';
import { toast } from 'sonner';
import { exportStyledExcel } from '../../lib/exportExcel';
import { cn, formatVnd, formatVndCompact } from '../../lib/utils';
import { adminApi } from '../../shared/api/adminApi';

const STATUS_SERIES: Array<{
  key: BookingStatus;
  name: string;
  color: string;
}> = [
  { key: BookingStatus.COMPLETED, name: 'Hoàn tất', color: '#10B981' },
  { key: BookingStatus.CONFIRMED, name: 'Đã xác nhận', color: '#D96838' },
  { key: BookingStatus.IN_PROGRESS, name: 'Đang phục vụ', color: '#3B82F6' },
  { key: BookingStatus.PENDING, name: 'Chờ duyệt', color: '#F59E0B' },
  { key: BookingStatus.CANCELLED, name: 'Đã hủy', color: '#EF4444' },
  { key: BookingStatus.NO_SHOW, name: 'Vắng mặt', color: '#78716C' },
];

type RangePreset = 'all' | 'today' | '7d' | '30d';

function toDateInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface TrendTooltipPayloadItem {
  dataKey?: string;
  value?: number;
  payload?: {
    date: string;
    label: string;
    completedRevenueAmount: number;
    projectedRevenueAmount: number;
    bookingCount: number;
    completedCount: number;
  };
}

type TrendSeriesKey = 'completed' | 'projected' | 'bookings';

function RevenueTrendTooltip({
  active,
  payload,
  mode,
}: {
  active?: boolean;
  payload?: TrendTooltipPayloadItem[];
  mode: TrendSeriesKey;
}) {
  if (!active || !payload?.length || !payload[0]?.payload) return null;
  const pt = payload[0].payload;

  return (
    <div className="min-w-[205px] rounded-2xl border border-border/90 bg-overlay/95 p-3.5 text-xs shadow-[var(--overlay-shadow)] backdrop-blur-2xl">
      <div className="mb-2 flex items-center justify-between gap-3 border-b border-separator/80 pb-1.5">
        <span className="font-display text-xs font-bold text-foreground">
          Ngày {pt.label}
        </span>
        <span className="rounded-md bg-surface-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted">
          {pt.date}
        </span>
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-muted">
            <span className="h-2 w-2 rounded-full bg-[#F08A5D] shadow-[0_0_8px_#F08A5D]" />
            Thực thu
          </span>
          <span
            className={cn(
              'tabular-nums font-bold',
              mode === 'completed' ? 'text-[#F08A5D]' : 'text-foreground',
            )}
          >
            {formatVnd(pt.completedRevenueAmount)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-muted">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399]" />
            Dự kiến
          </span>
          <span
            className={cn(
              'tabular-nums font-bold',
              mode === 'projected'
                ? 'text-emerald-400'
                : 'text-emerald-600 dark:text-emerald-400',
            )}
          >
            {formatVnd(pt.projectedRevenueAmount)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-separator/60 pt-1.5 text-[11px]">
          <span className="text-muted">Lịch hẹn ({pt.completedCount} xong)</span>
          <span
            className={cn(
              'tabular-nums font-bold',
              mode === 'bookings' ? 'text-amber-400' : 'text-foreground',
            )}
          >
            {pt.bookingCount} lịch
          </span>
        </div>
      </div>
    </div>
  );
}

const HEATMAP_DAYS = [
  { dayOfWeek: 1, short: 'T2', full: 'Thứ 2' },
  { dayOfWeek: 2, short: 'T3', full: 'Thứ 3' },
  { dayOfWeek: 3, short: 'T4', full: 'Thứ 4' },
  { dayOfWeek: 4, short: 'T5', full: 'Thứ 5' },
  { dayOfWeek: 5, short: 'T6', full: 'Thứ 6' },
  { dayOfWeek: 6, short: 'T7', full: 'Thứ 7' },
  { dayOfWeek: 0, short: 'CN', full: 'Chủ nhật' },
] as const;

const HEATMAP_SLOTS = [
  { slotIndex: 0, label: 'Sáng', range: '08h–11h' },
  { slotIndex: 1, label: 'Trưa', range: '11h–14h' },
  { slotIndex: 2, label: 'Chiều', range: '14h–17h' },
  { slotIndex: 3, label: 'Tối', range: '17h–21h' },
] as const;

export function OverviewPage({
  businessId,
  onNavigate,
}: {
  businessId: string;
  onNavigate?: (tab: AdminTabKey) => void;
}) {
  const [branchId, setBranchId] = useState<string>('');
  const [preset, setPreset] = useState<RangePreset>('all');
  const [trendSeries, setTrendSeries] = useState<TrendSeriesKey>('completed');
  const [hoveredCellKey, setHoveredCellKey] = useState<string | null>(null);
  const [serviceMetric, setServiceMetric] = useState<'revenue' | 'bookings'>(
    'revenue',
  );
  const [from, setFrom] = useState<string>('');
  const [to, setTo] = useState<string>('');
  const [commissionPct, setCommissionPct] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('bookly_commission_pct');
      if (raw === null || raw.trim() === '') return 30;
      const saved = Number(raw);
      return Number.isFinite(saved) && saved >= 0 && saved <= 100 ? saved : 30;
    } catch {
      return 30;
    }
  });

  const handleCommissionChange = (nextPct: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(nextPct || 0)));
    setCommissionPct(clamped);
    try {
      localStorage.setItem('bookly_commission_pct', String(clamped));
    } catch {
      // ignore
    }
  };

  const applyPreset = (next: RangePreset) => {
    setPreset(next);
    const now = new Date();
    if (next === 'all') {
      setFrom('');
      setTo('');
    } else if (next === 'today') {
      const t = toDateInput(now);
      setFrom(t);
      setTo(t);
    } else if (next === '7d') {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      setFrom(toDateInput(start));
      setTo(toDateInput(now));
    } else {
      const start = new Date(now);
      start.setDate(start.getDate() - 29);
      setFrom(toDateInput(start));
      setTo(toDateInput(now));
    }
  };

  const businessQuery = useQuery({
    queryKey: ['admin-business', businessId],
    queryFn: () => adminApi.getBusinessWithBranches(businessId),
  });

  const analyticsQuery = useQuery({
    queryKey: ['admin-analytics', businessId, branchId, from, to],
    queryFn: () =>
      adminApi.getAnalyticsOverview(businessId, {
        branchId: branchId || undefined,
        from: from || undefined,
        to: to || undefined,
      }),
  });

  const data = analyticsQuery.data;

  const statusChartData = STATUS_SERIES.map((item) => ({
    name: item.name,
    value: data?.summary.byStatus[item.key] ?? 0,
    color: item.color,
  })).filter((d) => d.value > 0);

  const topServicesChartData = (data?.topServices ?? []).map((svc) => ({
    name: svc.serviceName.length > 22
      ? `${svc.serviceName.slice(0, 22)}…`
      : svc.serviceName,
    fullName: svc.serviceName,
    revenue: svc.revenueAmount,
    bookings: svc.bookingCount,
  }));

  const completedCount = data?.summary.byStatus[BookingStatus.COMPLETED] ?? 0;
  const pendingCount = data?.summary.byStatus[BookingStatus.PENDING] ?? 0;
  const confirmedCount = data?.summary.byStatus[BookingStatus.CONFIRMED] ?? 0;
  const totalBookings = data?.summary.totalBookings ?? 0;
  const completionPct =
    totalBookings > 0 ? Math.round((completedCount / totalBookings) * 100) : 0;

  const completedRevenue = data?.summary.completedRevenueAmount ?? 0;
  const expectedRevenue = data?.summary.projectedRevenueAmount ?? 0;
  const paidRevenue = data?.summary.paidRevenueAmount ?? 0;
  const totalPipeline = Math.max(completedRevenue + expectedRevenue, 1);
  const realizedPct = Math.min(
    100,
    Math.round((completedRevenue / totalPipeline) * 100),
  );
  const avgTicket =
    completedCount > 0 ? Math.round(completedRevenue / completedCount) : 0;

  const dailySeries = data?.dailySeries ?? [];
  const heatmapMatrix = data?.heatmapMatrix ?? [];
  const heatmapLookup = new Map(
    heatmapMatrix.map((c) => [`${c.dayOfWeek}-${c.slotIndex}`, c]),
  );
  const maxHeatmapCount = Math.max(
    ...heatmapMatrix.map((c) => c.bookingCount),
    1,
  );
  const peakSlot = heatmapMatrix.reduce<
    (typeof heatmapMatrix)[number] | null
  >((best, curr) => {
    if (curr.bookingCount === 0) return best;
    if (!best || curr.bookingCount > best.bookingCount) return curr;
    return best;
  }, null);

  const activeSeriesValues = dailySeries.map((pt) =>
    trendSeries === 'completed'
      ? pt.completedRevenueAmount
      : trendSeries === 'projected'
        ? pt.projectedRevenueAmount
        : pt.bookingCount,
  );
  const nonZeroSeriesValues = activeSeriesValues.filter((v) => v > 0);
  const avgActiveSeries =
    nonZeroSeriesValues.length > 0
      ? Math.round(
          nonZeroSeriesValues.reduce((s, v) => s + v, 0) /
            nonZeroSeriesValues.length,
        )
      : 0;

  const staffTotalRevenue = Math.max(
    (data?.staffPerformance ?? []).reduce(
      (s, r) => s + r.completedRevenueAmount,
      0,
    ),
    1,
  );

  const branchOptions = [
    { value: '', label: 'Tất cả chi nhánh' },
    ...(businessQuery.data?.branches ?? []).map((b) => ({
      value: b.id,
      label: b.name,
    })),
  ];

  return (
    <div className="space-y-6">
      {/* ====================================================================
          Header & Interactive Filter Bar
         ==================================================================== */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-accent/20 bg-accent/8 px-3 py-1 text-[11px] font-bold tracking-wider text-accent uppercase">
            <Chart2 size={13} color="currentColor" variant="Bulk" />
            <span>Executive Studio</span>
          </div>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Tổng quan hiệu suất
          </h1>
          <p className="mt-1 text-sm text-muted">
            Theo dõi dòng tiền thực thu, công suất lịch hẹn và bảng xếp hạng đội ngũ theo thời gian thực
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedTabs
            value={preset}
            onChange={applyPreset}
            ariaLabel="Khoảng thời gian thống kê"
            items={[
              { key: 'all', label: 'Tất cả' },
              { key: 'today', label: 'Hôm nay' },
              { key: '7d', label: '7 ngày' },
              { key: '30d', label: '30 ngày' },
            ]}
          />

          <SelectField
            value={branchId}
            onChange={setBranchId}
            options={branchOptions}
            ariaLabel="Lọc theo chi nhánh"
            icon={<Shop size={15} color="currentColor" variant="Bulk" />}
            className="w-[210px]"
          />
        </div>
      </div>

      {analyticsQuery.error ? (
        <ErrorState
          message={analyticsQuery.error.message}
          onRetry={() => {
            void analyticsQuery.refetch();
          }}
        />
      ) : null}

      {analyticsQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Skeleton className="h-[290px] rounded-3xl lg:col-span-7" />
          <div className="space-y-4 lg:col-span-5">
            <Skeleton className="h-[136px] rounded-3xl" />
            <div className="grid grid-cols-2 gap-4">
              <Skeleton className="h-[136px] rounded-3xl" />
              <Skeleton className="h-[136px] rounded-3xl" />
            </div>
          </div>
          <Skeleton className="h-[340px] rounded-3xl lg:col-span-8" />
          <Skeleton className="h-[340px] rounded-3xl lg:col-span-4" />
        </div>
      ) : data ? (
        <>
          {/* ================================================================
              ROW 1: Asymmetric 12-Col Bento Hero + Operations Pulse
             ================================================================ */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Hero Revenue Bento Card (Obsidian + Warm Copper Mesh) */}
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              whileHover={{ y: -2, transition: { duration: 0.2 } }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              className="bookly-bento-hero relative flex flex-col justify-between overflow-hidden rounded-[28px] p-6 text-stone-100 sm:p-7 lg:col-span-7"
            >
              <div
                aria-hidden="true"
                className="bookly-dot-grid pointer-events-none absolute inset-0 opacity-45"
              />

              <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/8 px-3 py-1 text-[11px] font-semibold text-stone-200 backdrop-blur-md">
                    <MoneyRecive
                      size={14}
                      color="currentColor"
                      variant="Bulk"
                      className="text-[#F08A5D]"
                    />
                    <span>Doanh thu hoàn tất</span>
                  </div>
                  <div className="tabular-nums mt-4 font-display text-4xl font-extrabold tracking-tight text-white sm:text-[44px] sm:leading-none">
                    <AnimatedCurrency amount={completedRevenue} />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {onNavigate ? (
                    <>
                      <Button
                        variant="brand"
                        size="sm"
                        onPress={() => onNavigate('bookings')}
                      >
                        <Calendar size={15} color="currentColor" variant="Bulk" />
                        <span>Lịch thợ hôm nay</span>
                      </Button>
                      <button
                        type="button"
                        onClick={() => onNavigate('vouchers')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 text-xs font-semibold text-stone-100 backdrop-blur-md transition hover:bg-white/15"
                      >
                        <TicketDiscount
                          size={14}
                          color="currentColor"
                          variant="Bulk"
                        />
                        <span>Ưu đãi</span>
                      </button>
                    </>
                  ) : null}
                </div>
              </div>

              {/* Embedded Glass Metrics + Realization Progress */}
              <div className="relative z-10 mt-7 space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 backdrop-blur-md">
                    <div className="text-[11px] font-medium text-stone-400">
                      Đã thanh toán
                    </div>
                    <div className="tabular-nums mt-1 text-base font-bold text-emerald-300">
                      <AnimatedCurrency amount={paidRevenue} />
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 backdrop-blur-md">
                    <div className="text-[11px] font-medium text-stone-400">
                      Dự kiến sắp tới
                    </div>
                    <div className="tabular-nums mt-1 text-base font-bold text-amber-300">
                      <AnimatedCurrency amount={expectedRevenue} />
                    </div>
                  </div>
                  <div className="col-span-2 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 backdrop-blur-md sm:col-span-1">
                    <div className="text-[11px] font-medium text-stone-400">
                      Giá trị TB / đơn
                    </div>
                    <div className="tabular-nums mt-1 text-base font-bold text-white">
                      <AnimatedCurrency amount={avgTicket} />
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/25 px-4 py-3">
                  <HeroProgressBar
                    aria-label="Tỷ lệ chuyển đổi doanh thu"
                    value={realizedPct}
                    color="accent"
                    size="sm"
                    className="w-full"
                  >
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-stone-300">
                        Tiến độ thực thu trên tổng doanh số kỳ này
                      </span>
                      <span className="tabular-nums font-bold text-[#F08A5D]">
                        {realizedPct}%
                      </span>
                    </div>
                    <HeroProgressBar.Track className="bg-white/12">
                      <HeroProgressBar.Fill />
                    </HeroProgressBar.Track>
                  </HeroProgressBar>
                </div>
              </div>
            </motion.div>

            {/* Right 5 Cols: Radial Completion Bento + 2 Crisp Stat Tiles */}
            <div className="flex flex-col gap-4 lg:col-span-5">
              {/* Completion Rate Gauge Bento */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ y: -2, transition: { duration: 0.2 } }}
                transition={{ duration: 0.4, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              >
                <Card className="rounded-[24px] p-5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-muted">
                        Hiệu suất hoàn tất lịch hẹn
                      </div>
                      <div className="tabular-nums font-display text-3xl font-extrabold text-foreground">
                        <AnimatedCounter value={completionPct} suffix="%" />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <HeroChip size="sm" variant="soft" color="success">
                          {completedCount} hoàn tất
                        </HeroChip>
                        <HeroChip
                          size="sm"
                          variant="soft"
                          color={
                            data.summary.cancellationRate > 20
                              ? 'danger'
                              : 'default'
                          }
                        >
                          Hủy {data.summary.cancellationRate.toFixed(1)}%
                        </HeroChip>
                        <HeroChip size="sm" variant="soft" color="warning">
                          Vắng {data.summary.noShowRate.toFixed(1)}%
                        </HeroChip>
                      </div>
                    </div>

                    <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
                      <HeroProgressCircle
                        aria-label="Tỷ lệ hoàn tất"
                        value={completionPct}
                        size="lg"
                        color="accent"
                        className="h-20 w-20"
                      >
                        <HeroProgressCircle.Track className="h-20 w-20">
                          <HeroProgressCircle.TrackCircle />
                          <HeroProgressCircle.FillCircle />
                        </HeroProgressCircle.Track>
                      </HeroProgressCircle>
                      <span className="tabular-nums pointer-events-none absolute text-sm font-extrabold text-foreground">
                        {completionPct}%
                      </span>
                    </div>
                  </div>
                </Card>
              </motion.div>

              {/* Bottom 2 Asymmetric Mini Bento Tiles */}
              <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -3, transition: { duration: 0.2 } }}
                  transition={{ duration: 0.4, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full"
                >
                  <Card className="flex h-full flex-col justify-between rounded-[24px] p-5">
                    <div className="flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent/12 text-accent">
                        <Calendar size={20} color="currentColor" variant="Bulk" />
                      </div>
                      <Badge variant="warn">{pendingCount} chờ duyệt</Badge>
                    </div>
                    <div className="mt-4">
                      <div className="text-xs font-semibold text-muted">
                        Tổng lịch hẹn
                      </div>
                      <div className="tabular-nums mt-1 font-display text-3xl font-extrabold text-foreground">
                        <AnimatedCounter value={totalBookings} />
                      </div>
                      <div className="mt-1 text-[11.5px] text-muted">
                        {confirmedCount} lịch đã xác nhận sắp tới
                      </div>
                    </div>
                  </Card>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -3, transition: { duration: 0.2 } }}
                  transition={{ duration: 0.4, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full"
                >
                  <Card className="flex h-full flex-col justify-between rounded-[24px] p-5">
                    <div className="flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                        <TrendUp size={20} color="currentColor" variant="Bulk" />
                      </div>
                      <Badge variant="success">
                        {data.staffPerformance.length} chuyên viên
                      </Badge>
                    </div>
                    <div className="mt-4">
                      <div className="text-xs font-semibold text-muted">
                        Dịch vụ hoạt động
                      </div>
                      <div className="tabular-nums mt-1 font-display text-3xl font-extrabold text-foreground">
                        <AnimatedCounter value={data.topServices.length} />
                      </div>
                      {onNavigate ? (
                        <button
                          type="button"
                          onClick={() => onNavigate('services')}
                          className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-semibold text-accent hover:underline"
                        >
                          <span>Quản lý bảng giá</span>
                          <ArrowRight size={12} color="currentColor" variant="Linear" />
                        </button>
                      ) : (
                        <div className="mt-1 text-[11.5px] text-muted">
                          Top dịch vụ nổi bật
                        </div>
                      )}
                    </div>
                  </Card>
                </motion.div>
              </div>
            </div>
          </div>

          {/* ================================================================
              ROW 2: Vercel/Stripe KPI-Tab Glowing Area + Fresha 7×4 Heatmap
             ================================================================ */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Flagship Interactive KPI-Tab Glowing Spline Chart (Vercel × Stripe × EvilCharts) */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-7"
            >
              <Card className="overflow-hidden rounded-[26px] p-0">
                {/* Vercel-Style Interactive Metric Switcher Strip */}
                <div className="grid grid-cols-3 divide-x divide-border/70 border-b border-border/70">
                  {(
                    [
                      {
                        key: 'completed' as const,
                        label: 'Doanh thu thực thu',
                        value: formatVnd(completedRevenue),
                        dot: '#F08A5D',
                        sub: `${completedCount} đơn hoàn tất`,
                      },
                      {
                        key: 'projected' as const,
                        label: 'Doanh thu dự kiến',
                        value: formatVnd(expectedRevenue),
                        dot: '#10B981',
                        sub: `${confirmedCount + pendingCount} lịch sắp tới`,
                      },
                      {
                        key: 'bookings' as const,
                        label: 'Lưu lượng đặt lịch',
                        value: `${totalBookings} lịch`,
                        dot: '#F59E0B',
                        sub: `TB ${avgActiveSeries > 0 && trendSeries === 'bookings' ? `${avgActiveSeries} lịch/ngày` : `${formatVnd(avgTicket)}/đơn`}`,
                      },
                    ] as const
                  ).map((tab) => {
                    const active = trendSeries === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setTrendSeries(tab.key)}
                        className={cn(
                          'relative flex flex-col items-start px-4 py-4 text-left transition-colors sm:px-5',
                          active
                            ? 'bg-surface-secondary/55'
                            : 'hover:bg-surface-secondary/30',
                        )}
                      >
                        {active ? (
                          <motion.span
                            layoutId="vercel-chart-tab-bar"
                            transition={{
                              type: 'spring',
                              stiffness: 480,
                              damping: 36,
                            }}
                            className="absolute inset-x-0 top-0 h-[2.5px]"
                            style={{ backgroundColor: tab.dot }}
                          />
                        ) : null}
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{
                              backgroundColor: tab.dot,
                              boxShadow: active ? `0 0 10px ${tab.dot}` : 'none',
                            }}
                          />
                          <span className="truncate">{tab.label}</span>
                        </span>
                        <span className="tabular-nums mt-1.5 font-display text-lg font-extrabold text-foreground sm:text-xl">
                          {tab.value}
                        </span>
                        <span className="mt-0.5 hidden text-[11px] text-muted sm:block">
                          {tab.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Plot Canvas with EvilCharts Dot Matrix + Average Benchmark */}
                <div className="relative p-5 sm:p-6">
                  <div className="mb-3 flex items-center justify-between text-xs text-muted">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <TrendUp
                        size={15}
                        color="currentColor"
                        variant="Bulk"
                        className="text-accent"
                      />
                      <span>Biểu đồ biến động theo ngày</span>
                    </span>
                    {avgActiveSeries > 0 ? (
                      <span className="tabular-nums rounded-full border border-border/80 bg-surface-secondary/70 px-2.5 py-0.5 text-[11px] font-semibold text-muted">
                        Trung bình ngày có lịch:{' '}
                        <strong className="text-foreground">
                          {trendSeries === 'bookings'
                            ? `${avgActiveSeries} lịch`
                            : formatVnd(avgActiveSeries)}
                        </strong>
                      </span>
                    ) : null}
                  </div>

                  {dailySeries.length === 0 ? (
                    <div className="flex h-[250px] items-center justify-center text-sm text-muted">
                      Chưa có dữ liệu biến động theo ngày trong kỳ chọn.
                    </div>
                  ) : (
                    <div className="h-[255px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={dailySeries}
                          margin={{ top: 12, right: 12, left: -8, bottom: 0 }}
                        >
                          <defs>
                            <pattern
                              id="evilDotMatrix"
                              width="16"
                              height="16"
                              patternUnits="userSpaceOnUse"
                            >
                              <circle
                                cx="2"
                                cy="2"
                                r="1"
                                fill="currentColor"
                                opacity="0.09"
                              />
                            </pattern>
                            <linearGradient
                              id="gradCompleted"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="#F08A5D"
                                stopOpacity={0.42}
                              />
                              <stop
                                offset="70%"
                                stopColor="#D96838"
                                stopOpacity={0.07}
                              />
                              <stop
                                offset="100%"
                                stopColor="#D96838"
                                stopOpacity={0}
                              />
                            </linearGradient>
                            <linearGradient
                              id="gradProjected"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="#10B981"
                                stopOpacity={0.38}
                              />
                              <stop
                                offset="70%"
                                stopColor="#10B981"
                                stopOpacity={0.06}
                              />
                              <stop
                                offset="100%"
                                stopColor="#10B981"
                                stopOpacity={0}
                              />
                            </linearGradient>
                            <linearGradient
                              id="gradBookings"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="#F59E0B"
                                stopOpacity={0.38}
                              />
                              <stop
                                offset="70%"
                                stopColor="#F59E0B"
                                stopOpacity={0.06}
                              />
                              <stop
                                offset="100%"
                                stopColor="#F59E0B"
                                stopOpacity={0}
                              />
                            </linearGradient>
                            <filter
                              id="splineGlow"
                              x="-10%"
                              y="-20%"
                              width="120%"
                              height="160%"
                            >
                              <feDropShadow
                                dx="0"
                                dy="5"
                                stdDeviation="6"
                                floodColor={
                                  trendSeries === 'completed'
                                    ? '#F08A5D'
                                    : trendSeries === 'projected'
                                      ? '#10B981'
                                      : '#F59E0B'
                                }
                                floodOpacity="0.45"
                              />
                            </filter>
                          </defs>

                          <rect
                            x="0"
                            y="0"
                            width="100%"
                            height="100%"
                            fill="url(#evilDotMatrix)"
                          />

                          <CartesianGrid
                            strokeDasharray="3 6"
                            vertical={false}
                            stroke="currentColor"
                            strokeOpacity={0.06}
                          />

                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 11, fill: 'var(--muted)' }}
                            axisLine={false}
                            tickLine={false}
                            dy={8}
                            minTickGap={14}
                          />
                          <YAxis
                            tick={{ fontSize: 11, fill: 'var(--muted)' }}
                            axisLine={false}
                            tickLine={false}
                            allowDecimals={false}
                            tickFormatter={(v: number) =>
                              trendSeries === 'bookings'
                                ? `${v}`
                                : formatVndCompact(v)
                            }
                          />

                          {avgActiveSeries > 0 ? (
                            <ReferenceLine
                              y={avgActiveSeries}
                              stroke="var(--muted)"
                              strokeDasharray="4 4"
                              strokeOpacity={0.45}
                            />
                          ) : null}

                          <Tooltip
                            cursor={{
                              stroke:
                                trendSeries === 'completed'
                                  ? '#F08A5D'
                                  : trendSeries === 'projected'
                                    ? '#10B981'
                                    : '#F59E0B',
                              strokeWidth: 1.25,
                              strokeDasharray: '4 4',
                              strokeOpacity: 0.65,
                            }}
                            content={<RevenueTrendTooltip mode={trendSeries} />}
                          />

                          <Area
                            type="monotone"
                            dataKey={
                              trendSeries === 'completed'
                                ? 'completedRevenueAmount'
                                : trendSeries === 'projected'
                                  ? 'projectedRevenueAmount'
                                  : 'bookingCount'
                            }
                            stroke={
                              trendSeries === 'completed'
                                ? '#F08A5D'
                                : trendSeries === 'projected'
                                  ? '#10B981'
                                  : '#F59E0B'
                            }
                            strokeWidth={2.75}
                            fill={
                              trendSeries === 'completed'
                                ? 'url(#gradCompleted)'
                                : trendSeries === 'projected'
                                  ? 'url(#gradProjected)'
                                  : 'url(#gradBookings)'
                            }
                            filter="url(#splineGlow)"
                            activeDot={{
                              r: 6,
                              fill:
                                trendSeries === 'completed'
                                  ? '#F08A5D'
                                  : trendSeries === 'projected'
                                    ? '#10B981'
                                    : '#F59E0B',
                              stroke: '#FFFFFF',
                              strokeWidth: 2.5,
                            }}
                            animationDuration={750}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </Card>
            </motion.div>

            {/* Fresha / Linear 2026 Signature 7×4 Copper Peak-Traffic Heatmap Matrix */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-5"
            >
              <Card className="flex h-full flex-col justify-between rounded-[26px] p-6">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-accent/20 bg-accent/12 text-accent">
                        <Clock size={17} color="currentColor" variant="Bulk" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate font-display text-[15px] font-bold leading-snug text-foreground">
                          Giờ vàng cao điểm
                        </h2>
                        <p className="mt-0.5 truncate text-xs text-muted">
                          Mật độ đặt lịch theo ngày &amp; ca phục vụ
                        </p>
                      </div>
                    </div>
                    {peakSlot ? (
                      <HeroChip
                        size="sm"
                        variant="soft"
                        color="accent"
                        className="shrink-0 whitespace-nowrap"
                      >
                        {peakSlot.dayLabel} · {peakSlot.slotLabel}
                      </HeroChip>
                    ) : null}
                  </div>

                  {/* 7-Day × 4-Shift Tactile Copper Heatmap Grid */}
                  <div className="mt-5">
                    {/* Day Headers */}
                    <div className="mb-2 grid grid-cols-[62px_repeat(7,minmax(0,1fr))] gap-2 text-center">
                      <span />
                      {HEATMAP_DAYS.map((d) => {
                        const isPeakDay = peakSlot?.dayOfWeek === d.dayOfWeek;
                        return (
                          <span
                            key={d.dayOfWeek}
                            className={cn(
                              'text-[11px] font-bold tracking-wide',
                              isPeakDay ? 'text-accent' : 'text-muted',
                            )}
                          >
                            {d.short}
                          </span>
                        );
                      })}
                    </div>

                    {/* 4 Shift Rows */}
                    <div className="space-y-2">
                      {HEATMAP_SLOTS.map((slot) => (
                        <div
                          key={slot.slotIndex}
                          className="grid grid-cols-[62px_repeat(7,minmax(0,1fr))] items-center gap-2"
                        >
                          <div className="pr-1 text-right">
                            <div className="text-[11.5px] font-bold leading-tight text-foreground">
                              {slot.label}
                            </div>
                            <div className="mt-0.5 text-[10px] leading-none text-muted">
                              {slot.range}
                            </div>
                          </div>

                          {HEATMAP_DAYS.map((d) => {
                            const key = `${d.dayOfWeek}-${slot.slotIndex}`;
                            const cell = heatmapLookup.get(key);
                            const count = cell?.bookingCount ?? 0;
                            const ratio = count / maxHeatmapCount;
                            const isHovered = hoveredCellKey === key;

                            const levelClass =
                              count === 0
                                ? 'bg-[#1A1817] border-[#292523] text-transparent hover:border-[#3E3734]'
                                : ratio >= 0.85
                                  ? 'bg-gradient-to-br from-[#F79C72] to-[#DE6434] border-[#FFC3A6]/70 text-white shadow-[0_0_16px_-3px_rgba(240,138,93,0.75)]'
                                  : ratio >= 0.55
                                    ? 'bg-[#C85A2E] border-[#F08A5D]/50 text-white'
                                    : ratio >= 0.3
                                      ? 'bg-[#863C1F]/80 border-[#B85028]/45 text-[#FFEFE6]'
                                      : 'bg-[#492517]/75 border-[#7A3B22]/45 text-[#F6D5C4]';

                            return (
                              <motion.button
                                key={key}
                                type="button"
                                whileHover={{ scale: 1.07 }}
                                whileTap={{ scale: 0.96 }}
                                onMouseEnter={() => setHoveredCellKey(key)}
                                onMouseLeave={() => setHoveredCellKey(null)}
                                onFocus={() => setHoveredCellKey(key)}
                                onBlur={() => setHoveredCellKey(null)}
                                aria-label={`${d.full} ${slot.label}: ${count} lịch hẹn`}
                                className={cn(
                                  'tabular-nums mx-auto flex aspect-square w-full max-w-[40px] items-center justify-center rounded-[8px] border text-[12px] font-bold transition-colors',
                                  levelClass,
                                  isHovered &&
                                    'ring-2 ring-accent/90 ring-offset-1 ring-offset-surface',
                                )}
                              >
                                {count > 0 ? count : ''}
                              </motion.button>
                            );
                          })}
                        </div>
                      ))}
                    </div>

                    {/* Intensity Scale Legend */}
                    <div className="mt-4 flex items-center justify-between text-[11px] text-muted">
                      <span>Mật độ đặt lịch</span>
                      <div className="flex items-center gap-1.5">
                        <span>Ít</span>
                        <span className="h-3 w-3 rounded-[3px] border border-[#2D2927] bg-[#1A1817]" />
                        <span className="h-3 w-3 rounded-[3px] bg-[#492517]" />
                        <span className="h-3 w-3 rounded-[3px] bg-[#863C1F]" />
                        <span className="h-3 w-3 rounded-[3px] bg-[#C85A2E]" />
                        <span className="h-3 w-3 rounded-[3px] bg-[#F08A5D] shadow-[0_0_6px_rgba(240,138,93,0.7)]" />
                        <span>Đông</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live Hover / Peak Slot Readout Panel */}
                <div className="mt-4 rounded-[14px] border border-border/70 bg-surface-secondary/45 px-4 py-3">
                  {(() => {
                    const activeCell = hoveredCellKey
                      ? heatmapLookup.get(hoveredCellKey)
                      : peakSlot;
                    if (!activeCell) {
                      return (
                        <span className="text-xs text-muted">
                          Di chuột lên ô để xem chi tiết từng khung giờ
                        </span>
                      );
                    }
                    const dayObj = HEATMAP_DAYS.find(
                      (d) => d.dayOfWeek === activeCell.dayOfWeek,
                    );
                    const slotObj = HEATMAP_SLOTS.find(
                      (s) => s.slotIndex === activeCell.slotIndex,
                    );
                    return (
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
                            <span className="h-2 w-2 shrink-0 rounded-full bg-accent shadow-[0_0_8px_#F08A5D]" />
                            <span className="truncate">
                              {dayObj?.full} · Ca {slotObj?.label.toLowerCase()}
                            </span>
                          </div>
                          <div className="mt-0.5 pl-4 text-[11px] text-muted">
                            Khung giờ {slotObj?.range}
                            {!hoveredCellKey ? ' · Đỉnh cao điểm' : ''}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="tabular-nums whitespace-nowrap text-sm font-bold text-accent">
                            {formatVnd(activeCell.revenueAmount)}
                          </div>
                          <div className="tabular-nums mt-0.5 whitespace-nowrap text-[11px] font-medium text-muted">
                            {activeCell.bookingCount} lịch hẹn
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </Card>
            </motion.div>
          </div>

          {/* ================================================================
              ROW 3: Stripe/Linear-Style Ranked Service Bars + Status Breakdown
             ================================================================ */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Top Services Ranked Comparison Card */}
            <Card className="flex flex-col justify-between rounded-[24px] p-6 lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
                      <Scissor
                        size={18}
                        color="currentColor"
                        variant="Bulk"
                        className="text-accent"
                      />
                      <span>Top dịch vụ đóng góp doanh thu</span>
                    </h2>
                    <p className="mt-0.5 text-xs text-muted">
                      Xếp hạng tỷ trọng theo doanh thu hoặc lượt đặt trong kỳ
                    </p>
                  </div>
                  <SegmentedTabs
                    value={serviceMetric}
                    onChange={setServiceMetric}
                    ariaLabel="Chỉ số xếp hạng dịch vụ"
                    items={[
                      { key: 'revenue', label: 'Doanh thu' },
                      { key: 'bookings', label: 'Lượt đặt' },
                    ]}
                  />
                </div>

                {topServicesChartData.length === 0 ? (
                  <div className="flex h-[220px] items-center justify-center text-sm text-muted">
                    Chưa có dữ liệu dịch vụ hoàn tất trong khoảng thời gian này.
                  </div>
                ) : (() => {
                  const totalMetric = Math.max(
                    topServicesChartData.reduce(
                      (sum, item) =>
                        sum +
                        (serviceMetric === 'revenue'
                          ? item.revenue
                          : item.bookings),
                      0,
                    ),
                    1,
                  );
                  const maxMetric = Math.max(
                    ...topServicesChartData.map((item) =>
                      serviceMetric === 'revenue'
                        ? item.revenue
                        : item.bookings,
                    ),
                    1,
                  );

                  return (
                    <div className="mt-5 space-y-3">
                      {topServicesChartData.map((svc, idx) => {
                        const val =
                          serviceMetric === 'revenue'
                            ? svc.revenue
                            : svc.bookings;
                        const barWidth = Math.max(
                          Math.round((val / maxMetric) * 100),
                          6,
                        );
                        const sharePct = Math.round((val / totalMetric) * 100);
                        const isLead = idx === 0;

                        return (
                          <motion.div
                            key={svc.fullName}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: 0.35,
                              delay: idx * 0.06,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className="group rounded-2xl border border-border/70 bg-surface-secondary/40 p-3.5 transition-colors hover:border-accent/35 hover:bg-surface-secondary/75"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className={cn(
                                    'tabular-nums flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold',
                                    isLead
                                      ? 'bg-accent text-accent-foreground'
                                      : 'bg-surface text-muted ring-1 ring-border',
                                  )}
                                >
                                  {idx + 1}
                                </span>
                                <span className="truncate text-sm font-semibold text-foreground">
                                  {svc.fullName}
                                </span>
                              </div>

                              <div className="tabular-nums flex shrink-0 items-center gap-2">
                                <span className="text-sm font-bold text-foreground">
                                  {serviceMetric === 'revenue'
                                    ? formatVnd(svc.revenue)
                                    : `${svc.bookings} lượt`}
                                </span>
                                <span className="hidden text-[11px] font-medium text-muted sm:inline">
                                  {serviceMetric === 'revenue'
                                    ? `· ${svc.bookings} lượt`
                                    : `· ${formatVnd(svc.revenue)}`}
                                </span>
                                <span
                                  className={cn(
                                    'rounded-md px-1.5 py-0.5 text-[11px] font-bold',
                                    isLead
                                      ? 'bg-accent/15 text-accent'
                                      : 'bg-surface text-muted',
                                  )}
                                >
                                  {sharePct}%
                                </span>
                              </div>
                            </div>

                            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-surface">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${barWidth}%` }}
                                transition={{
                                  duration: 0.6,
                                  delay: 0.08 + idx * 0.06,
                                  ease: [0.22, 1, 0.36, 1],
                                }}
                                className="h-full rounded-full"
                                style={{
                                  background: isLead
                                    ? 'linear-gradient(90deg, #C45732 0%, #F08A5D 100%)'
                                    : idx === 1
                                      ? 'linear-gradient(90deg, rgba(217,104,56,0.72) 0%, rgba(240,138,93,0.92) 100%)'
                                      : 'linear-gradient(90deg, rgba(217,104,56,0.48) 0%, rgba(240,138,93,0.72) 100%)',
                                }}
                              />
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {topServicesChartData.length > 0 ? (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-separator/80 pt-3.5 text-xs">
                  <span className="text-muted">
                    Tổng giá trị nhóm Top {topServicesChartData.length} dịch vụ
                  </span>
                  <span className="tabular-nums font-bold text-foreground">
                    {formatVnd(
                      topServicesChartData.reduce(
                        (s, item) => s + item.revenue,
                        0,
                      ),
                    )}{' '}
                    <span className="font-medium text-muted">
                      (
                      {topServicesChartData.reduce(
                        (s, item) => s + item.bookings,
                        0,
                      )}{' '}
                      lượt đặt)
                    </span>
                  </span>
                </div>
              ) : null}
            </Card>

            {/* Proportional Horizontal Stacked Breakdown */}
            <Card className="flex flex-col justify-between rounded-[24px] p-6 lg:col-span-5">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-foreground">
                      Phân bổ trạng thái lịch hẹn
                    </h2>
                    <p className="mt-0.5 text-xs text-muted">
                      Tỷ trọng chi tiết trên tổng {totalBookings} lịch hẹn
                    </p>
                  </div>
                  <Badge variant="brand" className="tabular-nums">
                    {totalBookings} lịch
                  </Badge>
                </div>

                {statusChartData.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center py-14 text-sm text-muted">
                    Chưa có lịch hẹn nào trong kỳ chọn
                  </div>
                ) : (
                  <div className="mt-5 space-y-4">
                    {/* Multi-Segment Proportional Stacked Bar */}
                    <div className="flex h-3 w-full gap-1 overflow-hidden rounded-full bg-surface-secondary p-0.5">
                      {statusChartData.map((item, idx) => {
                        const pct =
                          totalBookings > 0
                            ? (item.value / totalBookings) * 100
                            : 0;
                        return (
                          <motion.div
                            key={item.name}
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            transition={{
                              duration: 0.55,
                              delay: idx * 0.06,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            title={`${item.name}: ${item.value} (${Math.round(pct)}%)`}
                            className="h-full origin-left rounded-full"
                            style={{
                              width: `${Math.max(pct, 4)}%`,
                              backgroundColor: item.color,
                            }}
                          />
                        );
                      })}
                    </div>

                    {/* Detailed Status Breakdown Cards */}
                    <div className="space-y-3">
                      {statusChartData.map((item) => {
                        const pct =
                          totalBookings > 0
                            ? Math.round((item.value / totalBookings) * 100)
                            : 0;
                        return (
                          <div
                            key={item.name}
                            className="rounded-2xl border border-border/70 bg-surface-secondary/40 p-3.5 transition-colors hover:bg-surface-secondary/75"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-2">
                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: item.color }}
                                />
                                <span className="text-sm font-semibold text-foreground">
                                  {item.name}
                                </span>
                              </div>
                              <div className="tabular-nums flex items-center gap-2">
                                <span className="text-sm font-bold text-foreground">
                                  {item.value} lịch
                                </span>
                                <span className="rounded-md bg-surface px-1.5 py-0.5 text-[11px] font-bold text-muted">
                                  {pct}%
                                </span>
                              </div>
                            </div>
                            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-surface">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${pct}%` }}
                                transition={{
                                  duration: 0.55,
                                  ease: [0.22, 1, 0.36, 1],
                                }}
                                className="h-full rounded-full"
                                style={{ backgroundColor: item.color }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-separator/80 pt-3.5 text-xs">
                <span className="text-muted">Tỷ lệ hủy &amp; vắng mặt</span>
                <span className="tabular-nums font-bold text-foreground">
                  {(
                    data.summary.cancellationRate + data.summary.noShowRate
                  ).toFixed(1)}
                  %
                </span>
              </div>
            </Card>
          </div>

          {/* ================================================================
              ROW 3: Stylist Performance Podium & Leaderboard
             ================================================================ */}
          <Card className="overflow-hidden rounded-[24px]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 px-6 py-4">
              <div>
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
                  <People
                    size={18}
                    color="currentColor"
                    variant="Bulk"
                    className="text-accent"
                  />
                  <span>Bảng xếp hạng hiệu suất chuyên viên</span>
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Tỷ trọng đóng góp doanh thu &amp; số lịch hoàn tất của từng thợ
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 rounded-xl border border-border bg-surface-secondary/55 px-2.5 py-1 text-xs">
                  <span className="text-muted">Hoa hồng thợ:</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={commissionPct}
                    onChange={(e) =>
                      handleCommissionChange(Number(e.target.value))
                    }
                    aria-label="Phần trăm hoa hồng thợ"
                    className="tabular-nums w-11 rounded-md border border-border bg-surface px-1.5 py-0.5 text-center font-bold text-accent outline-none focus:border-accent"
                  />
                  <span className="font-bold text-muted">%</span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={data.staffPerformance.length === 0}
                  onPress={() => {
                    const totalCompleted = data.staffPerformance.reduce(
                      (s, r) => s + r.completedBookings,
                      0,
                    );
                    const totalAll = data.staffPerformance.reduce(
                      (s, r) => s + r.totalBookings,
                      0,
                    );
                    const totalRev = data.staffPerformance.reduce(
                      (s, r) => s + r.completedRevenueAmount,
                      0,
                    );
                    const totalComm = data.staffPerformance.reduce(
                      (s, r) =>
                        s +
                        Math.round(
                          (r.completedRevenueAmount * commissionPct) / 100,
                        ),
                      0,
                    );
                    const bizName =
                      businessQuery.data?.name ?? 'Bookly Salon & Barber';
                    exportStyledExcel({
                      filename: `bookly-bang-luong-hoa-hong-${new Date().toISOString().slice(0, 10)}.xlsx`,
                      sheetName: 'Hoa hong chuyen vien',
                      title: `BẢNG TÍNH HOA HỒNG CHUYÊN VIÊN — ${bizName.toUpperCase()}`,
                      subtitle: `Mức hoa hồng: ${commissionPct}% · Kỳ báo cáo: ${from && to ? `${from} → ${to}` : 'Toàn thời gian'} · Xuất lúc ${new Date().toLocaleString('vi-VN')}`,
                      columns: [
                        { header: 'STT', type: 'center', minWidth: 8 },
                        { header: 'Chuyên viên', type: 'text', minWidth: 24 },
                        { header: 'Lịch hoàn tất', type: 'number', minWidth: 16 },
                        { header: 'Tổng lịch nhận', type: 'number', minWidth: 16 },
                        {
                          header: 'Doanh thu thực thu',
                          type: 'currency',
                          minWidth: 22,
                        },
                        {
                          header: 'Tỷ lệ hoa hồng',
                          type: 'percent',
                          minWidth: 16,
                        },
                        {
                          header: 'Hoa hồng thực nhận',
                          type: 'currency',
                          minWidth: 22,
                        },
                      ],
                      rows: data.staffPerformance.map((r, idx) => [
                        idx + 1,
                        r.displayName,
                        r.completedBookings,
                        r.totalBookings,
                        r.completedRevenueAmount,
                        commissionPct,
                        Math.round(
                          (r.completedRevenueAmount * commissionPct) / 100,
                        ),
                      ]),
                      summaryRow: [
                        '',
                        `TỔNG CỘNG (${data.staffPerformance.length} chuyên viên)`,
                        totalCompleted,
                        totalAll,
                        totalRev,
                        `${commissionPct}%`,
                        totalComm,
                      ],
                    });
                    toast.success('Đã xuất file Excel bảng tính hoa hồng (.xlsx)');
                  }}
                >
                  Xuất Excel lương
                </Button>
                {onNavigate ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onPress={() => onNavigate('staff')}
                  >
                    <span>Quản lý đội ngũ</span>
                    <ArrowRight size={14} color="currentColor" variant="Linear" />
                  </Button>
                ) : null}
              </div>
            </div>

            {data.staffPerformance.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted">
                Chưa có dữ liệu hiệu suất nhân viên trong kỳ này.
              </div>
            ) : (
              <div className="divide-y divide-border/70">
                {data.staffPerformance.map((row, idx) => {
                  const sharePct = Math.round(
                    (row.completedRevenueAmount / staffTotalRevenue) * 100,
                  );
                  const isTop1 = idx === 0;
                  return (
                    <motion.div
                      key={row.staffId}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        duration: 0.3,
                        delay: Math.min(idx * 0.05, 0.3),
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="flex flex-wrap items-center gap-4 px-6 py-4 transition-colors hover:bg-surface-secondary/55"
                    >
                      {/* Rank Medal */}
                      <div
                        className={cn(
                          'tabular-nums flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold',
                          isTop1
                            ? 'bg-accent text-accent-foreground shadow-[0_6px_16px_-6px_rgba(217,104,56,0.75)]'
                            : idx === 1
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                              : idx === 2
                                ? 'bg-stone-500/15 text-stone-600 dark:text-stone-300'
                                : 'bg-surface-secondary text-muted',
                        )}
                      >
                        {isTop1 ? (
                          <Crown1 size={15} color="currentColor" variant="Bold" />
                        ) : (
                          `#${idx + 1}`
                        )}
                      </div>

                      {/* Staff Profile */}
                      <div className="flex min-w-[180px] flex-1 items-center gap-3">
                        <Avatar name={row.displayName} size="md" />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-foreground">
                            {row.displayName}
                          </div>
                          <div className="text-xs text-muted">
                            {row.completedBookings}/{row.totalBookings} lịch hoàn tất
                          </div>
                        </div>
                      </div>

                      {/* Revenue Share Bar */}
                      <div className="w-full min-w-[160px] max-w-[260px] sm:w-56">
                        <HeroProgressBar
                          aria-label={`Tỷ trọng doanh thu ${row.displayName}`}
                          value={sharePct}
                          color={isTop1 ? 'accent' : 'default'}
                          size="sm"
                        >
                          <div className="mb-1 flex items-center justify-between text-[11px]">
                            <span className="text-muted">Đóng góp doanh thu</span>
                            <span className="tabular-nums font-bold text-foreground">
                              {sharePct}%
                            </span>
                          </div>
                          <HeroProgressBar.Track>
                            <HeroProgressBar.Fill />
                          </HeroProgressBar.Track>
                        </HeroProgressBar>
                      </div>

                      {/* Revenue & Commission Figure */}
                      <div className="tabular-nums ml-auto text-right">
                        <div className="font-display text-base font-extrabold text-foreground">
                          {formatVnd(row.completedRevenueAmount)}
                        </div>
                        <div className="text-[11px] font-semibold text-accent">
                          Hoa hồng ({commissionPct}%):{' '}
                          {formatVnd(
                            Math.round(
                              (row.completedRevenueAmount * commissionPct) /
                                100,
                            ),
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-secondary/40 px-6 py-3.5 text-xs">
                  <span className="font-semibold text-muted">
                    Tổng quỹ hoa hồng ước tính ({commissionPct}% trên{' '}
                    {formatVnd(
                      data.staffPerformance.reduce(
                        (s, r) => s + r.completedRevenueAmount,
                        0,
                      ),
                    )}
                    )
                  </span>
                  <span className="tabular-nums font-display text-sm font-extrabold text-accent">
                    {formatVnd(
                      Math.round(
                        (data.staffPerformance.reduce(
                          (s, r) => s + r.completedRevenueAmount,
                          0,
                        ) *
                          commissionPct) /
                          100,
                      ),
                    )}
                  </span>
                </div>
              </div>
            )}
          </Card>
        </>
      ) : null}
    </div>
  );
}
