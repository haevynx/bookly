import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ServiceCategoryItem } from '@bookly/shared-types';
import { toast } from 'sonner';
import {
  Add,
  Clock,
  Edit2,
  Element3,
  Scissor,
  Shop,
  TicketDiscount,
  Trash,
} from '../../components/ui/Icons';
import { PaginationBar } from '../../components/ui/PaginationBar';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  CurrencyInput,
  DialogModal,
  Input,
  SearchInput,
  SegmentedTabs,
  SelectField,
  Skeleton,
  SwitchToggle,
  Textarea,
} from '../../components/ui/primitives';
import { formatVnd } from '../../lib/utils';
import {
  adminApi,
  type AdminBaseService,
  type AdminBranchServiceConfig,
} from '../../shared/api/adminApi';

export function BranchServicesPage({ businessId }: { businessId: string }) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'services' | 'categories'>(
    'services',
  );
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [serviceSearch, setServiceSearch] = useState('');
  const [availFilter, setAvailFilter] = useState<'all' | 'open' | 'closed'>('all');
  const [servicePage, setServicePage] = useState(1);

  // Create / Edit Base Service Modal
  const [serviceModal, setServiceModal] = useState<{
    mode: 'create' | 'edit';
    service?: AdminBaseService;
  } | null>(null);
  const [svcName, setSvcName] = useState('');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcCategoryId, setSvcCategoryId] = useState('');
  const [svcDuration, setSvcDuration] = useState('30');
  const [svcPrice, setSvcPrice] = useState('120000');

  // Delete Service Confirm
  const [deleteSvcTarget, setDeleteSvcTarget] =
    useState<AdminBaseService | null>(null);

  // Branch Price Override Modal
  const [overrideModal, setOverrideModal] = useState<{
    service: AdminBaseService;
    config?: AdminBranchServiceConfig;
  } | null>(null);
  const [overridePriceInput, setOverridePriceInput] = useState('');
  const [overrideDurationInput, setOverrideDurationInput] = useState('');

  // Create / Edit Category Modal
  const [categoryModal, setCategoryModal] = useState<{
    mode: 'create' | 'edit';
    category?: ServiceCategoryItem;
  } | null>(null);
  const [catName, setCatName] = useState('');
  const [catSortOrder, setCatSortOrder] = useState('0');
  const [deleteCatTarget, setDeleteCatTarget] =
    useState<ServiceCategoryItem | null>(null);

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

  const categoriesQuery = useQuery({
    queryKey: ['admin-service-categories', businessId],
    queryFn: () => adminApi.listServiceCategories(businessId),
  });

  const baseServicesQuery = useQuery({
    queryKey: ['admin-base-services', businessId],
    queryFn: () => adminApi.listBaseServices(businessId),
  });

  const branchServicesQuery = useQuery({
    queryKey: ['admin-branch-services', businessId, selectedBranchId],
    queryFn: () => adminApi.listBranchServices(businessId, selectedBranchId),
    enabled: Boolean(selectedBranchId),
  });

  const invalidateCatalog = () => {
    void queryClient.invalidateQueries({
      queryKey: ['admin-base-services', businessId],
    });
    void queryClient.invalidateQueries({
      queryKey: ['admin-branch-services', businessId],
    });
    void queryClient.invalidateQueries({
      queryKey: ['admin-service-categories', businessId],
    });
  };

  const saveServiceMutation = useMutation({
    mutationFn: () => {
      if (serviceModal?.mode === 'edit' && serviceModal.service) {
        return adminApi.updateBaseService(businessId, serviceModal.service.id, {
          name: svcName.trim(),
          description: svcDesc.trim() || undefined,
          categoryId: svcCategoryId || null,
          durationMinutes: Number(svcDuration),
          priceAmount: Number(svcPrice),
        });
      }
      return adminApi.createBaseService(businessId, {
        name: svcName.trim(),
        description: svcDesc.trim() || undefined,
        categoryId: svcCategoryId || null,
        durationMinutes: Number(svcDuration),
        priceAmount: Number(svcPrice),
        enableForAllBranches: true,
      });
    },
    onSuccess: (saved) => {
      setServiceModal(null);
      toast.success(
        serviceModal?.mode === 'edit'
          ? `Đã cập nhật dịch vụ "${saved.name}"`
          : `Đã tạo dịch vụ "${saved.name}" cho toàn bộ chi nhánh`,
      );
      invalidateCatalog();
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteServiceMutation = useMutation({
    mutationFn: (serviceId: string) =>
      adminApi.deleteBaseService(businessId, serviceId),
    onSuccess: () => {
      toast.success('Đã ẩn/xóa dịch vụ khỏi menu');
      setDeleteSvcTarget(null);
      invalidateCatalog();
    },
    onError: (err) => toast.error(err.message),
  });

  const toggleMutation = useMutation({
    mutationFn: (params: {
      serviceId: string;
      isAvailable?: boolean;
      priceOverrideAmount?: number | null;
      durationOverrideMinutes?: number | null;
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
          ...(params.durationOverrideMinutes !== undefined
            ? { durationOverrideMinutes: params.durationOverrideMinutes }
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

  const saveCategoryMutation = useMutation({
    mutationFn: () => {
      if (categoryModal?.mode === 'edit' && categoryModal.category) {
        return adminApi.updateServiceCategory(
          businessId,
          categoryModal.category.id,
          {
            name: catName.trim(),
            sortOrder: Number(catSortOrder) || 0,
          },
        );
      }
      return adminApi.createServiceCategory(businessId, {
        name: catName.trim(),
        sortOrder: Number(catSortOrder) || 0,
      });
    },
    onSuccess: () => {
      toast.success(
        categoryModal?.mode === 'edit'
          ? 'Đã cập nhật danh mục dịch vụ'
          : 'Đã thêm danh mục dịch vụ mới',
      );
      setCategoryModal(null);
      invalidateCatalog();
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (categoryId: string) =>
      adminApi.deleteServiceCategory(businessId, categoryId),
    onSuccess: () => {
      toast.success('Đã xóa danh mục dịch vụ');
      setDeleteCatTarget(null);
      invalidateCatalog();
    },
    onError: (err) => toast.error(err.message),
  });

  const categories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data],
  );
  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name] as const)),
    [categories],
  );

  const baseServices = useMemo(
    () => baseServicesQuery.data ?? [],
    [baseServicesQuery.data],
  );

  const branchMap = useMemo(
    () =>
      new Map(
        (branchServicesQuery.data ?? []).map((row) => [row.serviceId, row]),
      ),
    [branchServicesQuery.data],
  );

  const filteredServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    return baseServices.filter((s) => {
      if (categoryFilter === '__uncategorized' && s.categoryId) return false;
      if (
        categoryFilter &&
        categoryFilter !== '__uncategorized' &&
        s.categoryId !== categoryFilter
      ) {
        return false;
      }
      if (q && !`${s.name} ${s.description ?? ''}`.toLowerCase().includes(q)) {
        return false;
      }
      if (availFilter !== 'all') {
        const isOpen = branchMap.get(s.id)?.isAvailable ?? false;
        if (availFilter === 'open' && !isOpen) return false;
        if (availFilter === 'closed' && isOpen) return false;
      }
      return true;
    });
  }, [baseServices, categoryFilter, serviceSearch, availFilter, branchMap]);

  const SERVICE_PAGE_SIZE = 8;
  const serviceTotalPages = Math.max(
    1,
    Math.ceil(filteredServices.length / SERVICE_PAGE_SIZE),
  );
  const safeServicePage = Math.min(servicePage, serviceTotalPages);
  const pagedServices = useMemo(
    () =>
      filteredServices.slice(
        (safeServicePage - 1) * SERVICE_PAGE_SIZE,
        safeServicePage * SERVICE_PAGE_SIZE,
      ),
    [filteredServices, safeServicePage],
  );

  const selectedBranchName =
    bizQuery.data?.branches.find((b) => b.id === selectedBranchId)?.name ?? '';

  const openCreateService = () => {
    setSvcName('');
    setSvcDesc('');
    setSvcCategoryId(
      categoryFilter && categoryFilter !== '__uncategorized'
        ? categoryFilter
        : '',
    );
    setSvcDuration('30');
    setSvcPrice('120000');
    setServiceModal({ mode: 'create' });
  };

  const openEditService = (svc: AdminBaseService) => {
    setSvcName(svc.name);
    setSvcDesc(svc.description ?? '');
    setSvcCategoryId(svc.categoryId ?? '');
    setSvcDuration(String(svc.durationMinutes));
    setSvcPrice(String(svc.priceAmount));
    setServiceModal({ mode: 'edit', service: svc });
  };

  const openPriceModal = (
    service: AdminBaseService,
    config?: AdminBranchServiceConfig,
  ) => {
    setOverridePriceInput(
      config?.priceOverrideAmount != null
        ? String(config.priceOverrideAmount)
        : '',
    );
    setOverrideDurationInput(
      config?.durationOverrideMinutes != null
        ? String(config.durationOverrideMinutes)
        : '',
    );
    setOverrideModal({ service, config });
  };

  const openCreateCategory = () => {
    setCatName('');
    setCatSortOrder(String(categories.length + 1));
    setCategoryModal({ mode: 'create' });
  };

  const openEditCategory = (cat: ServiceCategoryItem) => {
    setCatName(cat.name);
    setCatSortOrder(String(cat.sortOrder));
    setCategoryModal({ mode: 'edit', category: cat });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
            3-TIER PRICING CATALOG
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-atelier-text">
            Dịch vụ, Danh mục &amp; Bảng giá
          </h1>
          <p className="mt-1 text-sm text-atelier-muted">
            Quản lý nhóm dịch vụ, chỉnh sửa menu gốc và tùy biến giá/thời lượng
            riêng theo từng chi nhánh
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedTabs
            value={activeTab}
            onChange={setActiveTab}
            ariaLabel="Chuyển tab danh mục"
            items={[
              {
                key: 'services',
                label: 'Menu dịch vụ',
                icon: <Scissor size={14} color="currentColor" />,
              },
              {
                key: 'categories',
                label: `Danh mục (${categories.length})`,
                icon: <Element3 size={14} color="currentColor" />,
              },
            ]}
          />
          {activeTab === 'services' ? (
            <Button variant="brand" onClick={openCreateService}>
              <Add size={16} color="currentColor" />
              Thêm dịch vụ
            </Button>
          ) : (
            <Button variant="brand" onClick={openCreateCategory}>
              <Add size={16} color="currentColor" />
              Thêm danh mục
            </Button>
          )}
        </div>
      </div>

      {activeTab === 'services' ? (
        <>
          <Card className="flex-row flex-wrap items-center justify-between gap-3 p-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <SearchInput
                value={serviceSearch}
                onChange={(val) => {
                  setServiceSearch(val);
                  setServicePage(1);
                }}
                placeholder="Tìm tên dịch vụ..."
                className="w-full sm:w-[210px]"
              />
              <SelectField
                value={selectedBranchId}
                onChange={(val) => {
                  setSelectedBranchId(val);
                  setServicePage(1);
                }}
                ariaLabel="Chọn chi nhánh"
                icon={<Shop size={15} color="currentColor" variant="Bulk" />}
                options={(bizQuery.data?.branches ?? []).map((b) => ({
                  value: b.id,
                  label: b.name,
                }))}
                className="w-[215px]"
              />
              <SelectField
                value={categoryFilter}
                onChange={(val) => {
                  setCategoryFilter(val);
                  setServicePage(1);
                }}
                ariaLabel="Lọc theo danh mục"
                icon={<Element3 size={14} color="currentColor" />}
                options={[
                  { value: '', label: 'Tất cả danh mục' },
                  ...categories.map((c) => ({ value: c.id, label: c.name })),
                  { value: '__uncategorized', label: 'Chưa phân nhóm' },
                ]}
                className="w-[195px]"
              />
              <SelectField
                value={availFilter}
                onChange={(val) => {
                  setAvailFilter(val as 'all' | 'open' | 'closed');
                  setServicePage(1);
                }}
                ariaLabel="Lọc trạng thái mở bán"
                options={[
                  { value: 'all', label: 'Mọi trạng thái' },
                  { value: 'open', label: 'Đang mở bán' },
                  { value: 'closed', label: 'Đang tắt' },
                ]}
                className="w-[165px]"
              />
            </div>
            <Badge variant="brand" className="tabular-nums">
              {filteredServices.length} dịch vụ
            </Badge>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-atelier-border px-6 py-4">
              <h3 className="flex items-center gap-2 text-base font-bold">
                <Scissor
                  size={19}
                  color="currentColor"
                  variant="Bulk"
                  className="text-atelier-brand"
                />
                Menu chi nhánh {selectedBranchName ? `— ${selectedBranchName}` : ''}
              </h3>
            </div>

            {baseServicesQuery.isLoading || branchServicesQuery.isLoading ? (
              <div className="space-y-3 p-6">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : filteredServices.length === 0 ? (
              <div className="p-12 text-center text-sm text-atelier-muted">
                Chưa có dịch vụ nào trong nhóm này.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-atelier-border bg-atelier-bg/70 text-[11px] font-bold tracking-wider text-atelier-muted uppercase">
                    <tr>
                      <th className="px-6 py-3">Dịch vụ &amp; Nhóm</th>
                      <th className="px-4 py-3">Giá gốc</th>
                      <th className="px-4 py-3">Override chi nhánh</th>
                      <th className="px-4 py-3">Giá khách thấy</th>
                      <th className="px-4 py-3">Mở bán</th>
                      <th className="px-6 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-atelier-border">
                    {pagedServices.map((svc) => {
                      const cfg = branchMap.get(svc.id);
                      const available = cfg?.isAvailable ?? false;
                      const effectivePrice =
                        cfg?.effectivePriceAmount ?? svc.priceAmount;
                      const effectiveDuration =
                        cfg?.effectiveDurationMinutes ?? svc.durationMinutes;
                      const catLabel =
                        svc.category?.name ??
                        (svc.categoryId ? categoryNameMap.get(svc.categoryId) : null);

                      return (
                        <tr
                          key={svc.id}
                          className="transition-colors hover:bg-atelier-bg/50"
                        >
                          <td className="px-6 py-4">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-atelier-text">
                                {svc.name}
                              </span>
                              {catLabel ? (
                                <Badge variant="muted">{catLabel}</Badge>
                              ) : null}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-atelier-muted">
                              <Clock size={13} color="currentColor" />
                              <span>{effectiveDuration} phút</span>
                              {svc.description ? (
                                <span className="max-w-[260px] truncate">
                                  · {svc.description}
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="tabular-nums px-4 py-4 text-atelier-muted">
                            {formatVnd(svc.priceAmount)}
                          </td>
                          <td className="tabular-nums px-4 py-4">
                            {cfg?.priceOverrideAmount != null ||
                            cfg?.durationOverrideMinutes != null ? (
                              <Badge variant="brand">
                                <TicketDiscount
                                  size={12}
                                  color="currentColor"
                                  variant="Bold"
                                />
                                {cfg?.priceOverrideAmount != null
                                  ? formatVnd(cfg.priceOverrideAmount)
                                  : 'Giá gốc'}
                                {cfg?.durationOverrideMinutes != null
                                  ? ` · ${cfg.durationOverrideMinutes}p`
                                  : ''}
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
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => openPriceModal(svc, cfg)}
                              >
                                <TicketDiscount size={13} color="currentColor" />
                                Giá riêng
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openEditService(svc)}
                              >
                                <Edit2 size={13} color="currentColor" />
                                Sửa
                              </Button>
                              <Button
                                size="sm"
                                variant="dangerSoft"
                                onClick={() => setDeleteSvcTarget(svc)}
                              >
                                <Trash size={13} color="currentColor" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <PaginationBar
              page={safeServicePage}
              totalPages={serviceTotalPages}
              total={filteredServices.length}
              pageSize={SERVICE_PAGE_SIZE}
              onPageChange={setServicePage}
              itemLabel="dịch vụ"
            />
          </Card>
        </>
      ) : (
        /* ================= SERVICE CATEGORIES TAB ================= */
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-atelier-border px-6 py-4">
            <h3 className="flex items-center gap-2 text-base font-bold">
              <Element3
                size={18}
                color="currentColor"
                variant="Bulk"
                className="text-atelier-brand"
              />
              Danh mục dịch vụ ({categories.length})
            </h3>
          </div>
          {categories.length === 0 ? (
            <div className="p-12 text-center text-sm text-atelier-muted">
              Chưa có danh mục nào. Hãy tạo các nhóm như <strong>Cắt tóc</strong>,{' '}
              <strong>Uốn &amp; Nhuộm</strong>, <strong>Chăm sóc &amp; Gội</strong>.
            </div>
          ) : (
            <div className="divide-y divide-atelier-border">
              {categories.map((cat) => {
                const svcCount = baseServices.filter(
                  (s) => s.categoryId === cat.id,
                ).length;
                return (
                  <div
                    key={cat.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-atelier-text">
                          {cat.name}
                        </span>
                        <Badge variant="brand">{svcCount} dịch vụ</Badge>
                        <Badge variant="muted">Thứ tự #{cat.sortOrder}</Badge>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEditCategory(cat)}
                      >
                        <Edit2 size={14} color="currentColor" />
                        Sửa
                      </Button>
                      <Button
                        size="sm"
                        variant="dangerSoft"
                        onClick={() => setDeleteCatTarget(cat)}
                      >
                        <Trash size={14} color="currentColor" />
                        Xóa
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* Create / Edit Base Service Modal */}
      <DialogModal
        open={Boolean(serviceModal)}
        onOpenChange={(open) => {
          if (!open) setServiceModal(null);
        }}
        title={
          serviceModal?.mode === 'edit'
            ? `Sửa dịch vụ: ${serviceModal.service?.name ?? ''}`
            : 'Thêm dịch vụ gốc mới'
        }
        description={
          serviceModal?.mode === 'edit'
            ? 'Cập nhật tên, nhóm dịch vụ, giá gốc và thời lượng chuẩn.'
            : 'Dịch vụ mới sẽ tự động bật tại tất cả chi nhánh đang hoạt động.'
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (svcName.trim()) saveServiceMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              Tên dịch vụ *
            </label>
            <Input
              value={svcName}
              onChange={(e) => setSvcName(e.target.value)}
              placeholder="VD: Cắt tóc Skin Fade + Gội xả"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              Danh mục dịch vụ
            </label>
            <SelectField
              value={svcCategoryId}
              onChange={setSvcCategoryId}
              options={[
                { value: '', label: 'Không chọn danh mục' },
                ...categories.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                Thời lượng (phút) *
              </label>
              <Input
                type="number"
                min={5}
                max={480}
                value={svcDuration}
                onChange={(e) => setSvcDuration(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                Đơn giá gốc (VND) *
              </label>
              <CurrencyInput
                value={svcPrice}
                onChange={(raw) => setSvcPrice(raw)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              Mô tả ngắn (hiển thị trên app khách)
            </label>
            <Textarea
              rows={2}
              value={svcDesc}
              onChange={(e) => setSvcDesc(e.target.value)}
              placeholder="Bao gồm tư vấn kiểu tóc, cắt tạo kiểu, gội massage và vuốt sáp..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setServiceModal(null)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="brand"
              disabled={!svcName.trim() || saveServiceMutation.isPending}
            >
              {saveServiceMutation.isPending ? 'Đang lưu...' : 'Lưu dịch vụ'}
            </Button>
          </div>
        </form>
      </DialogModal>

      {/* Branch Price / Duration Override Modal */}
      <DialogModal
        open={Boolean(overrideModal)}
        onOpenChange={(open) => {
          if (!open) setOverrideModal(null);
        }}
        title={`Cấu hình riêng tại ${selectedBranchName}`}
        description={
          overrideModal
            ? `Dịch vụ: ${overrideModal.service.name} (Gốc: ${formatVnd(overrideModal.service.priceAmount)} · ${overrideModal.service.durationMinutes}p)`
            : undefined
        }
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              Giá riêng tại chi nhánh (VND — để trống để dùng giá gốc)
            </label>
            <CurrencyInput
              value={overridePriceInput}
              onChange={(raw) => setOverridePriceInput(raw)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              Thời lượng riêng (phút — để trống để dùng thời lượng gốc)
            </label>
            <Input
              type="number"
              min={5}
              max={480}
              value={overrideDurationInput}
              onChange={(e) => setOverrideDurationInput(e.target.value)}
              placeholder={`${overrideModal?.service.durationMinutes ?? 30}`}
            />
          </div>
          <div className="flex items-center justify-between pt-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (!overrideModal) return;
                toggleMutation.mutate({
                  serviceId: overrideModal.service.id,
                  priceOverrideAmount: null,
                  durationOverrideMinutes: null,
                });
              }}
            >
              Khôi phục giá gốc
            </Button>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                onClick={() => setOverrideModal(null)}
              >
                Đóng
              </Button>
              <Button
                variant="brand"
                disabled={toggleMutation.isPending}
                onClick={() => {
                  if (!overrideModal) return;
                  toggleMutation.mutate({
                    serviceId: overrideModal.service.id,
                    priceOverrideAmount: overridePriceInput
                      ? Number(overridePriceInput)
                      : null,
                    durationOverrideMinutes: overrideDurationInput
                      ? Number(overrideDurationInput)
                      : null,
                  });
                }}
              >
                Lưu cấu hình
              </Button>
            </div>
          </div>
        </div>
      </DialogModal>

      {/* Create / Edit Category Modal */}
      <DialogModal
        open={Boolean(categoryModal)}
        onOpenChange={(open) => {
          if (!open) setCategoryModal(null);
        }}
        title={
          categoryModal?.mode === 'edit'
            ? 'Sửa danh mục dịch vụ'
            : 'Thêm danh mục dịch vụ'
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (catName.trim()) saveCategoryMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              Tên danh mục *
            </label>
            <Input
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="VD: Cắt & Tạo kiểu, Uốn nhuộm, Gội dưỡng sinh"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              Thứ tự hiển thị
            </label>
            <Input
              type="number"
              min={0}
              value={catSortOrder}
              onChange={(e) => setCatSortOrder(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setCategoryModal(null)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="brand"
              disabled={!catName.trim() || saveCategoryMutation.isPending}
            >
              {saveCategoryMutation.isPending ? 'Đang lưu...' : 'Lưu danh mục'}
            </Button>
          </div>
        </form>
      </DialogModal>

      {/* Confirm Delete Service */}
      <ConfirmDialog
        open={Boolean(deleteSvcTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteSvcTarget(null);
        }}
        status="danger"
        title={`Xóa dịch vụ "${deleteSvcTarget?.name ?? ''}"?`}
        description="Dịch vụ sẽ bị ẩn khỏi menu đặt lịch mới. Các lịch hẹn lịch sử đã đặt trước đó vẫn được bảo toàn nguyên vẹn."
        confirmLabel="Xóa dịch vụ"
        isLoading={deleteServiceMutation.isPending}
        onConfirm={() => {
          if (deleteSvcTarget) deleteServiceMutation.mutate(deleteSvcTarget.id);
        }}
      />

      {/* Confirm Delete Category */}
      <ConfirmDialog
        open={Boolean(deleteCatTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteCatTarget(null);
        }}
        status="danger"
        title={`Xóa danh mục "${deleteCatTarget?.name ?? ''}"?`}
        description="Các dịch vụ bên trong sẽ chuyển sang trạng thái Chưa phân nhóm và không bị xóa."
        confirmLabel="Xóa danh mục"
        isLoading={deleteCategoryMutation.isPending}
        onConfirm={() => {
          if (deleteCatTarget) deleteCategoryMutation.mutate(deleteCatTarget.id);
        }}
      />
    </div>
  );
}
