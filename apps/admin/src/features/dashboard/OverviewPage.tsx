import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  CalendarDots,
  ChartBar,
  ChartPieSlice,
  CurrencyCircleDollar,
  Scissors,
  Storefront,
  TrendUp,
  UsersThree,
  WarningCircle,
  WarningDiamond,
} from '@phosphor-icons/react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookingStatus } from '@bookly/shared-types';
import { Badge, Card, Skeleton } from '../../components/ui/primitives';
import { formatVnd, getInitials } from '../../lib/utils';
import { adminApi } from '../../shared/api/adminApi';

const STATUS_SERIES: Array<{
  key: BookingStatus;
  name: string;
  color: string;
}> = [
  { key: BookingStatus.COMPLETED, name: 'Hoàn thành', color: '#10b981' },
  { key: BookingStatus.CONFIRMED, name: 'Đã xác nhận', color: '#2563eb' },
  { key: BookingStatus.IN_PROGRESS, name: 'Đang phục vụ', color: '#d49653' },
  { key: BookingStatus.PENDING, name: 'Chờ duyệt', color: '#f59e0b' },
  { key: BookingStatus.CANCELLED, name: 'Đã hủy', color: '#e11d48' },
  { key: BookingStatus.REJECTED, name: 'Từ chối', color: '#9f1239' },
  { key: BookingStatus.NO_SHOW, name: 'No-show', color: '#78716c' },
];

