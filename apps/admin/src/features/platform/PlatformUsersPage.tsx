import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Lock,
  People,
  ShieldTick,
  Shop,
  Star1,
  Unlock,
} from '../../components/ui/Icons';
import { BusinessStatus, PlatformRole } from '@bookly/shared-types';
import { toast } from 'sonner';
import { PaginationBar } from '../../components/ui/PaginationBar';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  SearchInput,
  SegmentedTabs,
  SelectField,
  Skeleton,
} from '../../components/ui/primitives';
import { getInitials } from '../../lib/utils';
import { adminApi } from '../../shared/api/adminApi';

export function PlatformUsersPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'businesses' | 'users'>('businesses');
  const [userSearch, setUserSearch] = useState('');
  const [userPage, setUserPage] = useState(1);
  const [bizSearch, setBizSearch] = useState('');
  const [bizStatusFilter, setBizStatusFilter] = useState('');
  const [bizPage, setBizPage] = useState(1);
  const [confirmAction, setConfirmAction] = useState<
    | {
        kind: 'business';
        businessId: string;
        name: string;
        status: BusinessStatus;
      }
    | { kind: 'user'; userId: string; fullName: string; nextActive: boolean }
    | null
  >(null);

  const usersQuery = useQuery({
    queryKey: ['admin-platform-users', userSearch, userPage],
    queryFn: () => adminApi.adminListUsers(userSearch || undefined, userPage, 25),
    enabled: tab === 'users',
  });

  const businessesQuery = useQuery({
    queryKey: ['admin-platform-businesses', bizSearch, bizStatusFilter],
    queryFn: () =>
      adminApi.adminListBusinesses({
        search: bizSearch || undefined,
        status: (bizStatusFilter as BusinessStatus) || undefined,
      }),
    enabled: tab === 'businesses',
  });

  const allBusinesses = businessesQuery.data ?? [];
  const BIZ_PAGE_SIZE = 10;
  const bizTotalPages = Math.max(
    1,
    Math.ceil(allBusinesses.length / BIZ_PAGE_SIZE),
  );
  const safeBizPage = Math.min(bizPage, bizTotalPages);
  const pagedBusinesses = allBusinesses.slice(
    (safeBizPage - 1) * BIZ_PAGE_SIZE,
    safeBizPage * BIZ_PAGE_SIZE,
  );

  const toggleUserMutation = useMutation({
    mutationFn: ({ userId, isActive }: { userId: string; isActive: boolean }) =>
      adminApi.adminUpdateUserStatus(userId, isActive),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({
        queryKey: ['admin-platform-users'],
      });
      toast.success(
        updated.isActive
          ? `Đã mở khóa tài khoản ${updated.fullName}`
          : `Đã tạm khóa tài khoản ${updated.fullName}`,
      );
    },
    onError: (err) => toast.error(err.message),
  });

  const updateBizStatusMutation = useMutation({
    mutationFn: ({
      businessId,
      status,
    }: {
      businessId: string;
      status: BusinessStatus;
    }) => adminApi.adminUpdateBusinessStatus(businessId, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['admin-platform-businesses'],
      });
      toast.success('Đã cập nhật trạng thái cửa hàng');
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
            SYSTEM ADMINISTRATION
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-atelier-text sm:text-3xl">
            Quản trị Nền tảng Bookly
          </h1>
          <p className="mt-1 text-sm text-atelier-muted">
            Kiểm duyệt trạng thái các cửa hàng đối tác và quản lý bảo mật tài
            khoản người dùng toàn hệ thống
          </p>
        </div>

        <SegmentedTabs
          value={tab}
          onChange={setTab}
          ariaLabel="Phân mục quản trị nền tảng"
          items={[
            {
              key: 'businesses',
              label: 'Cửa hàng đối tác',
              icon: <Shop size={14} color="currentColor" variant="Bulk" />,
            },
            {
              key: 'users',
              label: 'Tài khoản người dùng',
              icon: <People size={14} color="currentColor" variant="Bulk" />,
            },
          ]}
        />
      </div>

      {tab === 'businesses' ? (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-atelier-border p-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <SearchInput
                value={bizSearch}
                onChange={(val) => {
                  setBizSearch(val);
                  setBizPage(1);
                }}
                placeholder="Tìm tên cửa hàng, slug, chủ sở hữu..."
                className="w-full sm:w-[270px]"
              />
              <SelectField
                value={bizStatusFilter}
                onChange={(val) => {
                  setBizStatusFilter(val);
                  setBizPage(1);
                }}
                ariaLabel="Lọc trạng thái cửa hàng"
                options={[
                  { value: '', label: 'Mọi trạng thái' },
                  { value: BusinessStatus.ACTIVE, label: 'Đang hoạt động' },
                  { value: BusinessStatus.SUSPENDED, label: 'Tạm khóa' },
                  { value: BusinessStatus.DRAFT, label: 'Bản nháp' },
                ]}
                className="w-[180px]"
              />
            </div>
            <Badge variant="brand">{allBusinesses.length} cửa hàng</Badge>
          </div>

          {businessesQuery.isLoading ? (
            <div className="p-6">
              <Skeleton className="h-48 w-full rounded-xl" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-atelier-border bg-atelier-subtle/50 text-[11.5px] font-semibold text-atelier-muted uppercase">
                    <th className="px-5 py-3">Cửa hàng</th>
                    <th className="px-4 py-3">Chủ sở hữu</th>
                    <th className="px-4 py-3 text-right">Cơ sở / Thợ</th>
                    <th className="px-4 py-3 text-right">Lịch hẹn</th>
                    <th className="px-4 py-3">Đánh giá</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-5 py-3 text-right">Kiểm duyệt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-atelier-border">
                  {pagedBusinesses.map((biz) => (
                    <tr
                      key={biz.id}
                      className="transition-colors hover:bg-atelier-subtle/40"
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-atelier-text">
                          {biz.name}
                        </div>
                        <div className="font-mono text-[11px] text-atelier-muted">
                          /{biz.slug} · {biz.category}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-xs font-semibold text-atelier-text">
                          {biz.owner.fullName}
                        </div>
                        <div className="text-[11px] text-atelier-muted">
                          {biz.owner.email}
                        </div>
                      </td>
                      <td className="tabular-nums px-4 py-3.5 text-right text-xs font-semibold text-atelier-text">
                        {biz.branchesCount} / {biz.staffCount}
                      </td>
                      <td className="tabular-nums px-4 py-3.5 text-right text-xs font-bold text-atelier-text">
                        {biz.bookingsCount}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-atelier-text">
                          <Star1
                            size={13}
                            color="#F59E0B"
                            variant="Bold"
                          />
                          {biz.ratingAvg.toFixed(1)} ({biz.reviewCount})
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant={
                            biz.status === BusinessStatus.ACTIVE
                              ? 'success'
                              : biz.status === BusinessStatus.SUSPENDED
                                ? 'danger'
                                : 'warn'
                          }
                        >
                          {biz.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {biz.status === BusinessStatus.ACTIVE ? (
                          <Button
                            variant="dangerSoft"
                            size="sm"
                            disabled={updateBizStatusMutation.isPending}
                            onClick={() =>
                              setConfirmAction({
                                kind: 'business',
                                businessId: biz.id,
                                name: biz.name,
                                status: BusinessStatus.SUSPENDED,
                              })
                            }
                          >
                            Tạm khóa
                          </Button>
                        ) : (
                          <Button
                            variant="brand"
                            size="sm"
                            disabled={updateBizStatusMutation.isPending}
                            onClick={() =>
                              setConfirmAction({
                                kind: 'business',
                                businessId: biz.id,
                                name: biz.name,
                                status: BusinessStatus.ACTIVE,
                              })
                            }
                          >
                            Kích hoạt
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PaginationBar
            page={safeBizPage}
            totalPages={bizTotalPages}
            total={allBusinesses.length}
            pageSize={BIZ_PAGE_SIZE}
            onPageChange={setBizPage}
            itemLabel="cửa hàng"
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-atelier-border p-4">
            <SearchInput
              value={userSearch}
              onChange={(val) => {
                setUserSearch(val);
                setUserPage(1);
              }}
              placeholder="Tìm theo tên, email, số điện thoại..."
              className="max-w-sm"
            />
            <Badge variant="muted">
              {(usersQuery.data?.data ?? []).length} tài khoản
            </Badge>
          </div>

          {usersQuery.isLoading ? (
            <div className="p-6">
              <Skeleton className="h-48 w-full rounded-xl" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-atelier-border bg-atelier-subtle/50 text-[11.5px] font-semibold text-atelier-muted uppercase">
                    <th className="px-5 py-3">Người dùng</th>
                    <th className="px-4 py-3">Số điện thoại</th>
                    <th className="px-4 py-3">Vai trò</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-5 py-3 text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-atelier-border">
                  {(usersQuery.data?.data ?? []).map((u) => (
                    <tr
                      key={u.id}
                      className="transition-colors hover:bg-atelier-subtle/40"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full bg-atelier-brand-soft text-xs font-bold text-atelier-brand">
                            {getInitials(u.fullName)}
                          </div>
                          <div>
                            <div className="font-bold text-atelier-text">
                              {u.fullName}
                            </div>
                            <div className="text-xs text-atelier-muted">
                              {u.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="tabular-nums px-4 py-3.5 text-xs text-atelier-text">
                        {u.phone ?? '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant={
                            u.platformRole === PlatformRole.SYSTEM_ADMIN
                              ? 'brand'
                              : 'muted'
                          }
                        >
                          {u.platformRole === PlatformRole.SYSTEM_ADMIN ? (
                            <span className="inline-flex items-center gap-1">
                              <ShieldTick
                                size={12}
                                color="currentColor"
                                variant="Bold"
                              />
                              System Admin
                            </span>
                          ) : (
                            'USER'
                          )}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={u.isActive ? 'success' : 'danger'}>
                          {u.isActive ? 'Hoạt động' : 'Đã khóa'}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {u.platformRole !== PlatformRole.SYSTEM_ADMIN ? (
                          <Button
                            variant={u.isActive ? 'dangerSoft' : 'secondary'}
                            size="sm"
                            disabled={toggleUserMutation.isPending}
                            onClick={() =>
                              setConfirmAction({
                                kind: 'user',
                                userId: u.id,
                                fullName: u.fullName,
                                nextActive: !u.isActive,
                              })
                            }
                          >
                            {u.isActive ? (
                              <>
                                <Lock
                                  size={14}
                                  color="currentColor"
                                  variant="Linear"
                                />
                                Khóa
                              </>
                            ) : (
                              <>
                                <Unlock
                                  size={14}
                                  color="currentColor"
                                  variant="Linear"
                                />
                                Mở khóa
                              </>
                            )}
                          </Button>
                        ) : (
                          <span className="text-xs text-atelier-muted">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PaginationBar
            page={usersQuery.data?.meta.page ?? userPage}
            totalPages={usersQuery.data?.meta.totalPages ?? 1}
            total={usersQuery.data?.meta.total ?? (usersQuery.data?.data ?? []).length}
            pageSize={25}
            onPageChange={setUserPage}
            itemLabel="tài khoản"
          />
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
        status={
          confirmAction?.kind === 'business'
            ? confirmAction.status === BusinessStatus.SUSPENDED
              ? 'danger'
              : 'success'
            : confirmAction?.nextActive
              ? 'success'
              : 'danger'
        }
        title={
          confirmAction?.kind === 'business'
            ? confirmAction.status === BusinessStatus.SUSPENDED
              ? `Tạm khóa cửa hàng "${confirmAction.name}"?`
              : `Kích hoạt cửa hàng "${confirmAction.name}"?`
            : confirmAction?.nextActive
              ? `Mở khóa tài khoản ${confirmAction.fullName}?`
              : `Khóa tài khoản ${confirmAction?.fullName ?? ''}?`
        }
        description={
          confirmAction?.kind === 'business'
            ? confirmAction.status === BusinessStatus.SUSPENDED
              ? 'Cửa hàng sẽ ngừng hiển thị trên ứng dụng Bookly Mobile và không thể nhận lịch hẹn mới.'
              : 'Cửa hàng sẽ hiển thị trở lại trên Bookly Mobile và sẵn sàng tiếp nhận đặt lịch.'
            : confirmAction?.nextActive
              ? 'Người dùng này sẽ có thể đăng nhập và sử dụng hệ thống Bookly trở lại.'
              : 'Người dùng sẽ bị vô hiệu hóa phiên đăng nhập và không thể truy cập hệ thống.'
        }
        confirmLabel={
          confirmAction?.kind === 'business'
            ? confirmAction.status === BusinessStatus.SUSPENDED
              ? 'Tạm khóa cửa hàng'
              : 'Kích hoạt ngay'
            : confirmAction?.nextActive
              ? 'Mở khóa tài khoản'
              : 'Khóa tài khoản'
        }
        isLoading={
          updateBizStatusMutation.isPending || toggleUserMutation.isPending
        }
        onConfirm={() => {
          if (!confirmAction) return;
          if (confirmAction.kind === 'business') {
            updateBizStatusMutation.mutate(
              {
                businessId: confirmAction.businessId,
                status: confirmAction.status,
              },
              { onSettled: () => setConfirmAction(null) },
            );
          } else {
            toggleUserMutation.mutate(
              {
                userId: confirmAction.userId,
                isActive: confirmAction.nextActive,
              },
              { onSettled: () => setConfirmAction(null) },
            );
          }
        }}
      />
    </div>
  );
}
