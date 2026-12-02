import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  CalendarCheck,
  ChartLineUp,
  Command as CommandIcon,
  List,
  Moon,
  Scissors,
  ShieldCheck,
  SignOut,
  Star,
  Storefront,
  Sun,
  Tag,
  UsersThree,
  X,
} from '@phosphor-icons/react';
import { BusinessMemberRole, PlatformRole } from '@bookly/shared-types';
import { toast } from 'sonner';
import {
  CommandMenu,
  type AdminTabKey,
} from './components/ui/CommandMenu';
import { Button, Card } from './components/ui/primitives';
import { LoginPage } from './features/auth/LoginPage';
import { BookingsPage } from './features/bookings/BookingsPage';
import { BranchServicesPage } from './features/catalog/BranchServicesPage';
import { OverviewPage } from './features/dashboard/OverviewPage';
import { NotificationsPage } from './features/notifications/NotificationsPage';
import { PlatformUsersPage } from './features/platform/PlatformUsersPage';
import { ReviewsPage } from './features/reviews/ReviewsPage';
import { StaffPage } from './features/staff/StaffPage';
import { VouchersPage } from './features/vouchers/VouchersPage';
import { cn, getInitials } from './lib/utils';
import { adminApi } from './shared/api/adminApi';
import { restoreAdminSession } from './shared/api/httpClient';
import { useAdminAuthStore } from './shared/store/useAdminAuthStore';
import { useThemeStore } from './shared/store/useThemeStore';

const TAB_TITLES: Record<AdminTabKey, string> = {
  overview: 'Tổng quan & Doanh thu',
  bookings: 'Lịch hẹn & Điều phối',
  services: 'Dịch vụ & Bảng giá',
  staff: 'Đội ngũ Nhân viên',
  reviews: 'Đánh giá khách hàng',
  vouchers: 'Voucher & Khuyến mãi',
  notifications: 'Trung tâm Thông báo',
  platformUsers: 'Quản trị Hệ thống',
};

