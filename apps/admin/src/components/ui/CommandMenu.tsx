import { useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Command } from 'cmdk';
import {
  Calendar,
  Chart2,
  Logout,
  Moon,
  Notification,
  People,
  Scissor,
  ShieldTick,
  Star1,
  Sun1,
  TicketDiscount,
} from 'iconsax-reactjs';
import { useThemeStore } from '../../shared/store/useThemeStore';

export type AdminTabKey =
  | 'overview'
  | 'bookings'
  | 'services'
  | 'staff'
  | 'reviews'
  | 'vouchers'
  | 'notifications'
  | 'platformUsers';

export function CommandMenu({
  open,
  onOpenChange,
  canViewOverview,
  canViewBusiness,
  isSystemAdmin,
  onSelectTab,
  onLogout,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canViewOverview: boolean;
  canViewBusiness: boolean;
  isSystemAdmin: boolean;
  onSelectTab: (tab: AdminTabKey) => void;
  onLogout: () => void;
}) {
  const mode = useThemeStore((s) => s.mode);
  const toggleTheme = useThemeStore((s) => s.toggle);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, [open, onOpenChange]);

  const runAndClose = (fn: () => void) => {
    fn();
    onOpenChange(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-label="Bảng lệnh nhanh"
          className="fixed top-[18%] left-1/2 z-50 w-full max-w-lg -translate-x-1/2 px-4 focus:outline-none"
        >
          <Dialog.Title className="sr-only">Tìm nhanh chức năng</Dialog.Title>
          <Command className="shadow-2xl">
            <Command.Input placeholder="Tìm nhanh trang, thao tác hoặc đổi giao diện... (ESC để đóng)" />
            <Command.List>
              <Command.Empty>Không tìm thấy chức năng khớp.</Command.Empty>

              <Command.Group heading="Điều hướng nhanh">
                {canViewOverview ? (
                  <Command.Item
                    onSelect={() => runAndClose(() => onSelectTab('overview'))}
                  >
                    <Chart2 size={17} color="currentColor" variant="Bulk" />
                    <span>Tổng quan &amp; Doanh thu</span>
                  </Command.Item>
                ) : null}
                {canViewBusiness ? (
                  <Command.Item
                    onSelect={() => runAndClose(() => onSelectTab('bookings'))}
                  >
                    <Calendar size={17} color="currentColor" variant="Bulk" />
                    <span>Lịch hẹn &amp; Điều phối</span>
                  </Command.Item>
                ) : null}
                {canViewOverview ? (
                  <Command.Item
                    onSelect={() => runAndClose(() => onSelectTab('services'))}
                  >
                    <Scissor size={17} color="currentColor" variant="Bulk" />
                    <span>Dịch vụ &amp; Bảng giá chi nhánh</span>
                  </Command.Item>
                ) : null}
                {canViewBusiness ? (
                  <Command.Item
                    onSelect={() => runAndClose(() => onSelectTab('staff'))}
                  >
                    <People size={17} color="currentColor" variant="Bulk" />
                    <span>Đội ngũ Nhân viên</span>
                  </Command.Item>
                ) : null}
                {canViewBusiness ? (
                  <Command.Item
                    onSelect={() => runAndClose(() => onSelectTab('reviews'))}
                  >
                    <Star1 size={17} color="currentColor" variant="Bulk" />
                    <span>Đánh giá khách hàng</span>
                  </Command.Item>
                ) : null}
                {canViewBusiness ? (
                  <Command.Item
                    onSelect={() => runAndClose(() => onSelectTab('vouchers'))}
                  >
                    <TicketDiscount size={17} color="currentColor" variant="Bulk" />
                    <span>Voucher &amp; Mã giảm giá</span>
                  </Command.Item>
                ) : null}
                <Command.Item
                  onSelect={() =>
                    runAndClose(() => onSelectTab('notifications'))
                  }
                >
                  <Notification size={17} color="currentColor" variant="Bulk" />
                  <span>Trung tâm Thông báo</span>
                </Command.Item>
                {isSystemAdmin ? (
                  <Command.Item
                    onSelect={() =>
                      runAndClose(() => onSelectTab('platformUsers'))
                    }
                  >
                    <ShieldTick size={17} color="currentColor" variant="Bulk" />
                    <span>Quản trị Người dùng (System Admin)</span>
                  </Command.Item>
                ) : null}
              </Command.Group>

              <Command.Group heading="Giao diện & Hệ thống">
                <Command.Item onSelect={() => runAndClose(toggleTheme)}>
                  {mode === 'dark' ? (
                    <Sun1 size={17} color="currentColor" variant="Bulk" />
                  ) : (
                    <Moon size={17} color="currentColor" variant="Bulk" />
                  )}
                  <span>
                    Chuyển sang giao diện{' '}
                    {mode === 'dark' ? 'Sáng (Light)' : 'Tối (Dark)'}
                  </span>
                </Command.Item>
                <Command.Item onSelect={() => runAndClose(onLogout)}>
                  <Logout size={17} color="currentColor" variant="Bulk" />
                  <span>Đăng xuất khỏi cổng quản trị</span>
                </Command.Item>
              </Command.Group>
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
