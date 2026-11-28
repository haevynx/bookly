import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  PencilSimple,
  Plus,
  Scissors,
  Storefront,
  Tag,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Card,
  DialogModal,
  Input,
  Skeleton,
  SwitchToggle,
} from '../../components/ui/primitives';
import { formatVnd } from '../../lib/utils';
import {
  adminApi,
  type AdminBaseService,
  type AdminBranchServiceConfig,
} from '../../shared/api/adminApi';

export function BranchServicesPage({ businessId }: { businessId: string }) {
  const queryClient = useQueryClient();
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDuration, setNewDuration] = useState('30');
  const [newPrice, setNewPrice] = useState('120000');

  const [overrideModal, setOverrideModal] = useState<{
    service: AdminBaseService;
    config?: AdminBranchServiceConfig;
  } | null>(null);
  const [overridePriceInput, setOverridePriceInput] = useState('');

  const bizQuery = useQuery({
    queryKey: ['admin-business', businessId],
    queryFn: () => adminApi.getBusinessWithBranches(businessId),
  });

  useEffect(() => {
    const firstBranch = bizQuery.data?.branches?.[0]?.id;
    if (!selectedBranchId && firstBranch) {
      setSelectedBranchId(firstBranch);
    }
  }, [bizQuery.data, selectedBranchId]);

  const baseServicesQuery = useQuery({
    queryKey: ['admin-base-services', businessId],
    queryFn: () => adminApi.listBaseServices(businessId),
  });

  const branchServicesQuery = useQuery({
    queryKey: ['admin-branch-services', businessId, selectedBranchId],
    queryFn: () => adminApi.listBranchServices(businessId, selectedBranchId),
    enabled: Boolean(selectedBranchId),
  });

  const createServiceMutation = useMutation({
    mutationFn: () =>
      adminApi.createBaseService(businessId, {
        name: newName.trim(),
        durationMinutes: Number(newDuration),
        priceAmount: Number(newPrice),
        enableForAllBranches: true,
      }),
    onSuccess: (created) => {
      setNewName('');
      setCreateOpen(false);
      toast.success(`Đã tạo dịch vụ "${created.name}" cho toàn bộ chi nhánh`);
      void queryClient.invalidateQueries({
        queryKey: ['admin-base-services', businessId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['admin-branch-services', businessId],
      });
    },
    onError: (err) => toast.error(err.message),
  });

  const toggleMutation = useMutation({
    mutationFn: (params: {
      serviceId: string;
      isAvailable?: boolean;
      priceOverrideAmount?: number | null;
    }) =>
      adminApi.upsertBranchService(
        businessId,
        selectedBranchId,
        params.serviceId,
        {
          ...(params.isAvailable !== undefined
            ? { isAvailable: params.isAvailable }
            : {}),
          ...(params.priceOverrideAmount !== undefined
            ? { priceOverrideAmount: params.priceOverrideAmount }
            : {}),
        },
      ),
    onSuccess: () => {
      setOverrideModal(null);
      toast.success('Đã cập nhật cấu hình dịch vụ chi nhánh');
      void queryClient.invalidateQueries({
        queryKey: ['admin-branch-services', businessId, selectedBranchId],
      });
    },
    onError: (err) => toast.error(err.message),
  });

  const branchMap = new Map(
    (branchServicesQuery.data ?? []).map((row) => [row.serviceId, row]),
  );

  const selectedBranchName =
    bizQuery.data?.branches.find((b) => b.id === selectedBranchId)?.name ?? '';

  const openPriceModal = (
    service: AdminBaseService,
    config?: AdminBranchServiceConfig,
  ) => {
    setOverridePriceInput(
      config?.priceOverrideAmount != null
        ? String(config.priceOverrideAmount)
        : '',
    );
    setOverrideModal({ service, config });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
            3-TIER PRICING CATALOG
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-atelier-text">
            Dịch vụ theo Chi nhánh
          </h1>
          <p className="mt-1 text-sm text-atelier-muted">
            Bật/tắt dịch vụ và tùy chỉnh đơn giá riêng theo từng cơ sở (
            <code className="rounded bg-atelier-subtle px-1.5 py-0.5 text-xs">
              branch_services
            </code>
            )
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex items-center">
            <Storefront
              size={16}
              className="pointer-events-none absolute left-3 text-atelier-muted"
            />
            <select
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              aria-label="Chọn chi nhánh"
              className="h-9.5 rounded-xl border border-atelier-border-strong bg-atelier-surface pr-3 pl-9 text-xs font-semibold text-atelier-text outline-none focus:border-atelier-brand"
            >
              {(bizQuery.data?.branches ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus size={16} weight="bold" />
            Thêm dịch vụ mới
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-atelier-border px-6 py-4">
          <h3 className="flex items-center gap-2 text-base font-bold">
            <Scissors size={19} weight="duotone" className="text-atelier-brand" />
            Menu chi nhánh {selectedBranchName ? `— ${selectedBranchName}` : ''}
          </h3>
          <Badge variant="brand" className="tabular-nums">
            {(baseServicesQuery.data ?? []).length} dịch vụ
          </Badge>
        </div>

        {baseServicesQuery.isLoading || branchServicesQuery.isLoading ? (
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
                  <th className="px-6 py-3">Dịch vụ</th>
                  <th className="px-4 py-3">Giá gốc</th>
                  <th className="px-4 py-3">Giá riêng chi nhánh</th>
                  <th className="px-4 py-3">Giá khách thấy</th>
                  <th className="px-4 py-3">Mở bán</th>
                  <th className="px-6 py-3 text-right">Cấu hình</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-atelier-border">
                {(baseServicesQuery.data ?? []).map((svc) => {
                  const cfg = branchMap.get(svc.id);
                  const available = cfg?.isAvailable ?? false;
                  const effectivePrice =
                    cfg?.effectivePriceAmount ?? svc.priceAmount;

                  return (
                    <tr
                      key={svc.id}
                      className="transition-colors hover:bg-atelier-bg/50"
                    >
                      <td className="px-6 py-4">
                        <div className="font-bold text-atelier-text">
                          {svc.name}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1 text-xs text-atelier-muted">
                          <Clock size={13} />
                          {svc.durationMinutes} phút
                        </div>
                      </td>
                      <td className="tabular-nums px-4 py-4 text-atelier-muted">
                        {formatVnd(svc.priceAmount)}
                      </td>
                      <td className="tabular-nums px-4 py-4">
                        {cfg?.priceOverrideAmount != null ? (
                          <Badge variant="brand">
                            <Tag size={12} weight="fill" />
                            {formatVnd(cfg.priceOverrideAmount)}
                          </Badge>
                        ) : (
                          <span className="text-xs text-atelier-muted">
                            Theo giá gốc
                          </span>
                        )}
                      </td>
                      <td className="tabular-nums px-4 py-4 font-extrabold text-atelier-text">
                        {formatVnd(effectivePrice)}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2.5">
                          <SwitchToggle
                            checked={available}
                            disabled={toggleMutation.isPending}
                            ariaLabel={`Bật tắt ${svc.name}`}
                            onCheckedChange={(checked) =>
                              toggleMutation.mutate({
                                serviceId: svc.id,
                                isAvailable: checked,
                              })
                            }
                          />
                          <span className="text-xs font-semibold text-atelier-muted">
                            {available ? 'Đang mở' : 'Đang tắt'}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openPriceModal(svc, cfg)}
                        >
                          <PencilSimple size={14} weight="bold" />
                          Đổi giá chi nhánh
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create Service Dialog */}
      <DialogModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Tạo dịch vụ gốc mới"
        description="Dịch vụ mới sẽ được thêm vào danh mục cửa hàng và mở bán tại toàn bộ chi nhánh."
      >
        <div className="space-y-4">
          <div>
            <label
              htmlFor="new-svc-name"
              className="mb-1.5 block text-xs font-bold"
            >
              Tên dịch vụ
            </label>
            <Input
              id="new-svc-name"
              placeholder="VD: Uốn Premlock Cao Cấp"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="new-svc-dur"
                className="mb-1.5 block text-xs font-bold"
              >
                Thời lượng (phút)
              </label>
              <Input
                id="new-svc-dur"
                type="number"
                min={5}
                max={480}
                value={newDuration}
                onChange={(e) => setNewDuration(e.target.value)}
              />
            </div>
            <div>
              <label
                htmlFor="new-svc-price"
                className="mb-1.5 block text-xs font-bold"
              >
                Giá gốc (VND)
              </label>
              <Input
                id="new-svc-price"
                type="number"
                min={0}
                step={10000}
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button
              disabled={!newName.trim() || createServiceMutation.isPending}
              onClick={() => createServiceMutation.mutate()}
            >
              <Plus size={15} weight="bold" />
              {createServiceMutation.isPending ? 'Đang tạo...' : 'Tạo dịch vụ'}
            </Button>
          </div>
        </div>
      </DialogModal>

      {/* Branch Price Override Dialog */}
      <DialogModal
        open={Boolean(overrideModal)}
        onOpenChange={(open) => {
          if (!open) setOverrideModal(null);
        }}
        title={overrideModal ? `Giá riêng: ${overrideModal.service.name}` : ''}
        description={`Chi nhánh ${selectedBranchName} • Giá gốc ${formatVnd(
          overrideModal?.service.priceAmount ?? 0,
        )}`}
      >
        {overrideModal ? (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="override-price"
                className="mb-1.5 block text-xs font-bold"
              >
                Giá ghi đè tại chi nhánh (VND — để trống để dùng giá gốc)
              </label>
              <Input
                id="override-price"
                type="number"
                min={0}
                step={5000}
                placeholder={String(overrideModal.service.priceAmount)}
                value={overridePriceInput}
                onChange={(e) => setOverridePriceInput(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => setOverrideModal(null)}
              >
                Hủy
              </Button>
              <Button
                variant="brand"
                disabled={toggleMutation.isPending}
                onClick={() => {
                  const trimmed = overridePriceInput.trim();
                  const priceOverrideAmount =
                    trimmed === '' ? null : Number(trimmed);
                  if (
                    priceOverrideAmount !== null &&
                    (Number.isNaN(priceOverrideAmount) ||
                      priceOverrideAmount < 0)
                  ) {
                    toast.error('Giá ghi đè phải là số không âm');
                    return;
                  }
                  toggleMutation.mutate({
                    serviceId: overrideModal.service.id,
                    isAvailable: true,
                    priceOverrideAmount,
                  });
                }}
              >
                {toggleMutation.isPending ? 'Đang lưu...' : 'Lưu giá chi nhánh'}
              </Button>
            </div>
          </div>
        ) : null}
      </DialogModal>
    </div>
  );
}
