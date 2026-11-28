import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  BellRinging,
  CalendarCheck,
  Check,
  Checks,
  Clock,
  XCircle,
} from '@phosphor-icons/react';
import { NotificationType } from '@bookly/shared-types';
import { toast } from 'sonner';
import { Badge, Button, Card, Skeleton } from '../../components/ui/primitives';
import { cn } from '../../lib/utils';
import { adminApi } from '../../shared/api/adminApi';

function notifIcon(type: NotificationType) {
  switch (type) {
    case NotificationType.BOOKING_CANCELLED:
    case NotificationType.BOOKING_REJECTED:
      return <XCircle size={20} weight="duotone" className="text-rose-600" />;
    case NotificationType.BOOKING_CONFIRMED:
      return (
        <CalendarCheck size={20} weight="duotone" className="text-emerald-600" />
      );
    default:
      return (
        <BellRinging size={20} weight="duotone" className="text-atelier-brand" />
      );
  }
}

export function NotificationsPage() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['admin-notifications'],
    queryFn: () => adminApi.listNotifications(),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => adminApi.markNotificationRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
    },
  });

  const markAll = useMutation({
    mutationFn: () => adminApi.markAllNotificationsRead(),
    onSuccess: (res) => {
      toast.success(`Đã đánh dấu ${res.updatedCount} thông báo là đã đọc`);
      void queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
    },
  });

  const unread = query.data?.meta.unreadCount ?? 0;
  const items = query.data?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
            ACTIVITY STREAM
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-atelier-text">
            Trung tâm Thông báo
          </h1>
          <p className="mt-1 text-sm text-atelier-muted">
            {unread > 0
              ? `Bạn có ${unread} thông báo mới chưa đọc`
              : 'Mọi thông báo đều đã được cập nhật'}
          </p>
        </div>
        {unread > 0 ? (
          <Button
            variant="secondary"
            onClick={() => markAll.mutate()}
            disabled={markAll.isPending}
          >
            <Checks size={16} weight="bold" />
            Đánh dấu tất cả đã đọc
          </Button>
        ) : null}
      </div>

      <Card className="overflow-hidden">
        {query.isLoading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-atelier-brand-soft text-atelier-brand">
              <Bell size={24} weight="duotone" />
            </div>
            <strong className="text-base">Hộp thư thông báo trống</strong>
            <p className="text-xs text-atelier-muted">
              Các sự kiện đặt lịch, xác nhận, đổi giờ hoặc hủy lịch sẽ xuất hiện tại đây.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-atelier-border">
            {items.map((n) => {
              const isUnread = !n.readAt;
              return (
                <div
                  key={n.id}
                  className={cn(
                    'flex items-center justify-between gap-4 px-6 py-4 transition-colors',
                    isUnread ? 'bg-atelier-brand-soft/45' : 'bg-atelier-surface',
                  )}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                        isUnread
                          ? 'bg-atelier-brand-soft'
                          : 'bg-atelier-subtle',
                      )}
                    >
                      {notifIcon(n.type)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 text-sm font-bold text-atelier-text">
                        {n.title}
                        {isUnread ? (
                          <span className="h-2 w-2 rounded-full bg-atelier-brand" />
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-atelier-muted">
                        {n.body}
                      </p>
                      <div className="mt-1.5 flex items-center gap-1 text-[11px] text-atelier-muted">
                        <Clock size={12} />
                        {new Date(n.createdAt).toLocaleString('vi-VN')}
                      </div>
                    </div>
                  </div>
                  {isUnread ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => markRead.mutate(n.id)}
                    >
                      <Check size={14} weight="bold" />
                      Đã đọc
                    </Button>
                  ) : (
                    <Badge variant="muted">Đã đọc</Badge>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
