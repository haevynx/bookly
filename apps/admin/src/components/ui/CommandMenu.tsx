import { useEffect } from 'react';
import { Modal } from '@heroui/react';
import { Command } from 'cmdk';
import {
  Building,
  Calendar,
  Chart2,
  Gift,
  Logout,
  MessageText,
  Moon,
  Notification,
  People,
  Scissor,
  Setting2,
  ShieldTick,
  Star1,
  Sun1,
  TicketDiscount,
  User,
} from './Icons';
import { useThemeStore } from '../../shared/store/useThemeStore';

export type AdminTabKey =
  | 'overview'
  | 'bookings'
  | 'chat'
  | 'customers'
  | 'services'
  | 'staff'
  | 'branches'
  | 'packages'
  | 'reviews'
  | 'vouchers'
  | 'notifications'
  | 'settings'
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
    <Modal.Backdrop
      isOpen={open}
      onOpenChange={onOpenChange}
      variant="blur"
      className="z-50"
    >
      <Modal.Container placement="top" size="md" className="pt-[12vh]">
        <Modal.Dialog
          aria-label="Bảng lệnh nhanh"
          className="w-full max-w-lg overflow-hidden rounded-2xl bg-transparent p-0 shadow-none"
        >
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
                    <span>Lịch hẹn &amp; Lịch thợ</span>
                  </Command.Item>
                ) : null}
                {canViewBusiness ? (
                  <Command.Item
                    onSelect={() => runAndClose(() => onSelectTab('chat'))}
                  >
                    <MessageText size={17} color="currentColor" variant="Bulk" />
                    <span>Tin nhắn khách hàng</span>
                  </Command.Item>
                ) : null}
                {canViewBusiness ? (
                  <Command.Item
                    onSelect={() => runAndClose(() => onSelectTab('customers'))}
                  >
                    <User size={17} color="currentColor" variant="Bulk" />
                    <span>Khách hàng CRM &amp; Danh sách chờ</span>
                  </Command.Item>
                ) : null}
                <Command.Item
                  onSelect={() => runAndClose(() => onSelectTab('settings'))}
                >
                  <Setting2 size={17} color="currentColor" variant="Bulk" />
                  <span>Cài đặt Cửa hàng &amp; Tài khoản</span>
                </Command.Item>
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
                    <span>Đội ngũ &amp; Ca làm việc</span>
                  </Command.Item>
                ) : null}
                {canViewOverview ? (
                  <Command.Item
                    onSelect={() => runAndClose(() => onSelectTab('branches'))}
                  >
                    <Building size={17} color="currentColor" variant="Bulk" />
                    <span>Chi nhánh &amp; Giờ mở cửa</span>
                  </Command.Item>
                ) : null}
                {canViewBusiness ? (
                  <Command.Item
                    onSelect={() => runAndClose(() => onSelectTab('packages'))}
                  >
                    <Gift size={17} color="currentColor" variant="Bulk" />
                    <span>Gói liệu trình &amp; Thẻ buổi</span>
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
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