export function OverviewPage({ businessId }: { businessId: string }) {
  const [branchId, setBranchId] = useState<string>('');
  const [from, setFrom] = useState<string>('');
  const [to, setTo] = useState<string>('');

  const businessQuery = useQuery({
    queryKey: ['admin-business', businessId],
    queryFn: () => adminApi.getBusinessWithBranches(businessId),
  });

  const overviewQuery = useQuery({
    queryKey: ['admin-analytics', businessId, branchId, from, to],
    queryFn: () =>
      adminApi.getAnalyticsOverview(businessId, {
        branchId: branchId || undefined,
        from: from || undefined,
        to: to || undefined,
      }),
  });

  const data = overviewQuery.data;

  const pieData = data
    ? STATUS_SERIES.map((s) => ({
        name: s.name,
        value: data.summary.byStatus[s.key] ?? 0,
        color: s.color,
      })).filter((d) => d.value > 0)
    : [];

  const serviceChartData = (data?.topServices ?? []).map((svc) => ({
    name:
      svc.serviceName.length > 18
        ? `${svc.serviceName.slice(0, 17)}…`
        : svc.serviceName,
    fullName: svc.serviceName,
    revenue: svc.revenueAmount,
    bookings: svc.bookingCount,
  }));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
            REVENUE &amp; OPERATIONS ANALYTICS
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-atelier-text">
            Tổng quan &amp; Doanh thu
          </h1>
          <p className="mt-1 text-sm text-atelier-muted">
            Phân tích hiệu suất chi nhánh, dịch vụ chủ lực và doanh thu theo thời gian thực
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex items-center">
            <Storefront
              size={16}
              className="pointer-events-none absolute left-3 text-atelier-muted"
            />
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              aria-label="Lọc theo chi nhánh"
              className="h-9.5 rounded-xl border border-atelier-border-strong bg-atelier-surface pr-3 pl-9 text-xs font-semibold text-atelier-text outline-none focus:border-atelier-brand"
            >
              <option value="">Tất cả chi nhánh</option>
              {(businessQuery.data?.branches ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            aria-label="Từ ngày"
            className="h-9.5 rounded-xl border border-atelier-border-strong bg-atelier-surface px-3 text-xs font-medium text-atelier-text outline-none focus:border-atelier-brand"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            aria-label="Đến ngày"
            className="h-9.5 rounded-xl border border-atelier-border-strong bg-atelier-surface px-3 text-xs font-medium text-atelier-text outline-none focus:border-atelier-brand"
          />
        </div>
      </div>

      {overviewQuery.isError ? (
        <div className="flex items-center gap-2.5 rounded-2xl border border-rose-500/25 bg-rose-500/10 p-4 text-sm text-rose-600 dark:text-rose-400">
          <WarningCircle size={20} weight="fill" />
          <span>{overviewQuery.error.message}</span>
        </div>
      ) : overviewQuery.isLoading || !data ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} className="space-y-3 p-5">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-8 w-36" />
                <Skeleton className="h-3.5 w-44" />
              </Card>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="p-6 lg:col-span-7">
              <Skeleton className="h-[260px] w-full" />
            </Card>
            <Card className="p-6 lg:col-span-5">
              <Skeleton className="h-[260px] w-full" />
            </Card>
          </div>
        </>
      ) : (
        <>
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: 'Tổng lịch hẹn',
                value: data.summary.totalBookings.toLocaleString('vi-VN'),
                sub: `${data.from} → ${data.to}`,
                icon: CalendarDots,
                accentBg: 'bg-atelier-brand-soft text-atelier-brand',
                valueClass: 'text-atelier-text',
              },
              {
                label: 'Doanh thu hoàn thành',
                value: formatVnd(data.summary.completedRevenueAmount),
                sub: `Đã thu tại quầy: ${formatVnd(data.summary.paidRevenueAmount)}`,
                icon: CurrencyCircleDollar,
                accentBg: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
                valueClass: 'text-emerald-700 dark:text-emerald-400',
              },
              {
                label: 'Doanh thu dự kiến',
                value: formatVnd(data.summary.projectedRevenueAmount),
                sub: 'Lịch đã xác nhận & đang phục vụ',
                icon: TrendUp,
                accentBg: 'bg-blue-500/12 text-blue-600 dark:text-blue-400',
                valueClass: 'text-atelier-brand',
              },
              {
                label: 'Tỷ lệ hủy / No-show',
                value: `${data.summary.cancellationRate}% / ${data.summary.noShowRate}%`,
                sub: `Đang chờ duyệt: ${data.summary.byStatus.PENDING} lịch`,
                icon: WarningDiamond,
                accentBg: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
                valueClass: 'text-atelier-text',
              },
            ].map((kpi, idx) => {
              const Icon = kpi.icon;
              return (
                <motion.div
                  key={kpi.label}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.04, duration: 0.25 }}
                >
                  <Card className="h-full p-5 transition hover:-translate-y-0.5 hover:shadow-md">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold tracking-wider text-atelier-muted uppercase">
                        {kpi.label}
                      </span>
                      <div
                        className={`flex h-9.5 w-9.5 items-center justify-center rounded-xl ${kpi.accentBg}`}
                      >
                        <Icon size={20} weight="duotone" />
                      </div>
                    </div>
                    <div
                      className={`tabular-nums mt-3 text-[26px] font-extrabold tracking-tight ${kpi.valueClass}`}
                    >
                      {kpi.value}
                    </div>
                    <div className="tabular-nums mt-1.5 text-xs text-atelier-muted">
                      {kpi.sub}
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>

          {/* Interactive Recharts Row */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Top Services BarChart */}
            <Card className="p-6 lg:col-span-7">
              <div className="mb-5 flex items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-bold text-atelier-text">
                    <ChartBar
                      size={19}
                      weight="duotone"
                      className="text-atelier-brand"
                    />
                    Doanh thu theo Top Dịch vụ
                  </h3>
                  <p className="mt-0.5 text-xs text-atelier-muted">
                    Tính theo đơn giá snapshot tại thời điểm khách đặt lịch
                  </p>
                </div>
                <Badge variant="brand">Top {serviceChartData.length}</Badge>
              </div>

              {serviceChartData.length === 0 ? (
                <div className="flex h-[260px] flex-col items-center justify-center gap-2 text-sm text-atelier-muted">
                  <Scissors size={28} weight="duotone" className="text-atelier-brand" />
                  <span>Chưa có dữ liệu dịch vụ trong khoảng ngày này</span>
                </div>
              ) : (
                <div className="h-[270px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={serviceChartData}
                      margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
                    >
                      <defs>
                        <linearGradient id="brassBar" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#d49653" stopOpacity={1} />
                          <stop offset="100%" stopColor="#a86420" stopOpacity={0.85} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="var(--border)"
                      />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 12, fill: 'var(--text-muted)' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v: number) =>
                          v >= 1_000_000
                            ? `${(v / 1_000_000).toFixed(1)}M`
                            : `${Math.round(v / 1000)}k`
                        }
                      />
                      <Tooltip
                        cursor={{ fill: 'var(--brand-soft)', opacity: 0.5 }}
                        contentStyle={{
                          background: 'var(--surface)',
                          border: '1px solid var(--border)',
                          borderRadius: 12,
                          fontSize: 12.5,
                          boxShadow: '0 10px 30px rgba(0,0,0,0.12)',
                        }}
                        formatter={(value) => [
                          formatVnd(
                            Number(Array.isArray(value) ? value[0] : (value ?? 0)),
                          ),
                          'Doanh thu',
                        ]}
                      />
                      <Bar
                        dataKey="revenue"
                        fill="url(#brassBar)"
                        radius={[8, 8, 2, 2]}
                        maxBarSize={48}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            {/* Booking Status Donut Chart */}
            <Card className="p-6 lg:col-span-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-bold text-atelier-text">
                    <ChartPieSlice
                      size={19}
                      weight="duotone"
                      className="text-atelier-brand"
                    />
                    Tỷ trọng trạng thái lịch
                  </h3>
                  <p className="mt-0.5 text-xs text-atelier-muted">
                    Tổng quan tỷ lệ hoàn tất và hủy lịch
                  </p>
                </div>
                <Badge variant="muted" className="tabular-nums">
                  {data.summary.totalBookings} lịch
                </Badge>
              </div>

              {pieData.length === 0 ? (
                <div className="flex h-[260px] items-center justify-center text-sm text-atelier-muted">
                  Chưa có lịch hẹn trong khoảng ngày này
                </div>
              ) : (
                <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
                  <div className="relative h-[220px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={58}
                          outerRadius={86}
                          paddingAngle={3}
                          stroke="none"
                        >
                          {pieData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            background: 'var(--surface)',
                            border: '1px solid var(--border)',
                            borderRadius: 12,
                            fontSize: 12,
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="tabular-nums text-2xl font-extrabold text-atelier-text">
                        {data.summary.totalBookings}
                      </span>
                      <span className="text-[11px] font-medium text-atelier-muted">
                        lịch hẹn
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {pieData.map((item) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="flex items-center gap-2 font-medium text-atelier-text">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          {item.name}
                        </span>
                        <span className="tabular-nums font-bold text-atelier-text">
                          {item.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          </div>

          {/* Staff Performance Leaderboard */}
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-atelier-border px-6 py-4">
              <h3 className="flex items-center gap-2 text-base font-bold text-atelier-text">
                <UsersThree
                  size={19}
                  weight="duotone"
                  className="text-atelier-brand"
                />
                Bảng xếp hạng hiệu suất Chuyên viên
              </h3>
              <Badge variant="muted" className="tabular-nums">
                {data.staffPerformance.length} nhân sự
              </Badge>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-atelier-border bg-atelier-bg/70 text-[11px] font-bold tracking-wider text-atelier-muted uppercase">
                  <tr>
                    <th className="px-6 py-3">Chuyên viên</th>
                    <th className="px-4 py-3">Tổng lịch</th>
                    <th className="px-4 py-3">Hoàn thành</th>
                    <th className="px-4 py-3">Đã hủy</th>
                    <th className="px-4 py-3">No-show</th>
                    <th className="px-6 py-3 text-right">Doanh thu hoàn thành</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-atelier-border">
                  {data.staffPerformance.map((stf, index) => (
                    <tr
                      key={stf.staffId}
                      className="transition-colors hover:bg-atelier-bg/50"
                    >
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="tabular-nums w-5 text-xs font-extrabold text-atelier-muted">
                            #{index + 1}
                          </span>
                          <div className="flex h-8.5 w-8.5 items-center justify-center rounded-full border border-atelier-brand/25 bg-atelier-brand-soft text-xs font-bold text-atelier-brand">
                            {getInitials(stf.displayName)}
                          </div>
                          <span className="font-semibold text-atelier-text">
                            {stf.displayName}
                          </span>
                        </div>
                      </td>
                      <td className="tabular-nums px-4 py-3.5">
                        {stf.totalBookings}
                      </td>
                      <td className="tabular-nums px-4 py-3.5">
                        <Badge variant="success">{stf.completedBookings}</Badge>
                      </td>
                      <td className="tabular-nums px-4 py-3.5 text-atelier-muted">
                        {stf.cancelledBookings}
                      </td>
                      <td className="tabular-nums px-4 py-3.5 text-atelier-muted">
                        {stf.noShowBookings}
                      </td>
                      <td className="tabular-nums px-6 py-3.5 text-right font-bold text-atelier-brand">
                        {formatVnd(stf.completedRevenueAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
