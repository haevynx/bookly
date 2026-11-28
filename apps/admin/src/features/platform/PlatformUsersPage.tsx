import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle,
  LockSimple,
  LockSimpleOpen,
  MagnifyingGlass,
  ShieldCheck,
  UserCircle,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Card,
  Input,
  Skeleton,
} from '../../components/ui/primitives';
import { adminApi } from '../../shared/api/adminApi';

export function PlatformUsersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  const usersQuery = useQuery({
    queryKey: ['platform-users', search],
    queryFn: () => adminApi.adminListUsers(search || undefined),
  });

  const statusMutation = useMutation({
    mutationFn: (params: {
      userId: string;
      isActive: boolean;
      fullName: string;
    }) => adminApi.adminUpdateUserStatus(params.userId, params.isActive),
    onSuccess: (_data, vars) => {
      toast.success(
        vars.isActive
          ? `Đã mở khóa tài khoản ${vars.fullName}`
          : `Đã khóa tài khoản ${vars.fullName}`,
      );
      void queryClient.invalidateQueries({ queryKey: ['platform-users'] });
    },
    onError: (err) => toast.error(err.message),
  });

  const users = usersQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
            SYSTEM ADMIN CONSOLE
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-atelier-text">
            Quản trị Người dùng
          </h1>
          <p className="mt-1 text-sm text-atelier-muted">
            Tra cứu tài khoản toàn nền tảng và quản lý trạng thái hoạt động
          </p>
        </div>

        <div className="relative">
          <MagnifyingGlass
            size={16}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-atelier-muted"
          />
          <Input
            placeholder="Tìm theo email, họ tên, SĐT..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9.5 w-64 pl-9 text-xs"
          />
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-atelier-border px-6 py-4">
          <h3 className="flex items-center gap-2 text-base font-bold">
            <ShieldCheck
              size={19}
              weight="duotone"
              className="text-atelier-brand"
            />
            Danh sách tài khoản
          </h3>
          <Badge variant="muted" className="tabular-nums">
            {users.length} người dùng
          </Badge>
        </div>

        {usersQuery.isLoading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-atelier-border bg-atelier-bg/70 text-[11px] font-bold tracking-wider text-atelier-muted uppercase">
                <tr>
                  <th className="px-6 py-3">Người dùng</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Vai trò</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-6 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-atelier-border">
                {users.map((u) => (
                  <tr
                    key={u.id}
                    className="transition-colors hover:bg-atelier-bg/50"
                  >
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <UserCircle
                          size={26}
                          weight="duotone"
                          className="text-atelier-muted"
                        />
                        <span className="font-semibold text-atelier-text">
                          {u.fullName}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-atelier-muted">{u.email}</td>
                    <td className="px-4 py-3.5">
                      <Badge
                        variant={
                          u.platformRole === 'SYSTEM_ADMIN' ? 'brand' : 'info'
                        }
                      >
                        {u.platformRole}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={u.isActive ? 'success' : 'danger'}>
                        {u.isActive ? (
                          <>
                            <CheckCircle size={12} weight="fill" />
                            Hoạt động
                          </>
                        ) : (
                          'Đã khóa'
                        )}
                      </Badge>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Button
                        variant={u.isActive ? 'dangerSoft' : 'primary'}
                        size="sm"
                        disabled={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({
                            userId: u.id,
                            isActive: !u.isActive,
                            fullName: u.fullName,
                          })
                        }
                      >
                        {u.isActive ? (
                          <>
                            <LockSimple size={14} weight="bold" />
                            Khóa tài khoản
                          </>
                        ) : (
                          <>
                            <LockSimpleOpen size={14} weight="bold" />
                            Mở khóa
                          </>
                        )}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
