import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  Building,
  Calendar,
  Chart2,
  CloseCircle,
  Command as CommandIcon,
  Crown1,
  Gift,
  HamburgerMenu,
  Logout,
  MessageText,
  Moon,
  Notification,
  People,
  Scissor,
  SearchNormal1,
  Setting2,
  ShieldTick,
  Shop,
  SidebarLeft,
  Star1,
  Sun1,
  TicketDiscount,
} from './components/ui/Icons';
import { BusinessMemberRole, PlatformRole } from '@bookly/shared-types';
import { toast } from 'sonner';
import { BooklyLogo } from './components/ui/BooklyLogo';
import {
  CommandMenu,
  type AdminTabKey,
} from './components/ui/CommandMenu';
import {
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  HeroButton,
  HeroChip,
  HeroKbd,
  HeroSpinner,
  SelectField,
  Tooltip,
} from './components/ui/primitives';
import { LoginPage } from './features/auth/LoginPage';
import { getSoundAlertEnabled } from './lib/preferences';

const BookingsPage = lazy(() =>
  import('./features/bookings/BookingsPage').then((m) => ({
    default: m.BookingsPage,
  })),
);
const BranchesPage = lazy(() =>
  import('./features/branches/BranchesPage').then((m) => ({
    default: m.BranchesPage,
  })),
);
const BranchServicesPage = lazy(() =>
  import('./features/catalog/BranchServicesPage').then((m) => ({
    default: m.BranchServicesPage,
  })),
);
const ChatPage = lazy(() =>
  import('./features/chat/ChatPage').then((m) => ({
    default: m.ChatPage,
  })),
);
const CustomersPage = lazy(() =>
  import('./features/customers/CustomersPage').then((m) => ({
    default: m.CustomersPage,
  })),
);
const OverviewPage = lazy(() =>
  import('./features/dashboard/OverviewPage').then((m) => ({
    default: m.OverviewPage,
  })),
);
const NotificationsPage = lazy(() =>
  import('./features/notifications/NotificationsPage').then((m) => ({
    default: m.NotificationsPage,
  })),
);
const PackagesPage = lazy(() =>
  import('./features/packages/PackagesPage').then((m) => ({
    default: m.PackagesPage,
  })),
);
const PlatformUsersPage = lazy(() =>
  import('./features/platform/PlatformUsersPage').then((m) => ({
    default: m.PlatformUsersPage,
  })),
);
const ReviewsPage = lazy(() =>
  import('./features/reviews/ReviewsPage').then((m) => ({
    default: m.ReviewsPage,
  })),
);
const SettingsPage = lazy(() =>
  import('./features/settings/SettingsPage').then((m) => ({
    default: m.SettingsPage,
  })),
);
const StaffPage = lazy(() =>
  import('./features/staff/StaffPage').then((m) => ({
    default: m.StaffPage,
  })),
);
const VouchersPage = lazy(() =>
  import('./features/vouchers/VouchersPage').then((m) => ({
    default: m.VouchersPage,
  })),
);
import { cn } from './lib/utils';
import { adminApi } from './shared/api/adminApi';
import { restoreAdminSession } from './shared/api/httpClient';
import { useAdminAuthStore } from './shared/store/useAdminAuthStore';
import { useThemeStore } from './shared/store/useThemeStore';

function playSoftChime() {
  if (!getSoundAlertEnabled()) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(784, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1046.5, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore autoplay restrictions
  }
}

const TAB_TITLES: Record<AdminTabKey, string> = {
  overview: 'Tổng quan & Doanh thu',
  bookings: 'Lịch hẹn & Lịch thợ',
  chat: 'Tin nhắn khách hàng',
  customers: 'Khách hàng CRM & Danh sách chờ',
  services: 'Dịch vụ & Bảng giá',
  staff: 'Đội ngũ & Ca làm việc',
  branches: 'Chi nhánh & Giờ mở cửa',
  packages: 'Gói liệu trình & Thẻ buổi',
  reviews: 'Đánh giá khách hàng',
  vouchers: 'Voucher & Khuyến mãi',
  notifications: 'Thông báo hệ thống',
  settings: 'Cài đặt Cửa hàng & Tài khoản',
  platformUsers: 'Quản trị Nền tảng',
};

