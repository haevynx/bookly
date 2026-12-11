import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarTick,
  Clock,
  CloseCircle,
  Notification,
  NotificationBing,
  TickCircle,
} from '../../components/ui/Icons';
import { NotificationType } from '@bookly/shared-types';
import { toast } from 'sonner';
import { PaginationBar } from '../../components/ui/PaginationBar';
import {
  Badge,
  Button,
  Card,
  SearchInput,
  SegmentedTabs,
  Skeleton,
} from '../../components/ui/primitives';
import { cn } from '../../lib/utils';
import { adminApi } from '../../shared/api/adminApi';

function notifIcon(type: NotificationType) {
  switch (type) {
    case NotificationType.BOOKING_CANCELLED:
    case NotificationType.BOOKING_REJECTED:
      return (
        <CloseCircle
          size={20}
          color="currentColor"
          variant="Bulk"
          className="text-rose-600"
        />
      );
    case NotificationType.BOOKING_CONFIRMED:
      return (
        <CalendarTick
          size={20}
          color="currentColor"
          variant="Bulk"
          className="text-emerald-600"
        />
      );
    default:
      return (
        <NotificationBing
          size={20}
          color="currentColor"
          variant="Bulk"
          className="text-atelier-brand"
        />
      );
  }
}

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const [filterMode, setFilterMode] = useState<'all' | 'unread'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  const query = useQuery({
    queryKey: ['admin-notifications', filterMode, page],
    queryFn: () =>
      adminApi.listNotifications({
        page,
        limit: PAGE_SIZE,
        unreadOnly: filterMode === 'unread',
      }),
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
  const rawItems = query.data?.data ?? [];
  const items = search.trim()
    ? rawItems.filter((n) =>
        `${n.title} ${n.body}`
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
      )
    : rawItems;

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
            <TickCircle size={16} color="currentColor" variant="Bold" />
            Đánh dấu tất cả đã đọc
          </Button>
        ) : null}
      </div>

      <Card className="flex-row flex-wrap items-center justify-between gap-3 p-3.5">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Tìm trong thông báo..."
          className="w-full sm:w-[260px]"
        />
        <SegmentedTabs
          value={filterMode}
          onChange={(val) => {
            setFilterMode(val);
            setPage(1);
          }}
          ariaLabel="Lọc thông báo"
          items={[
            { key: 'all', label: 'Tất cả' },
            { key: 'unread', label: `Chưa đọc (${unread})` },
          ]}
        />
      </Card>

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
              <Notification size={24} color="currentColor" variant="Bulk" />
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
                        <Clock size={12} color="currentColor" variant="Linear" />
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
                      <TickCircle size={14} color="currentColor" variant="Linear" />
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
        <PaginationBar
          page={query.data?.meta.page ?? page}
          totalPages={query.data?.meta.totalPages ?? 1}
          total={query.data?.meta.total ?? items.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          itemLabel="thông báo"
        />
      </Card>
    </div>
  );
}
