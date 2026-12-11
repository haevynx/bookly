import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Add,
  Building,
  CalendarRemove,
  Clock,
  Gallery,
  Location,
  Setting2,
  Trash,
} from '../../components/ui/Icons';
import { toast } from 'sonner';
import {
  MediaDropzone,
  MediaLightboxModal,
  MediaTile,
} from '../../components/ui/MediaUploader';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DatePickerField,
  DialogModal,
  Input,
  Skeleton,
  Switch,
} from '../../components/ui/primitives';
import { cn } from '../../lib/utils';
import { adminApi } from '../../shared/api/adminApi';

const WEEKDAYS = [
  { dayOfWeek: 1, label: 'Thứ 2' },
  { dayOfWeek: 2, label: 'Thứ 3' },
  { dayOfWeek: 3, label: 'Thứ 4' },
  { dayOfWeek: 4, label: 'Thứ 5' },
  { dayOfWeek: 5, label: 'Thứ 6' },
  { dayOfWeek: 6, label: 'Thứ 7' },
  { dayOfWeek: 0, label: 'Chủ nhật' },
];

function minsToHHMM(min: number | null, fallback: string): string {
  if (min == null) return fallback;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function BranchesPage({ businessId }: { businessId: string }) {
  const queryClient = useQueryClient();
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [createOpen, setCreateOpen] = useState(false);

  // Create branch form
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newDistrict, setNewDistrict] = useState('');
  const [newCity, setNewCity] = useState('TP. Hồ Chí Minh');
  const [newAutoConfirm, setNewAutoConfirm] = useState(true);

  // Operating hours draft
  const [hoursDraft, setHoursDraft] = useState<
    Record<number, { isClosed: boolean; openTime: string; closeTime: string }>
  >({});

  // Closure form
  const [closureDate, setClosureDate] = useState('');
  const [closureReason, setClosureReason] = useState('');
  const [deleteClosureTarget, setDeleteClosureTarget] = useState<{
    id: string;
    dateLabel: string;
    reason: string;
  } | null>(null);

  // Branch Gallery & Delete Branch
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageAltInput, setImageAltInput] = useState('');
  const [zoomMediaUrl, setZoomMediaUrl] = useState<string | null>(null);
  const [deleteImageTarget, setDeleteImageTarget] = useState<string | null>(
    null,
  );
  const [deleteBranchTarget, setDeleteBranchTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const businessQuery = useQuery({
    queryKey: ['admin-business', businessId],
    queryFn: () => adminApi.getBusinessWithBranches(businessId),
  });

  const branches = businessQuery.data?.branches ?? [];
  const activeBranch =
    branches.find((b) => b.id === selectedBranchId) ?? branches[0] ?? null;
  const activeBranchId = activeBranch?.id ?? '';

  const hoursQuery = useQuery({
    queryKey: ['admin-branch-hours', activeBranchId],
    queryFn: () => adminApi.getBranchOperatingHours(activeBranchId),
    enabled: Boolean(activeBranchId),
  });

  const closuresQuery = useQuery({
    queryKey: ['admin-branch-closures', businessId, activeBranchId],
    queryFn: () => adminApi.listBranchClosures(businessId, activeBranchId),
    enabled: Boolean(activeBranchId),
  });

  useEffect(() => {
    const list = Array.isArray(hoursQuery.data) ? hoursQuery.data : [];
    const next: Record<
      number,
      { isClosed: boolean; openTime: string; closeTime: string }
    > = {};
    for (const wd of WEEKDAYS) {
      const found = list.find((h) => h.dayOfWeek === wd.dayOfWeek);
      next[wd.dayOfWeek] = {
        isClosed: found?.isClosed ?? false,
        openTime: minsToHHMM(found?.openMinute ?? null, '09:00'),
        closeTime: minsToHHMM(found?.closeMinute ?? null, '21:00'),
      };
    }
    setHoursDraft(next);
  }, [hoursQuery.data, activeBranchId]);

  const createBranchMutation = useMutation({
    mutationFn: () =>
      adminApi.createBranch(businessId, {
        name: newName.trim(),
        phone: newPhone.trim() || undefined,
        addressLine: newAddress.trim(),
        district: newDistrict.trim(),
        city: newCity.trim(),
        autoConfirmBookings: newAutoConfirm,
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({
        queryKey: ['admin-business', businessId],
      });
      setSelectedBranchId(created.id);
      setCreateOpen(false);
      setNewName('');
      setNewPhone('');
      setNewAddress('');
      setNewDistrict('');
      toast.success(`Đã tạo chi nhánh ${created.name}`);
    },
    onError: (err) => toast.error(err.message),
  });

  const addImageMutation = useMutation({
    mutationFn: (overrideUrl?: string) =>
      adminApi.addBranchImage(businessId, activeBranchId, {
        url: (overrideUrl ?? imageUrlInput).trim(),
        altText: imageAltInput.trim() || undefined,
        isCover: (activeBranch?.images?.length ?? 0) === 0,
      }),
    onSuccess: () => {
      setImageUrlInput('');
      setImageAltInput('');
      toast.success('Đã thêm ảnh / video không gian chi nhánh');
      void queryClient.invalidateQueries({
        queryKey: ['admin-business', businessId],
      });
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteImageMutation = useMutation({
    mutationFn: (imageId: string) =>
      adminApi.deleteBranchImage(businessId, activeBranchId, imageId),
    onSuccess: () => {
      setDeleteImageTarget(null);
      toast.success('Đã xóa ảnh chi nhánh');
      void queryClient.invalidateQueries({
        queryKey: ['admin-business', businessId],
      });
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteBranchMutation = useMutation({
    mutationFn: (branchIdToDelete: string) =>
      adminApi.deleteBranch(businessId, branchIdToDelete),
    onSuccess: () => {
      setDeleteBranchTarget(null);
      setSelectedBranchId('');
      toast.success('Đã ẩn/xóa chi nhánh');
      void queryClient.invalidateQueries({
        queryKey: ['admin-business', businessId],
      });
    },
    onError: (err) => toast.error(err.message),
  });

  const updateBranchMutation = useMutation({
    mutationFn: (payload: {
      autoConfirmBookings?: boolean;
      slotIntervalMinutes?: number;
      cancellationDeadlineMinutes?: number;
    }) => adminApi.updateBranch(businessId, activeBranchId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['admin-business', businessId],
      });
      toast.success('Đã cập nhật cấu hình chi nhánh');
    },
    onError: (err) => toast.error(err.message),
  });

  const saveHoursMutation = useMutation({
    mutationFn: () =>
      adminApi.upsertBranchOperatingHours(
        businessId,
        activeBranchId,
        WEEKDAYS.map((wd) => {
          const item = hoursDraft[wd.dayOfWeek] ?? {
            isClosed: false,
            openTime: '09:00',
            closeTime: '21:00',
          };
          return {
            dayOfWeek: wd.dayOfWeek,
            isClosed: item.isClosed,
            openTime: item.isClosed ? null : item.openTime,
            closeTime: item.isClosed ? null : item.closeTime,
          };
        }),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['admin-branch-hours', activeBranchId],
      });
      toast.success('Đã lưu giờ mở cửa hàng tuần');
    },
    onError: (err) => toast.error(err.message),
  });

  const addClosureMutation = useMutation({
    mutationFn: () => {
      const startIso = new Date(`${closureDate}T00:00:00+07:00`).toISOString();
      const endIso = new Date(`${closureDate}T23:59:59+07:00`).toISOString();
      return adminApi.createBranchClosure(businessId, activeBranchId, {
        startAt: startIso,
        endAt: endIso,
        reason: closureReason.trim() || 'Ngày nghỉ lễ / bảo trì',
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['admin-branch-closures', businessId, activeBranchId],
      });
      setClosureDate('');
      setClosureReason('');
      toast.success('Đã thêm ngày đóng cửa đặc biệt');
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteClosureMutation = useMutation({
    mutationFn: (closureId: string) =>
      adminApi.deleteBranchClosure(businessId, activeBranchId, closureId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['admin-branch-closures', businessId, activeBranchId],
      });
      toast.success('Đã xóa lịch nghỉ đặc biệt');
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
            BRANCHES &amp; OPERATING SCHEDULE
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-atelier-text sm:text-3xl">
            Chi nhánh &amp; Giờ mở cửa
          </h1>
          <p className="mt-1 text-sm text-atelier-muted">
            Quản lý cơ sở hoạt động, khung giờ đón khách 7 ngày/tuần và lịch nghỉ
            lễ đột xuất
          </p>
        </div>
        <Button variant="brand" onClick={() => setCreateOpen(true)}>
          <Add size={18} color="currentColor" variant="Linear" />
          <span>Thêm chi nhánh</span>
        </Button>
      </div>

      {businessQuery.isLoading ? (
        <Skeleton className="h-64 w-full rounded-2xl" />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Branch Selector */}
          <div className="space-y-2.5 lg:col-span-4">
            {branches.map((br) => {
              const selected = br.id === activeBranchId;
              return (
                <button
                  key={br.id}
                  type="button"
                  onClick={() => setSelectedBranchId(br.id)}
                  className={cn(
                    'w-full rounded-2xl border p-4 text-left transition-all',
                    selected
                      ? 'border-atelier-brand bg-atelier-brand-soft/60 shadow-xs'
                      : 'border-atelier-border bg-atelier-surface hover:border-atelier-border-strong',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-atelier-text">
                      <Building
                        size={16}
                        color="currentColor"
                        variant="Bulk"
                        className="text-atelier-brand"
                      />
                      <span>{br.name}</span>
                    </div>
                    <Badge
                      variant={
                        br.autoConfirmBookings !== false ? 'success' : 'warn'
                      }
                    >
                      {br.autoConfirmBookings !== false
                        ? 'Tự xác nhận'
                        : 'Duyệt tay'}
                    </Badge>
                  </div>
                  <div className="mt-1.5 flex items-start gap-1.5 text-xs text-atelier-muted">
                    <Location
                      size={13}
                      color="currentColor"
                      variant="Linear"
                      className="mt-0.5 shrink-0"
                    />
                    <span>
                      {br.addressLine}, {br.district}, {br.city}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Branch Settings + Hours + Closures */}
          {activeBranch ? (
            <div className="space-y-5 lg:col-span-8">
              {/* Quick Policies */}
              <Card className="p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-atelier-text">
                    <Setting2
                      size={17}
                      color="currentColor"
                      variant="Bulk"
                      className="text-atelier-brand"
                    />
                    <span>Chính sách nhận lịch — {activeBranch.name}</span>
                  </div>
                  {branches.length > 1 ? (
                    <Button
                      size="sm"
                      variant="dangerSoft"
                      onClick={() =>
                        setDeleteBranchTarget({
                          id: activeBranch.id,
                          name: activeBranch.name,
                        })
                      }
                    >
                      <Trash size={14} color="currentColor" />
                      Ẩn chi nhánh
                    </Button>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-atelier-border bg-atelier-subtle/40 px-4 py-3">
                  <div>
                    <div className="text-sm font-semibold text-atelier-text">
                      Tự động xác nhận lịch hẹn mới
                    </div>
                    <div className="text-xs text-atelier-muted">
                      Khách đặt xong nhận trạng thái Đã xác nhận ngay không cần
                      lễ tân duyệt tay
                    </div>
                  </div>
                  <Switch
                    checked={activeBranch.autoConfirmBookings !== false}
                    onCheckedChange={(checked) =>
                      updateBranchMutation.mutate({
                        autoConfirmBookings: checked,
                      })
                    }
                    aria-label="Tự động xác nhận lịch"
                  />
                </div>
              </Card>

              {/* 7-Day Operating Hours */}
              <Card className="p-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-atelier-text">
                    <Clock
                      size={17}
                      color="currentColor"
                      variant="Bulk"
                      className="text-atelier-brand"
                    />
                    <span>Giờ mở cửa hàng tuần</span>
                  </div>
                  <Button
                    variant="brand"
                    size="sm"
                    disabled={saveHoursMutation.isPending}
                    onClick={() => saveHoursMutation.mutate()}
                  >
                    {saveHoursMutation.isPending
                      ? 'Đang lưu...'
                      : 'Lưu giờ mở cửa'}
                  </Button>
                </div>

                <div className="divide-y divide-atelier-border">
                  {WEEKDAYS.map((wd) => {
                    const row = hoursDraft[wd.dayOfWeek] ?? {
                      isClosed: false,
                      openTime: '09:00',
                      closeTime: '21:00',
                    };
                    return (
                      <div
                        key={wd.dayOfWeek}
                        className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                      >
                        <div className="flex w-28 items-center gap-2.5">
                          <Switch
                            checked={!row.isClosed}
                            onCheckedChange={(open) =>
                              setHoursDraft((prev) => ({
                                ...prev,
                                [wd.dayOfWeek]: { ...row, isClosed: !open },
                              }))
                            }
                            aria-label={`Mở cửa ${wd.label}`}
                          />
                          <span className="text-sm font-semibold text-atelier-text">
                            {wd.label}
                          </span>
                        </div>

                        {row.isClosed ? (
                          <Badge variant="muted">Đóng cửa</Badge>
                        ) : (
                          <div className="flex items-center gap-2">
                            <input
                              type="time"
                              value={row.openTime}
                              onChange={(e) =>
                                setHoursDraft((prev) => ({
                                  ...prev,
                                  [wd.dayOfWeek]: {
                                    ...row,
                                    openTime: e.target.value,
                                  },
                                }))
                              }
                              className="h-8.5 rounded-lg border border-atelier-border-strong bg-atelier-bg px-2.5 text-xs font-semibold text-atelier-text"
                            />
                            <span className="text-xs text-atelier-muted">
                              đến
                            </span>
                            <input
                              type="time"
                              value={row.closeTime}
                              onChange={(e) =>
                                setHoursDraft((prev) => ({
                                  ...prev,
                                  [wd.dayOfWeek]: {
                                    ...row,
                                    closeTime: e.target.value,
                                  },
                                }))
                              }
                              className="h-8.5 rounded-lg border border-atelier-border-strong bg-atelier-bg px-2.5 text-xs font-semibold text-atelier-text"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>

              {/* Holiday / Special Closures */}
              <Card className="p-5">
                <div className="mb-4 flex items-center gap-2 text-sm font-bold text-atelier-text">
                  <CalendarRemove
                    size={17}
                    color="currentColor"
                    variant="Bulk"
                    className="text-rose-500"
                  />
                  <span>Ngày nghỉ lễ / Đóng cửa đột xuất</span>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (closureDate) addClosureMutation.mutate();
                  }}
                  className="mb-4 flex flex-wrap items-center gap-2"
                >
                  <DatePickerField
                    value={closureDate}
                    onChange={setClosureDate}
                    ariaLabel="Chọn ngày nghỉ lễ"
                    className="w-[170px]"
                  />
                  <input
                    type="text"
                    value={closureReason}
                    onChange={(e) => setClosureReason(e.target.value)}
                    placeholder="Lý do (VD: Nghỉ Tết, bảo trì điện...)"
                    className="h-9.5 min-w-[200px] flex-1 rounded-xl border border-atelier-border-strong bg-atelier-bg px-3 text-xs text-atelier-text"
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    disabled={!closureDate || addClosureMutation.isPending}
                  >
                    <Add size={15} color="currentColor" variant="Linear" />
                    Thêm ngày nghỉ
                  </Button>
                </form>

                {(closuresQuery.data ?? []).length === 0 ? (
                  <p className="text-xs text-atelier-muted">
                    Chưa có lịch đóng cửa đột xuất nào cho chi nhánh này.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {(closuresQuery.data ?? []).map((cl) => (
                      <div
                        key={cl.id}
                        className="flex items-center justify-between rounded-xl border border-atelier-border bg-atelier-subtle/40 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-atelier-text">
                            {new Date(cl.startAt).toLocaleDateString('vi-VN')}
                          </div>
                          <div className="text-atelier-muted">
                            {cl.reason ?? 'Đóng cửa đặc biệt'}
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setDeleteClosureTarget({
                              id: cl.id,
                              dateLabel: new Date(
                                cl.startAt,
                              ).toLocaleDateString('vi-VN'),
                              reason: cl.reason ?? 'Đóng cửa đặc biệt',
                            })
                          }
                          aria-label="Xóa ngày nghỉ"
                        >
                          <Trash
                            size={15}
                            color="currentColor"
                            variant="Linear"
                            className="text-rose-500"
                          />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* Branch Space Photo & Video Gallery */}
              <Card className="p-5">
                <div className="mb-4 flex items-center gap-2 text-sm font-bold text-atelier-text">
                  <Gallery
                    size={17}
                    color="currentColor"
                    variant="Bulk"
                    className="text-atelier-brand"
                  />
                  <span>
                    Thư viện Ảnh &amp; Video không gian ({activeBranch.images?.length ?? 0})
                  </span>
                </div>

                <div className="mb-4 space-y-3">
                  <MediaDropzone
                    folder="branches"
                    accept="image-video"
                    label="Tải lên Ảnh hoặc Video không gian chi nhánh"
                    hint="Kéo thả hoặc chọn từ máy · Ảnh (JPG/PNG/WebP/GIF ≤10MB) · Video (MP4/WebM/MOV ≤50MB)"
                    onUploaded={(uploaded) => {
                      addImageMutation.mutate(uploaded.url);
                    }}
                  />

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (imageUrlInput.trim()) addImageMutation.mutate(undefined);
                    }}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <Input
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      placeholder="Hoặc dán URL ảnh / video (https://...)"
                      className="min-w-[200px] flex-1"
                    />
                    <Input
                      value={imageAltInput}
                      onChange={(e) => setImageAltInput(e.target.value)}
                      placeholder="Chú thích (tùy chọn)"
                      className="w-[170px]"
                    />
                    <Button
                      type="submit"
                      variant="secondary"
                      size="sm"
                      disabled={!imageUrlInput.trim() || addImageMutation.isPending}
                    >
                      <Add size={15} color="currentColor" />
                      Thêm URL
                    </Button>
                  </form>
                </div>

                {(activeBranch.images ?? []).length === 0 ? (
                  <p className="text-xs text-atelier-muted">
                    Chưa có ảnh hoặc video không gian cho chi nhánh này.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {(activeBranch.images ?? []).map((img) => (
                      <MediaTile
                        key={img.id}
                        url={img.url}
                        caption={img.altText}
                        badge={img.isCover ? 'Ảnh bìa' : undefined}
                        heightClass="h-32"
                        onZoom={setZoomMediaUrl}
                        onDelete={() => setDeleteImageTarget(img.id)}
                      />
                    ))}
                  </div>
                )}
              </Card>
            </div>
          ) : null}
        </div>
      )}

      {/* Create Branch Modal */}
      <DialogModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Thêm chi nhánh mới"
        description="Tạo thêm địa điểm mới để khách hàng tìm thấy và đặt lịch trên Bookly Mobile."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createBranchMutation.mutate();
          }}
          className="space-y-3.5"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-atelier-text">
              Tên chi nhánh *
            </label>
            <Input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="VD: Classic Saigon — Quận 7"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-atelier-text">
              Địa chỉ *
            </label>
            <Input
              required
              value={newAddress}
              onChange={(e) => setNewAddress(e.target.value)}
              placeholder="120 Nguyễn Thị Thập"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-atelier-text">
                Quận / Huyện *
              </label>
              <Input
                required
                value={newDistrict}
                onChange={(e) => setNewDistrict(e.target.value)}
                placeholder="Quận 7"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-atelier-text">
                Thành phố *
              </label>
              <Input
                required
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                placeholder="TP. Hồ Chí Minh"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-atelier-text">
              Số điện thoại chi nhánh
            </label>
            <Input
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="0909123456"
            />
          </div>
          <div className="flex items-center justify-between rounded-xl border border-atelier-border px-3.5 py-2.5">
            <span className="text-xs font-semibold text-atelier-text">
              Tự động xác nhận lịch hẹn
            </span>
            <Switch
              checked={newAutoConfirm}
              onCheckedChange={setNewAutoConfirm}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button
              type="submit"
              variant="brand"
              disabled={createBranchMutation.isPending}
            >
              {createBranchMutation.isPending
                ? 'Đang tạo...'
                : 'Tạo chi nhánh'}
            </Button>
          </div>
        </form>
      </DialogModal>

      <ConfirmDialog
        open={Boolean(deleteClosureTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteClosureTarget(null);
        }}
        status="danger"
        title="Xóa ngày nghỉ lễ đặc biệt?"
        description={
          deleteClosureTarget ? (
            <>
              Bạn chắc chắn muốn xóa lịch đóng cửa ngày{' '}
              <strong className="text-foreground">
                {deleteClosureTarget.dateLabel}
              </strong>{' '}
              ({deleteClosureTarget.reason})? Khách hàng sẽ có thể đặt lịch lại
              vào ngày này.
            </>
          ) : null
        }
        confirmLabel="Xóa ngày nghỉ"
        isLoading={deleteClosureMutation.isPending}
        onConfirm={() => {
          if (!deleteClosureTarget) return;
          deleteClosureMutation.mutate(deleteClosureTarget.id, {
            onSettled: () => setDeleteClosureTarget(null),
          });
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteImageTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteImageTarget(null);
        }}
        status="danger"
        title="Xóa ảnh không gian chi nhánh?"
        description="Ảnh này sẽ bị gỡ khỏi thư viện hiển thị trên Bookly Mobile."
        confirmLabel="Xóa ảnh"
        isLoading={deleteImageMutation.isPending}
        onConfirm={() => {
          if (deleteImageTarget) deleteImageMutation.mutate(deleteImageTarget);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteBranchTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteBranchTarget(null);
        }}
        status="danger"
        title={`Ẩn chi nhánh "${deleteBranchTarget?.name ?? ''}"?`}
        description="Chi nhánh sẽ ngừng hiển thị nhận lịch mới. Toàn bộ lịch sử giao dịch và doanh thu trước đây vẫn được lưu trữ an toàn."
        confirmLabel="Ẩn chi nhánh"
        isLoading={deleteBranchMutation.isPending}
        onConfirm={() => {
          if (deleteBranchTarget) {
            deleteBranchMutation.mutate(deleteBranchTarget.id);
          }
        }}
      />
      <MediaLightboxModal
        url={zoomMediaUrl}
        title={`Không gian ${activeBranch?.name ?? 'chi nhánh'}`}
        onClose={() => setZoomMediaUrl(null)}
      />
    </div>
  );
}