const GROUP_LABELS: Record<'ops' | 'catalog' | 'growth' | 'system', string> = {
  ops: 'Vận hành',
  catalog: 'Cửa hàng & Nhân sự',
  growth: 'Tăng trưởng & Chăm sóc',
  system: 'Hệ thống',
};

interface NavItem {
  key: AdminTabKey;
  label: string;
  icon: typeof Chart2;
  visible: boolean;
  badge?: number;
  group: 'ops' | 'catalog' | 'growth' | 'system';
}

export function App() {
  const queryClient = useQueryClient();
  const bootstrapped = useAdminAuthStore((s) => s.bootstrapped);
  const user = useAdminAuthStore((s) => s.user);
  const refreshToken = useAdminAuthStore((s) => s.refreshToken);
  const selectedBusinessId = useAdminAuthStore((s) => s.selectedBusinessId);
  const setSelectedBusinessId = useAdminAuthStore((s) => s.setSelectedBusinessId);
  const clearSession = useAdminAuthStore((s) => s.clearSession);

  const themeMode = useThemeStore((s) => s.mode);
  const initTheme = useThemeStore((s) => s.init);
  const toggleTheme = useThemeStore((s) => s.toggle);

  const [activeTab, setActiveTab] = useState<AdminTabKey>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  useEffect(() => {
    initTheme();
    void restoreAdminSession();
  }, [initTheme]);

  const memberships = user?.memberships ?? [];
  const activeMembership =
    memberships.find((m) => m.businessId === selectedBusinessId) ??
    memberships[0] ??
    null;
  const activeBusinessId = activeMembership?.businessId ?? null;
  const isOwner = activeMembership?.role === BusinessMemberRole.OWNER;
  const isSystemAdmin = user?.platformRole === PlatformRole.SYSTEM_ADMIN;

  const notificationsQuery = useQuery({
    queryKey: ['admin-notifications-badge', user?.id],
    queryFn: () => adminApi.listNotifications(),
    enabled: Boolean(user),
    refetchInterval: 20_000,
  });

  const chatBadgeQuery = useQuery({
    queryKey: ['admin-chat-badge', activeBusinessId],
    queryFn: () => adminApi.listBusinessConversations(activeBusinessId!),
    enabled: Boolean(user && activeBusinessId),
    refetchInterval: 15_000,
  });

  const unreadNotifs = notificationsQuery.data?.meta.unreadCount ?? 0;
  const unreadChats = chatBadgeQuery.data?.totalUnread ?? 0;

  const prevNotifsRef = useRef<number | null>(null);
  const prevChatsRef = useRef<number | null>(null);

  useEffect(() => {
    if (
      prevNotifsRef.current !== null &&
      unreadNotifs > prevNotifsRef.current
    ) {
      playSoftChime();
      toast.info('Bạn có thông báo lịch hẹn mới', {
        action: {
          label: 'Xem ngay',
          onClick: () => setActiveTab('notifications'),
        },
      });
    }
    prevNotifsRef.current = unreadNotifs;
  }, [unreadNotifs]);

  useEffect(() => {
    if (prevChatsRef.current !== null && unreadChats > prevChatsRef.current) {
      playSoftChime();
      toast.info('Khách hàng vừa gửi tin nhắn mới', {
        action: {
          label: 'Mở hộp thư',
          onClick: () => setActiveTab('chat'),
        },
      });
    }
    prevChatsRef.current = unreadChats;
  }, [unreadChats]);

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
      <div className="bookly-shell-bg flex min-h-screen flex-col items-center justify-center gap-4 text-foreground">
        <BooklyLogo size={54} variant="obsidian" />
        <HeroSpinner size="md" color="accent" />
        <p className="text-sm font-medium text-muted">
          Đang khởi tạo Bookly Workspace...
        </p>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const handleLogout = async () => {
    try {
      if (refreshToken) {
        await adminApi.logout(refreshToken);
      }
    } catch {
      // Ignore network logout error
    } finally {
      clearSession();
      queryClient.clear();
      toast.success('Đã đăng xuất khỏi cổng quản trị');
    }
  };

  const navItems: NavItem[] = [
    {
      key: 'overview',
      label: 'Tổng quan',
      icon: Chart2,
      visible: Boolean(activeBusinessId && isOwner),
      group: 'ops',
    },
    {
      key: 'bookings',
      label: 'Lịch hẹn & Lịch thợ',
      icon: Calendar,
      visible: Boolean(activeBusinessId),
      group: 'ops',
    },
    {
      key: 'chat',
      label: 'Tin nhắn khách',
      icon: MessageText,
      visible: Boolean(activeBusinessId),
      badge: unreadChats > 0 ? unreadChats : undefined,
      group: 'ops',
    },
    {
      key: 'services',
      label: 'Dịch vụ & Giá',
      icon: Scissor,
      visible: Boolean(activeBusinessId && isOwner),
      group: 'catalog',
    },
    {
      key: 'staff',
      label: 'Đội ngũ & Ca làm',
      icon: People,
      visible: Boolean(activeBusinessId),
      group: 'catalog',
    },
    {
      key: 'branches',
      label: 'Chi nhánh & Giờ mở',
      icon: Building,
      visible: Boolean(activeBusinessId && isOwner),
      group: 'catalog',
    },
    {
      key: 'customers',
      label: 'Khách hàng & Chờ',
      icon: Crown1,
      visible: Boolean(activeBusinessId),
      group: 'growth',
    },
    {
      key: 'packages',
      label: 'Gói liệu trình',
      icon: Gift,
      visible: Boolean(activeBusinessId),
      group: 'growth',
    },
    {
      key: 'vouchers',
      label: 'Voucher & Ưu đãi',
      icon: TicketDiscount,
      visible: Boolean(activeBusinessId),
      group: 'growth',
    },
    {
      key: 'reviews',
      label: 'Đánh giá & Ảnh',
      icon: Star1,
      visible: Boolean(activeBusinessId),
      group: 'growth',
    },
    {
      key: 'notifications',
      label: 'Thông báo',
      icon: Notification,
      visible: true,
      badge: unreadNotifs > 0 ? unreadNotifs : undefined,
      group: 'system',
    },
    {
      key: 'settings',
      label: 'Cài đặt & Bảo mật',
      icon: Setting2,
      visible: true,
      group: 'system',
    },
    {
      key: 'platformUsers',
      label: 'Quản trị Nền tảng',
      icon: ShieldTick,
      visible: isSystemAdmin,
      group: 'system',
    },
  ];

  const handleSelectTab = (key: AdminTabKey) => {
    setActiveTab(key);
    setMobileMenuOpen(false);
  };

  const groups: NavItem['group'][] = ['ops', 'catalog', 'growth', 'system'];
  const roleLabel = isSystemAdmin
    ? 'System Admin'
    : activeMembership?.role === BusinessMemberRole.OWNER
      ? 'Chủ cửa hàng'
      : 'Chuyên viên';

  return (
    <MotionConfig reducedMotion="user">
    <div className="bookly-shell-bg flex min-h-screen text-foreground">
      {/* Mobile Drawer Scrim */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      ) : null}

      {/* ====================================================================
          2026 Seamless Adaptive Left Rail (Linear / macOS / HeroUI Pro Style)
         ==================================================================== */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex shrink-0 flex-col bg-[var(--shell-bg)] py-4 transition-all duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:bg-transparent',
          sidebarCollapsed ? 'w-[76px] px-2.5' : 'w-[266px] px-3.5',
          mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full',
        )}
      >
        {/* Brand Identity */}
        <div className="flex items-center justify-between px-1.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <BooklyLogo
              size={38}
              variant="obsidian"
              className="shrink-0"
            />
            {!sidebarCollapsed ? (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-[17px] font-extrabold tracking-tight text-foreground">
                    Bookly
                  </span>
                  <span className="rounded-[6px] bg-accent/14 px-1.5 py-0.5 text-[9.5px] font-bold tracking-wider text-accent uppercase">
                    PRO
                  </span>
                </div>
                <div className="truncate text-[11px] font-medium text-muted">
                  Salon &amp; Barber Studio
                </div>
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1 text-muted hover:text-foreground lg:hidden"
            aria-label="Đóng menu"
          >
            <CloseCircle size={20} color="currentColor" variant="Linear" />
          </button>
        </div>

        {/* Workspace Switcher + Spotlight Search */}
        {!sidebarCollapsed ? (
          <div className="mt-4 space-y-2 px-0.5">
            {memberships.length > 1 ? (
              <SelectField
                value={activeBusinessId ?? ''}
                onChange={(val) => setSelectedBusinessId(val)}
                ariaLabel="Chọn cửa hàng đang quản lý"
                icon={<Shop size={15} color="currentColor" variant="Bulk" />}
                options={memberships.map((m) => ({
                  value: m.businessId,
                  label: m.businessName,
                  description:
                    m.role === BusinessMemberRole.OWNER
                      ? 'Chủ cửa hàng'
                      : 'Chuyên viên',
                }))}
                className="w-full min-w-0"
              />
            ) : activeMembership ? (
              <div className="flex items-center gap-2.5 rounded-2xl border border-border/80 bg-surface/90 px-3 py-2.5 shadow-2xs">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-accent">
                  <Shop size={16} color="currentColor" variant="Bulk" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-foreground">
                    {activeMembership.businessName}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-muted">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    <span>{roleLabel}</span>
                  </div>
                </div>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex h-9 w-full items-center justify-between gap-2 rounded-xl border border-border/70 bg-surface/65 px-3 text-xs font-medium text-muted transition-all hover:border-accent/40 hover:bg-surface hover:text-foreground"
            >
              <span className="inline-flex items-center gap-2">
                <SearchNormal1 size={14} color="currentColor" variant="Linear" />
                <span>Tìm nhanh...</span>
              </span>
              <HeroKbd className="text-[10px]">
                <HeroKbd.Abbr keyValue="command" />
                <HeroKbd.Content>K</HeroKbd.Content>
              </HeroKbd>
            </button>
          </div>
        ) : null}

        {/* Grouped Navigation */}
        <nav className="mt-4 flex-1 space-y-4 overflow-y-auto px-0.5 pb-4">
          {groups.map((group) => {
            const visibleInGroup = navItems.filter(
              (item) => item.visible && item.group === group,
            );
            if (visibleInGroup.length === 0) return null;

            return (
              <div key={group}>
                {!sidebarCollapsed ? (
                  <div className="mb-1.5 px-2.5 text-[10px] font-bold tracking-[0.12em] text-muted/85 uppercase">
                    {GROUP_LABELS[group]}
                  </div>
                ) : null}
                <div
                  className={cn(
                    'flex flex-col gap-1',
                    sidebarCollapsed && 'items-center',
                  )}
                >
                  {visibleInGroup.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.key;
                    const navBtn = (
                      <motion.button
                        key={item.key}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => handleSelectTab(item.key)}
                        className={cn(
                          'group relative flex items-center gap-2.5 rounded-xl text-[13px] font-semibold transition-colors duration-150',
                          sidebarCollapsed
                            ? 'h-10 w-10 justify-center px-0'
                            : 'w-full px-2.5 py-2',
                          active
                            ? 'text-foreground'
                            : 'text-muted hover:bg-surface/60 hover:text-foreground',
                        )}
                      >
                        {active ? (
                          <motion.span
                            layoutId="bookly-nav-active-pill"
                            transition={{
                              type: 'spring',
                              stiffness: 460,
                              damping: 34,
                            }}
                            className="absolute inset-0 rounded-xl bg-surface shadow-[0_2px_12px_-3px_rgba(18,15,12,0.12),0_0_0_1px_var(--border)] dark:bg-surface-secondary dark:shadow-[0_1px_0_rgba(255,255,255,0.06)_inset,0_0_0_1px_var(--border)]"
                          />
                        ) : null}
                        {active && !sidebarCollapsed ? (
                          <motion.span
                            layoutId="bookly-nav-active-bar"
                            transition={{
                              type: 'spring',
                              stiffness: 460,
                              damping: 34,
                            }}
                            className="absolute top-1/2 left-0 z-10 h-4.5 w-1 -translate-y-1/2 rounded-r-full bg-accent"
                          />
                        ) : null}
                        <Icon
                          size={18}
                          color="currentColor"
                          variant={active ? 'Bulk' : 'Linear'}
                          className={cn(
                            'relative z-10 shrink-0 transition-colors',
                            active
                              ? 'text-accent'
                              : 'text-muted group-hover:text-foreground',
                          )}
                        />
                        {!sidebarCollapsed ? (
                          <span className="relative z-10 flex-1 truncate text-left">
                            {item.label}
                          </span>
                        ) : null}
                        {item.badge && !sidebarCollapsed ? (
                          <span
                            className={cn(
                              'tabular-nums relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none',
                              active
                                ? 'bg-accent text-accent-foreground'
                                : 'bg-accent/15 text-accent',
                            )}
                          >
                            {item.badge > 99 ? '99+' : item.badge}
                          </span>
                        ) : null}
                        {item.badge && sidebarCollapsed ? (
                          <span className="absolute top-1.5 right-2 z-10 h-2 w-2 rounded-full bg-accent ring-2 ring-[var(--shell-bg)]" />
                        ) : null}
                      </motion.button>
                    );

                    return sidebarCollapsed ? (
                      <Tooltip
                        key={item.key}
                        content={item.label}
                        triggerClassName="flex w-full justify-center"
                      >
                        {navBtn}
                      </Tooltip>
                    ) : (
                      navBtn
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Bottom Profile Dock */}
        <div className="mt-auto border-t border-separator/80 pt-3">
          {!sidebarCollapsed ? (
            <div className="flex items-center gap-2.5 rounded-2xl border border-border/70 bg-surface/85 p-2 shadow-2xs">
              <Avatar name={user.fullName} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-bold text-foreground">
                  {user.fullName}
                </div>
                <div className="truncate text-[10.5px] font-medium text-muted">
                  {roleLabel}
                </div>
              </div>
              <Tooltip content="Đăng xuất">
                <HeroButton
                  isIconOnly
                  variant="ghost"
                  size="sm"
                  onPress={() => setLogoutConfirmOpen(true)}
                  aria-label="Đăng xuất"
                  className="text-muted hover:text-danger"
                >
                  <Logout size={16} color="currentColor" variant="Linear" />
                </HeroButton>
              </Tooltip>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Tooltip content={`${user.fullName} · ${roleLabel}`}>
                <div>
                  <Avatar name={user.fullName} size="sm" />
                </div>
              </Tooltip>
              <Tooltip content="Đăng xuất">
                <HeroButton
                  isIconOnly
                  variant="ghost"
                  size="sm"
                  onPress={() => setLogoutConfirmOpen(true)}
                  aria-label="Đăng xuất"
                  className="text-muted hover:text-danger"
                >
                  <Logout size={16} color="currentColor" variant="Linear" />
                </HeroButton>
              </Tooltip>
            </div>
          )}
        </div>
      </aside>

      {/* ====================================================================
          2026 Floating Inset Workspace Sheet (Rounded Canvas Container)
         ==================================================================== */}
      <div className="flex min-w-0 flex-1 flex-col p-0 lg:py-2.5 lg:pr-2.5">
        <div className="bookly-workspace-sheet flex min-h-screen flex-1 flex-col overflow-x-clip border-border/70 lg:min-h-[calc(100vh-20px)] lg:rounded-[26px] lg:border">
          {/* Frosted Glass Floating Header */}
          <header className="sticky top-0 z-30 flex h-[64px] items-center justify-between gap-4 border-b border-border/70 bg-background/80 px-4 backdrop-blur-xl sm:px-6 lg:rounded-t-[26px]">
            <div className="flex min-w-0 items-center gap-2.5">
              <HeroButton
                isIconOnly
                variant="secondary"
                size="sm"
                onPress={() => setMobileMenuOpen(true)}
                className="lg:hidden"
                aria-label="Mở menu"
              >
                <HamburgerMenu size={18} color="currentColor" variant="Linear" />
              </HeroButton>
              <Tooltip
                content={sidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
              >
                <HeroButton
                  isIconOnly
                  variant="ghost"
                  size="sm"
                  onPress={() => setSidebarCollapsed((c) => !c)}
                  className="hidden text-muted hover:text-foreground lg:inline-flex"
                  aria-label="Thu gọn thanh bên"
                >
                  <SidebarLeft size={17} color="currentColor" variant="Linear" />
                </HeroButton>
              </Tooltip>

              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-muted">
                  <span className="hidden truncate sm:inline">
                    {activeMembership?.businessName ?? 'Bookly Platform'}
                  </span>
                  <span className="hidden text-border sm:inline">/</span>
                  <span className="truncate font-display text-sm font-bold text-foreground">
                    {TAB_TITLES[activeTab]}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <HeroChip
                size="sm"
                variant="soft"
                color="success"
                className="hidden font-semibold md:inline-flex"
              >
                <span className="inline-flex items-center gap-1.5">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                  <span>Live Sync</span>
                </span>
              </HeroChip>

              {activeBusinessId && activeTab !== 'bookings' ? (
                <HeroButton
                  variant="secondary"
                  size="sm"
                  onPress={() => handleSelectTab('bookings')}
                  className="hidden h-9 gap-1.5 px-3 text-xs font-semibold sm:inline-flex"
                >
                  <Calendar size={15} color="currentColor" variant="Bulk" className="text-accent" />
                  <span>Lịch hôm nay</span>
                </HeroButton>
              ) : null}

              <HeroButton
                isIconOnly
                variant="secondary"
                size="sm"
                onPress={() => setCmdOpen(true)}
                className="sm:hidden"
                aria-label="Tìm nhanh"
              >
                <CommandIcon size={16} color="currentColor" variant="Linear" />
              </HeroButton>

              <Tooltip
                content={
                  themeMode === 'dark'
                    ? 'Chuyển sang giao diện Sáng'
                    : 'Chuyển sang giao diện Tối'
                }
              >
                <HeroButton
                  isIconOnly
                  variant="secondary"
                  size="sm"
                  onPress={toggleTheme}
                  aria-label="Đổi giao diện Sáng/Tối"
                >
                  {themeMode === 'dark' ? (
                    <Sun1 size={17} color="currentColor" variant="Bulk" className="text-amber-400" />
                  ) : (
                    <Moon size={17} color="currentColor" variant="Bulk" />
                  )}
                </HeroButton>
              </Tooltip>

              <Tooltip content="Thông báo hệ thống">
                <div className="relative">
                  <HeroButton
                    isIconOnly
                    variant="secondary"
                    size="sm"
                    onPress={() => handleSelectTab('notifications')}
                    aria-label="Thông báo"
                  >
                    <Notification size={17} color="currentColor" variant="Bulk" />
                  </HeroButton>
                  {unreadNotifs > 0 ? (
                    <span className="pointer-events-none absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground shadow-xs">
                      {unreadNotifs > 9 ? '9+' : unreadNotifs}
                    </span>
                  ) : null}
                </div>
              </Tooltip>
            </div>
          </header>

          {/* Main Workspace Canvas */}
          <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6 lg:p-8">
            {!activeBusinessId && !isSystemAdmin ? (
              <Card className="mx-auto max-w-lg p-8 text-center">
                <h2 className="font-display text-xl font-bold text-foreground">
                  Tài khoản chưa thuộc cửa hàng nào
                </h2>
                <p className="mt-2 text-sm text-muted">
                  Vui lòng đăng nhập bằng tài khoản Chủ cửa hàng, Chuyên viên hoặc
                  System Admin để sử dụng trang quản trị.
                </p>
                <Button
                  variant="brand"
                  className="mt-5"
                  onPress={() => {
                    void handleLogout();
                  }}
                >
                  Đăng xuất &amp; đổi tài khoản
                </Button>
              </Card>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${activeTab}-${activeBusinessId ?? 'platform'}`}
                  initial={{ opacity: 0, y: 12, scale: 0.992 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.996 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Suspense
                    fallback={
                      <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 text-muted">
                        <HeroSpinner size="md" color="accent" />
                        <span className="text-xs font-medium">
                          Đang tải phân hệ...
                        </span>
                      </div>
                    }
                  >
                    {activeTab === 'overview' && activeBusinessId && isOwner ? (
                      <OverviewPage
                        businessId={activeBusinessId}
                        onNavigate={handleSelectTab}
                      />
                    ) : null}
                    {activeTab === 'bookings' && activeBusinessId ? (
                      <BookingsPage businessId={activeBusinessId} />
                    ) : null}
                    {activeTab === 'chat' && activeBusinessId ? (
                      <ChatPage businessId={activeBusinessId} />
                    ) : null}
                    {activeTab === 'customers' && activeBusinessId ? (
                      <CustomersPage
                        businessId={activeBusinessId}
                        isOwner={isOwner}
                      />
                    ) : null}
                    {activeTab === 'services' && activeBusinessId && isOwner ? (
                      <BranchServicesPage businessId={activeBusinessId} />
                    ) : null}
                    {activeTab === 'staff' && activeBusinessId ? (
                      <StaffPage businessId={activeBusinessId} isOwner={isOwner} />
                    ) : null}
                    {activeTab === 'branches' && activeBusinessId && isOwner ? (
                      <BranchesPage businessId={activeBusinessId} />
                    ) : null}
                    {activeTab === 'packages' && activeBusinessId ? (
                      <PackagesPage
                        businessId={activeBusinessId}
                        isOwner={isOwner}
                      />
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
                    {activeTab === 'settings' ? (
                      <SettingsPage
                        businessId={activeBusinessId}
                        isOwner={isOwner}
                      />
                    ) : null}
                    {activeTab === 'platformUsers' && isSystemAdmin ? (
                      <PlatformUsersPage />
                    ) : null}
                  </Suspense>
                </motion.div>
              </AnimatePresence>
            )}
          </main>
        </div>
      </div>

      {/* Global Spotlight Command Menu (⌘K) */}
      <CommandMenu
        open={cmdOpen}
        onOpenChange={setCmdOpen}
        canViewOverview={Boolean(activeBusinessId && isOwner)}
        canViewBusiness={Boolean(activeBusinessId)}
        isSystemAdmin={isSystemAdmin}
        onSelectTab={handleSelectTab}
        onLogout={() => setLogoutConfirmOpen(true)}
      />

      <ConfirmDialog
        open={logoutConfirmOpen}
        onOpenChange={setLogoutConfirmOpen}
        status="warning"
        title="Đăng xuất khỏi cổng quản trị?"
        description="Bạn sẽ cần đăng nhập lại để tiếp tục quản lý lịch hẹn và doanh thu của cửa hàng."
        confirmLabel="Đăng xuất"
        cancelLabel="Ở lại"
        onConfirm={() => {
          setLogoutConfirmOpen(false);
          void handleLogout();
        }}
      />
    </div>
    </MotionConfig>
  );
}
