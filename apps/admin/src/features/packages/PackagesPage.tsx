import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Add, Gift, People, Shop, Ticket } from '../../components/ui/Icons';
import { toast } from 'sonner';
import { PaginationBar } from '../../components/ui/PaginationBar';
import {
  Badge,
  Button,
  Card,
  CurrencyInput,
  DialogModal,
  Input,
  SearchInput,
  SelectField,
  Skeleton,
  Switch,
} from '../../components/ui/primitives';
import { formatVnd } from '../../lib/utils';
import { adminApi } from '../../shared/api/adminApi';

export function PackagesPage({
  businessId,
  isOwner,
}: {
  businessId: string;
  isOwner: boolean;
}) {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [branchId, setBranchId] = useState('');
  const [totalSessions, setTotalSessions] = useState('5');
  const [priceAmount, setPriceAmount] = useState('590000');
  const [originalPriceAmount, setOriginalPriceAmount] = useState('750000');
  const [validityDays, setValidityDays] = useState('180');
  const [pkgSearch, setPkgSearch] = useState('');
  const [pkgBranchFilter, setPkgBranchFilter] = useState('');
  const [pkgStatusFilter, setPkgStatusFilter] = useState<
    'all' | 'active' | 'inactive'
  >('all');
  const [pkgPage, setPkgPage] = useState(1);

  const businessQuery = useQuery({
    queryKey: ['admin-business', businessId],
    queryFn: () => adminApi.getBusinessWithBranches(businessId),
  });

  const packagesQuery = useQuery({
    queryKey: ['admin-packages', businessId],
    queryFn: () => adminApi.listBusinessPackages(businessId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createServicePackage(businessId, {
        name: name.trim(),
        description: description.trim() || undefined,
        branchId: branchId || undefined,
        totalSessions: Number(totalSessions),
        priceAmount: Number(priceAmount),
        originalPriceAmount: Number(originalPriceAmount),
        validityDays: Number(validityDays) || 180,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['admin-packages', businessId],
      });
      setCreateOpen(false);
      setName('');
      setDescription('');
      setBranchId('');
      toast.success('Đã tạo gói liệu trình mới');
    },
    onError: (err) => toast.error(err.message),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      adminApi.updatePackageStatus(businessId, id, isActive),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['admin-packages', businessId],
      });
      toast.success('Đã cập nhật trạng thái gói');
    },
    onError: (err) => toast.error(err.message),
  });

  const packages = packagesQuery.data ?? [];
  const activeCount = packages.filter((p) => p.isActive).length;
  const totalSold = packages.reduce((sum, p) => sum + p.soldCount, 0);

  const filteredPackages = packages.filter((p) => {
    if (pkgStatusFilter === 'active' && !p.isActive) return false;
    if (pkgStatusFilter === 'inactive' && p.isActive) return false;
    if (pkgBranchFilter && p.branchId !== pkgBranchFilter) return false;
    const q = pkgSearch.trim().toLowerCase();
    if (q && !`${p.name} ${p.description ?? ''}`.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const PKG_PAGE_SIZE = 6;
  const pkgTotalPages = Math.max(
    1,
    Math.ceil(filteredPackages.length / PKG_PAGE_SIZE),
  );
  const safePkgPage = Math.min(pkgPage, pkgTotalPages);
  const pagedPackages = filteredPackages.slice(
    (safePkgPage - 1) * PKG_PAGE_SIZE,
    safePkgPage * PKG_PAGE_SIZE,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
            MULTI-SESSION PACKAGES &amp; RETENTION
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-atelier-text sm:text-3xl">
            Gói liệu trình &amp; Thẻ buổi
          </h1>
          <p className="mt-1 text-sm text-atelier-muted">
            Tạo các gói combo nhiều buổi giúp khách đặt lại thường xuyên và trừ
            buổi tự động trên Mobile
          </p>
        </div>

        {isOwner ? (
          <Button variant="brand" onClick={() => setCreateOpen(true)}>
            <Add size={18} color="currentColor" variant="Linear" />
            <span>Tạo gói mới</span>
          </Button>
        ) : null}
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="flex-row items-center gap-3.5 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-atelier-brand-soft text-atelier-brand">
            <Gift size={20} color="currentColor" variant="Bulk" />
          </div>
          <div>
            <div className="text-xs font-medium text-atelier-muted">
              Gói đang mở bán
            </div>
            <div className="tabular-nums font-display text-2xl font-bold text-atelier-text">
              {activeCount} / {packages.length}
            </div>
          </div>
        </Card>
        <Card className="flex-row items-center gap-3.5 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <People size={20} color="currentColor" variant="Bulk" />
          </div>
          <div>
            <div className="text-xs font-medium text-atelier-muted">
              Tổng khách đã đăng ký gói
            </div>
            <div className="tabular-nums font-display text-2xl font-bold text-atelier-text">
              {totalSold}
            </div>
          </div>
        </Card>
        <Card className="flex-row items-center gap-3.5 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/12 text-blue-600 dark:text-blue-400">
            <Ticket size={20} color="currentColor" variant="Bulk" />
          </div>
          <div>
            <div className="text-xs font-medium text-atelier-muted">
              Đồng bộ đặt lịch
            </div>
            <div className="text-sm font-bold text-atelier-text">
              Trừ &amp; hoàn buổi tự động
            </div>
          </div>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card className="flex-row flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            value={pkgSearch}
            onChange={(val) => {
              setPkgSearch(val);
              setPkgPage(1);
            }}
            placeholder="Tìm tên gói liệu trình..."
            className="w-full sm:w-[220px]"
          />
          <SelectField
            value={pkgBranchFilter}
            onChange={(val) => {
              setPkgBranchFilter(val);
              setPkgPage(1);
            }}
            ariaLabel="Lọc theo chi nhánh"
            icon={<Shop size={14} color="currentColor" variant="Bulk" />}
            options={[
              { value: '', label: 'Tất cả chi nhánh' },
              ...(businessQuery.data?.branches ?? []).map((b) => ({
                value: b.id,
                label: b.name,
              })),
            ]}
            className="w-[210px]"
          />
          <SelectField
            value={pkgStatusFilter}
            onChange={(val) => {
              setPkgStatusFilter(val as 'all' | 'active' | 'inactive');
              setPkgPage(1);
            }}
            ariaLabel="Lọc trạng thái gói"
            options={[
              { value: 'all', label: 'Mọi trạng thái' },
              { value: 'active', label: 'Đang mở bán' },
              { value: 'inactive', label: 'Tạm ngưng' },
            ]}
            className="w-[175px]"
          />
        </div>
        <Badge variant="brand">{filteredPackages.length} gói</Badge>
      </Card>

      {/* Packages Grid */}
      {packagesQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-52 p-5">
              <Skeleton className="h-full w-full" />
            </Card>
          ))}
        </div>
      ) : filteredPackages.length === 0 ? (
        <Card className="p-12 text-center text-sm text-atelier-muted">
          Không có gói liệu trình nào khớp bộ lọc hiện tại.
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {pagedPackages.map((pkg) => {
            const discountPct =
              pkg.originalPriceAmount > pkg.priceAmount
                ? Math.round(
                    ((pkg.originalPriceAmount - pkg.priceAmount) /
                      pkg.originalPriceAmount) *
                      100,
                  )
                : 0;
            return (
              <Card
                key={pkg.id}
                className="flex flex-col justify-between gap-4 p-5 transition-colors hover:border-atelier-brand/40"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="brand">
                        {pkg.totalSessions} buổi · {pkg.validityDays} ngày
                      </Badge>
                      {discountPct > 0 ? (
                        <Badge variant="success">Tiết kiệm {discountPct}%</Badge>
                      ) : null}
                    </div>
                    {isOwner ? (
                      <Switch
                        checked={pkg.isActive}
                        onCheckedChange={(checked) =>
                          toggleMutation.mutate({
                            id: pkg.id,
                            isActive: checked,
                          })
                        }
                        aria-label={`Bật/tắt gói ${pkg.name}`}
                      />
                    ) : (
                      <Badge variant={pkg.isActive ? 'success' : 'muted'}>
                        {pkg.isActive ? 'Đang bán' : 'Tạm ngưng'}
                      </Badge>
                    )}
                  </div>

                  <div>
                    <h3 className="font-display text-base font-bold text-atelier-text">
                      {pkg.name}
                    </h3>
                    {pkg.description ? (
                      <p className="mt-1 text-xs leading-relaxed text-atelier-muted">
                        {pkg.description}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-3 border-t border-atelier-border pt-3.5">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="tabular-nums font-display text-xl font-bold text-atelier-brand">
                        {formatVnd(pkg.priceAmount)}
                      </span>
                      {pkg.originalPriceAmount > pkg.priceAmount ? (
                        <span className="tabular-nums ml-2 text-xs text-atelier-muted line-through">
                          {formatVnd(pkg.originalPriceAmount)}
                        </span>
                      ) : null}
                    </div>
                    <span className="tabular-nums text-xs font-semibold text-atelier-muted">
                      ~{formatVnd(Math.round(pkg.priceAmount / pkg.totalSessions))}
                      /buổi
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-atelier-muted">
                    <span className="flex items-center gap-1">
                      <Shop size={13} color="currentColor" variant="Linear" />
                      {pkg.branchName ?? 'Áp dụng mọi chi nhánh'}
                    </span>
                    <span className="tabular-nums font-semibold text-atelier-text">
                      {pkg.soldCount} lượt đăng ký
                    </span>
                  </div>
                </div>
              </Card>
            );
          })}
          </div>
          <Card className="overflow-hidden">
            <PaginationBar
              page={safePkgPage}
              totalPages={pkgTotalPages}
              total={filteredPackages.length}
              pageSize={PKG_PAGE_SIZE}
              onPageChange={setPkgPage}
              itemLabel="gói liệu trình"
            />
          </Card>
        </div>
      )}

      {/* Create Package Modal */}
      <DialogModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Tạo gói liệu trình / Thẻ buổi mới"
        description="Gói sẽ hiển thị ngay trên trang chi nhánh trong ứng dụng Bookly Mobile."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-atelier-text">
              Tên gói dịch vụ *
            </label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Thẻ 5 lượt Cắt Fade & Gội VIP"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-atelier-text">
              Mô tả ưu đãi
            </label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tiết kiệm 22%, áp dụng cho mọi chuyên viên..."
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-atelier-text">
                Số buổi *
              </label>
              <Input
                type="number"
                min={2}
                max={50}
                required
                value={totalSessions}
                onChange={(e) => setTotalSessions(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-atelier-text">
                Hạn sử dụng (ngày)
              </label>
              <Input
                type="number"
                min={7}
                max={730}
                value={validityDays}
                onChange={(e) => setValidityDays(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-atelier-text">
                Giá ưu đãi (VNĐ) *
              </label>
              <CurrencyInput
                required
                value={priceAmount}
                onChange={setPriceAmount}
                placeholder="590.000"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-atelier-text">
                Giá gốc (VNĐ) *
              </label>
              <CurrencyInput
                required
                value={originalPriceAmount}
                onChange={setOriginalPriceAmount}
                placeholder="750.000"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-atelier-text">
              Phạm vi chi nhánh
            </label>
            <SelectField
              value={branchId}
              onChange={setBranchId}
              ariaLabel="Phạm vi chi nhánh"
              options={[
                { value: '', label: 'Toàn bộ chi nhánh của cửa hàng' },
                ...(businessQuery.data?.branches ?? []).map((b) => ({
                  value: b.id,
                  label: `Chỉ chi nhánh ${b.name}`,
                })),
              ]}
              className="w-full"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button
              type="submit"
              variant="brand"
              disabled={!name.trim() || createMutation.isPending}
            >
              {createMutation.isPending ? 'Đang tạo...' : 'Tạo gói ngay'}
            </Button>
          </div>
        </form>
      </DialogModal>
    </div>
  );
}