export function App() {
  const queryClient = useQueryClient();
  const bootstrapped = useAdminAuthStore((s) => s.bootstrapped);
  const user = useAdminAuthStore((s) => s.user);
  const refreshToken = useAdminAuthStore((s) => s.refreshToken);
  const selectedBusinessId = useAdminAuthStore((s) => s.selectedBusinessId);
  const setSelectedBusinessId = useAdminAuthStore(
    (s) => s.setSelectedBusinessId,
  );
  const clearSession = useAdminAuthStore((s) => s.clearSession);

  const themeMode = useThemeStore((s) => s.mode);
  const initTheme = useThemeStore((s) => s.init);
  const toggleTheme = useThemeStore((s) => s.toggle);

  const [activeTab, setActiveTab] = useState<AdminTabKey>('bookings');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  useEffect(() => {
    initTheme();
    void restoreAdminSession();
  }, [initTheme]);

  const myBusinessesQuery = useQuery({
    queryKey: ['admin-my-businesses'],
    queryFn: () => adminApi.listMyBusinesses(),
    enabled: Boolean(user),
  });

  const notifQuery = useQuery({
    queryKey: ['admin-notifications'],
    queryFn: () => adminApi.listNotifications(),
    enabled: Boolean(user),
  });

  const businesses = myBusinessesQuery.data ?? [];
  const activeMembership =
    businesses.find((b) => b.business.id === selectedBusinessId) ??
    businesses[0];
  const activeBusinessId = activeMembership?.business.id ?? null;
  const isOwner = activeMembership?.role === BusinessMemberRole.OWNER;
  const isSystemAdmin = user?.platformRole === PlatformRole.SYSTEM_ADMIN;

  useEffect(() => {
    if (!selectedBusinessId && activeBusinessId) {
      setSelectedBusinessId(activeBusinessId);
    }
  }, [activeBusinessId, selectedBusinessId, setSelectedBusinessId]);

  useEffect(() => {
    if (isSystemAdmin && !activeBusinessId) {
      setActiveTab('platformUsers');
    } else if (isOwner) {
      setActiveTab('overview');
    } else if (activeBusinessId) {
      setActiveTab('bookings');
    }
  }, [isSystemAdmin, isOwner, activeBusinessId]);

  if (!bootstrapped) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-atelier-bg">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-linear-to-br from-amber-500 to-amber-800 font-display text-2xl font-bold text-stone-950 shadow-lg">
          B
        </div>
        <p className="text-sm font-medium text-atelier-muted">
          Đang khởi tạo Bookly Atelier...
        </p>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const unreadCount = notifQuery.data?.meta.unreadCount ?? 0;

  const handleLogout = async () => {
    try {
      if (refreshToken) {
        await adminApi.logout(refreshToken);
      }
    } catch {
      // Ignore logout network error
    } finally {
      clearSession();
      queryClient.clear();
      toast.info('Đã đăng xuất an toàn');
    }
  };

  const navItems: Array<{
    key: AdminTabKey;
    label: string;
    icon: typeof ChartLineUp;
    visible: boolean;
    badge?: number;
  }> = [
    {
      key: 'overview',
      label: 'Tổng quan & Doanh thu',
      icon: ChartLineUp,
      visible: Boolean(activeBusinessId && isOwner),
    },
    {
      key: 'bookings',
      label: 'Lịch hẹn & Điều phối',
      icon: CalendarCheck,
      visible: Boolean(activeBusinessId),
    },
    {
      key: 'services',
      label: 'Dịch vụ chi nhánh',
      icon: Scissors,
      visible: Boolean(activeBusinessId && isOwner),
    },
    {
      key: 'staff',
      label: 'Đội ngũ Nhân viên',
      icon: UsersThree,
      visible: Boolean(activeBusinessId),
    },
    {
      key: 'reviews',
      label: 'Đánh giá khách hàng',
      icon: Star,
      visible: Boolean(activeBusinessId),
    },
    {
      key: 'vouchers',
      label: 'Voucher & Khuyến mãi',
      icon: Tag,
      visible: Boolean(activeBusinessId),
    },
    {
      key: 'notifications',
      label: 'Thông báo',
      icon: Bell,
      visible: true,
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    {
      key: 'platformUsers',
      label: 'Quản trị Hệ thống',
      icon: ShieldCheck,
      visible: isSystemAdmin,
    },
  ];

  const handleSelectTab = (key: AdminTabKey) => {
    setActiveTab(key);
    setMobileMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-atelier-bg text-atelier-text">
      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-40 bg-stone-950/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      ) : null}

      {/* Linear / Boulevard Style Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[264px] shrink-0 flex-col border-r border-white/8 bg-[#121110] px-4 py-5 text-stone-100 transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        {/* Subtle top brass glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-linear-to-b from-amber-500/12 to-transparent"
        />

        <div className="relative flex items-center justify-between px-1">
          <div className="flex items-center gap-3">
            <div className="flex h-9.5 w-9.5 items-center justify-center rounded-xl bg-linear-to-br from-[#e2ab68] to-[#9b5b1d] font-display text-xl font-bold text-stone-950 shadow-[0_4px_14px_rgba(212,150,83,0.35)]">
              B
            </div>
            <div>
              <div className="font-display text-xl font-bold leading-none text-white">
                Bookly
              </div>
              <div className="mt-1 text-[10px] font-bold tracking-[0.16em] text-[#d49653] uppercase">
                Atelier SaaS
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Đóng menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Business Switcher */}
        {businesses.length > 0 ? (
          <div className="relative mt-5 rounded-xl border border-white/10 bg-white/[0.04] p-2.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-stone-400 uppercase">
              <Storefront size={12} weight="duotone" className="text-[#d49653]" />
              Cửa hàng đang quản lý
            </div>
            <select
              value={activeBusinessId ?? ''}
              onChange={(e) => setSelectedBusinessId(e.target.value)}
              aria-label="Chọn cửa hàng"
              className="w-full rounded-lg border border-white/12 bg-stone-900/90 px-2.5 py-1.5 text-xs font-semibold text-white outline-none focus:border-[#d49653]"
            >
              {businesses.map((m) => (
                <option key={m.business.id} value={m.business.id}>
                  {m.business.name} ({m.role})
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {/* Nav List */}
        <div className="relative mt-6 flex flex-1 flex-col gap-1">
          <div className="mb-1 px-2.5 text-[10.5px] font-bold tracking-[0.12em] text-stone-500 uppercase">
            Không gian làm việc
          </div>
          <nav className="flex flex-col gap-1" aria-label="Điều hướng chính">
            {navItems
              .filter((item) => item.visible)
              .map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleSelectTab(item.key)}
                    className={cn(
                      'relative z-10 flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13.5px] font-medium transition-colors',
                      isActive
                        ? 'font-semibold text-white'
                        : 'text-stone-400 hover:bg-white/[0.05] hover:text-stone-100',
                    )}
                  >
                    {isActive ? (
                      <motion.span
                        layoutId="atelier-sidebar-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 -z-10 rounded-xl border border-[#d49653]/35 bg-linear-to-r from-[#d49653]/22 to-[#a86420]/10"
                      />
                    ) : null}
                    <span className="flex items-center gap-2.5">
                      <Icon
                        size={18}
                        weight={isActive ? 'duotone' : 'regular'}
                        className={isActive ? 'text-[#e2ab68]' : 'text-stone-500'}
                      />
                      <span>{item.label}</span>
                    </span>
                    {item.badge ? (
                      <span className="tabular-nums rounded-full bg-rose-600 px-2 py-0.5 text-[10.5px] font-bold text-white">
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
          </nav>
        </div>

        {/* User Footer */}
        <div className="relative mt-4 border-t border-white/8 pt-4">
          <div className="mb-2.5 flex items-center gap-2.5 rounded-xl bg-white/[0.04] p-2">
            <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full border border-[#d49653]/40 bg-[#d49653]/18 text-xs font-bold text-[#e2ab68]">
              {getInitials(user.fullName)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-white">
                {user.fullName}
              </div>
              <div className="truncate text-[11px] text-stone-400">
                {isSystemAdmin
                  ? 'System Admin'
                  : activeMembership?.role === BusinessMemberRole.OWNER
                    ? 'Chủ cửa hàng'
                    : activeMembership?.role === BusinessMemberRole.STAFF
                      ? 'Nhân viên'
                      : 'Khách hàng'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-stone-300 transition hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-white"
          >
            <SignOut size={15} weight="bold" />
            Đăng xuất
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Frosted Top Command Header */}
        <header className="sticky top-0 z-30 flex h-15 items-center justify-between gap-4 border-b border-atelier-border bg-atelier-surface/85 px-4 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu"
            >
              <List size={19} />
            </Button>
            <div className="hidden text-xs font-semibold text-atelier-muted sm:block">
              {activeMembership?.business.name ?? 'Bookly Platform'}
              <span className="mx-2 text-atelier-border-strong">/</span>
              <span className="text-atelier-text">{TAB_TITLES[activeTab]}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Cmd+K Search Trigger */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex h-9 items-center gap-2.5 rounded-xl border border-atelier-border-strong bg-atelier-bg/70 px-3 text-xs font-medium text-atelier-muted transition hover:border-atelier-brand/50 hover:text-atelier-text"
            >
              <CommandIcon size={14} />
              <span className="hidden sm:inline">Tìm nhanh chức năng...</span>
              <kbd className="rounded-md border border-atelier-border bg-atelier-surface px-1.5 py-0.5 text-[10px] font-bold text-atelier-muted">
                ⌘K
              </kbd>
            </button>

            {/* Light/Dark Mode Toggle */}
            <Button
              variant="secondary"
              size="icon"
              onClick={toggleTheme}
              aria-label={
                themeMode === 'dark'
                  ? 'Chuyển sang giao diện Sáng'
                  : 'Chuyển sang giao diện Tối'
              }
            >
              {themeMode === 'dark' ? (
                <Sun size={18} weight="duotone" className="text-amber-400" />
              ) : (
                <Moon size={18} weight="duotone" />
              )}
            </Button>

            {/* Quick Notification Button */}
            <Button
              variant="secondary"
              size="icon"
              className="relative"
              onClick={() => handleSelectTab('notifications')}
              aria-label="Thông báo"
            >
              <Bell size={18} weight={unreadCount > 0 ? 'duotone' : 'regular'} />
              {unreadCount > 0 ? (
                <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              ) : null}
            </Button>
          </div>
        </header>

        {/* Page Container */}
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 lg:px-8 lg:py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeTab}-${activeBusinessId ?? 'none'}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              {activeTab === 'overview' && activeBusinessId && isOwner ? (
                <OverviewPage businessId={activeBusinessId} />
              ) : null}

              {activeTab === 'bookings' && activeBusinessId ? (
                <BookingsPage businessId={activeBusinessId} />
              ) : null}

              {activeTab === 'services' && activeBusinessId && isOwner ? (
                <BranchServicesPage businessId={activeBusinessId} />
              ) : null}

              {activeTab === 'staff' && activeBusinessId ? (
                <StaffPage businessId={activeBusinessId} isOwner={isOwner} />
              ) : null}

              {activeTab === 'reviews' && activeBusinessId ? (
                <ReviewsPage businessId={activeBusinessId} />
              ) : null}

              {activeTab === 'vouchers' && activeBusinessId ? (
                <VouchersPage
                  businessId={activeBusinessId}
                  isOwner={isOwner}
                />
              ) : null}

              {activeTab === 'notifications' ? <NotificationsPage /> : null}

              {activeTab === 'platformUsers' && isSystemAdmin ? (
                <PlatformUsersPage />
              ) : null}

              {!activeBusinessId &&
              !isSystemAdmin &&
              activeTab !== 'notifications' ? (
                <Card className="p-12 text-center">
                  <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-atelier-brand-soft text-atelier-brand">
                    <Storefront size={28} weight="duotone" />
                  </div>
                  <h2 className="text-lg font-bold">
                    Tài khoản chưa thuộc cửa hàng nào
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-atelier-muted">
                    Tài khoản hiện tại là Khách hàng thông thường. Vui lòng đăng
                    nhập bằng tài khoản Owner, Staff hoặc System Admin để truy
                    cập cổng quản trị.
                  </p>
                </Card>
              ) : null}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Cmd+K Command Palette */}
      <CommandMenu
        open={cmdOpen}
        onOpenChange={setCmdOpen}
        canViewOverview={Boolean(activeBusinessId && isOwner)}
        canViewBusiness={Boolean(activeBusinessId)}
        isSystemAdmin={isSystemAdmin}
        onSelectTab={handleSelectTab}
        onLogout={() => void handleLogout()}
      />
    </div>
  );
}
