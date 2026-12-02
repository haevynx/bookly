import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle,
  Image as ImageIcon,
  MapPin,
  Plus,
  Scissors,
  Trash,
  UserPlus,
  UsersThree,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Card,
  DialogModal,
  Input,
  Skeleton,
} from '../../components/ui/primitives';
import { getInitials } from '../../lib/utils';
import { adminApi } from '../../shared/api/adminApi';

export function StaffPage({
  businessId,
  isOwner,
}: {
  businessId: string;
  isOwner: boolean;
}) {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [title, setTitle] = useState('');
  const [branchId, setBranchId] = useState('');
  const [portfolioStaffId, setPortfolioStaffId] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');

  const addPhotoMutation = useMutation({
    mutationFn: () =>
      adminApi.addStaffPortfolioImage(businessId, portfolioStaffId!, {
        url: photoUrl.trim(),
        caption: photoCaption.trim() || undefined,
      }),
    onSuccess: () => {
      setPortfolioStaffId(null);
      setPhotoUrl('');
      setPhotoCaption('');
      toast.success('Đã thêm ảnh tác phẩm vào hồ sơ chuyên viên');
      void queryClient.invalidateQueries({
        queryKey: ['admin-staff', businessId],
      });
    },
    onError: (err) => toast.error(err.message),
  });

  const deletePhotoMutation = useMutation({
    mutationFn: ({ staffId, imageId }: { staffId: string; imageId: string }) =>
      adminApi.deleteStaffPortfolioImage(businessId, staffId, imageId),
    onSuccess: () => {
      toast.info('Đã xóa ảnh mẫu');
      void queryClient.invalidateQueries({
        queryKey: ['admin-staff', businessId],
      });
    },
    onError: (err) => toast.error(err.message),
  });

  const bizQuery = useQuery({
    queryKey: ['admin-business', businessId],
    queryFn: () => adminApi.getBusinessWithBranches(businessId),
  });

  const staffQuery = useQuery({
    queryKey: ['admin-staff', businessId],
    queryFn: () => adminApi.listStaff(businessId),
  });

  const createStaffMutation = useMutation({
    mutationFn: () =>
      adminApi.createStaff(businessId, {
        branchId: branchId || bizQuery.data?.branches?.[0]?.id || '',
        displayName: displayName.trim(),
        title: title.trim() || undefined,
      }),
    onSuccess: (created) => {
      setDisplayName('');
      setTitle('');
      setModalOpen(false);
      toast.success(`Đã thêm nhân viên ${created.displayName}`);
      void queryClient.invalidateQueries({
        queryKey: ['admin-staff', businessId],
      });
    },
    onError: (err) => toast.error(err.message),
  });

  const staffList = staffQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
            TEAM &amp; SPECIALISTS
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-atelier-text">
            Đội ngũ Nhân viên
          </h1>
          <p className="mt-1 text-sm text-atelier-muted">
            Quản lý thợ cắt tóc, stylist và danh mục kỹ năng theo từng chi nhánh
          </p>
        </div>
        {isOwner ? (
          <Button onClick={() => setModalOpen(true)}>
            <UserPlus size={16} weight="bold" />
            Thêm nhân viên
          </Button>
        ) : null}
      </div>

      {staffQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="space-y-3 p-5">
              <Skeleton className="h-10 w-40" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-full" />
            </Card>
          ))}
        </div>
      ) : staffList.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-atelier-brand-soft text-atelier-brand">
            <UsersThree size={26} weight="duotone" />
          </div>
          <strong className="text-base">Chưa có nhân viên nào</strong>
          <p className="text-xs text-atelier-muted">
            Thêm chuyên viên để khách hàng có thể chọn thợ và đặt lịch.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {staffList.map((stf) => (
            <Card
              key={stf.id}
              className="flex flex-col gap-4 p-5 transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-atelier-brand/25 bg-atelier-brand-soft font-display text-base font-bold text-atelier-brand">
                    {getInitials(stf.displayName)}
                  </div>
                  <div>
                    <div className="font-bold text-atelier-text">
                      {stf.displayName}
                    </div>
                    <div className="text-xs text-atelier-muted">
                      {stf.title ?? 'Chuyên viên'}
                    </div>
                  </div>
                </div>
                <Badge
                  variant={
                    stf.isBookable && stf.isActive ? 'success' : 'muted'
                  }
                >
                  {stf.isBookable && stf.isActive ? (
                    <>
                      <CheckCircle size={12} weight="fill" />
                      Đang nhận lịch
                    </>
                  ) : (
                    'Tạm ngưng'
                  )}
                </Badge>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-medium text-atelier-muted">
                <MapPin size={15} weight="duotone" className="text-atelier-brand" />
                {stf.branch.name}
              </div>

              <div className="mt-auto border-t border-atelier-border pt-3">
                <div className="mb-2 text-[10.5px] font-bold tracking-wider text-atelier-muted uppercase">
                  Dịch vụ phụ trách ({stf.staffServices.length})
                </div>
                {stf.staffServices.length === 0 ? (
                  <span className="text-xs text-atelier-muted">
                    Chưa gán dịch vụ nào
                  </span>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {stf.staffServices.slice(0, 4).map((s) => (
                      <Badge key={s.serviceId} variant="muted">
                        <Scissors size={11} />
                        {s.service.name}
                      </Badge>
                    ))}
                    {stf.staffServices.length > 4 ? (
                      <Badge variant="brand">
                        +{stf.staffServices.length - 4}
                      </Badge>
                    ) : null}
                  </div>
                )}

                <div className="mt-3 border-t border-atelier-border pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[10.5px] font-bold tracking-wider text-atelier-muted uppercase">
                      Portfolio ({stf.portfolioImages?.length ?? 0})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPortfolioStaffId(stf.id);
                        setPhotoUrl('');
                        setPhotoCaption('');
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-atelier-brand hover:underline"
                    >
                      <ImageIcon size={13} weight="duotone" />
                      Thêm ảnh
                    </button>
                  </div>
                  {(stf.portfolioImages ?? []).length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {(stf.portfolioImages ?? []).map((img) => (
                        <div
                          key={img.id}
                          className="group relative h-14 w-14 overflow-hidden rounded-lg border border-atelier-border"
                        >
                          <img
                            src={img.url}
                            alt={img.caption ?? stf.displayName}
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              deletePhotoMutation.mutate({
                                staffId: stf.id,
                                imageId: img.id,
                              })
                            }
                            aria-label="Xóa ảnh"
                            className="absolute inset-0 flex items-center justify-center bg-black/60 text-white opacity-0 transition group-hover:opacity-100"
                          >
                            <Trash size={14} weight="bold" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-atelier-muted">
                      Chưa có ảnh mẫu tóc
                    </span>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <DialogModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Thêm nhân viên mới"
        description="Tạo hồ sơ thợ / stylist cho chi nhánh."
      >
        <div className="space-y-4">
          <div>
            <label
              htmlFor="staff-branch"
              className="mb-1.5 block text-xs font-bold"
            >
              Chi nhánh làm việc
            </label>
            <select
              id="staff-branch"
              value={branchId || bizQuery.data?.branches?.[0]?.id || ''}
              onChange={(e) => setBranchId(e.target.value)}
              className="h-10 w-full rounded-xl border border-atelier-border-strong bg-atelier-surface px-3 text-sm text-atelier-text outline-none focus:border-atelier-brand"
            >
              {(bizQuery.data?.branches ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="staff-name"
              className="mb-1.5 block text-xs font-bold"
            >
              Tên hiển thị
            </label>
            <Input
              id="staff-name"
              placeholder="VD: Thợ Đức"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
          <div>
            <label
              htmlFor="staff-title"
              className="mb-1.5 block text-xs font-bold"
            >
              Chức danh (tùy chọn)
            </label>
            <Input
              id="staff-title"
              placeholder="VD: Senior Barber / Colorist"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button
              disabled={!displayName.trim() || createStaffMutation.isPending}
              onClick={() => createStaffMutation.mutate()}
            >
              <Plus size={15} weight="bold" />
              {createStaffMutation.isPending ? 'Đang thêm...' : 'Thêm nhân viên'}
            </Button>
          </div>
        </div>
      </DialogModal>

      <DialogModal
        open={Boolean(portfolioStaffId)}
        onOpenChange={(open) => {
          if (!open) setPortfolioStaffId(null);
        }}
        title="Thêm ảnh tác phẩm (Portfolio)"
        description="Ảnh mẫu tóc sẽ hiển thị trực tiếp khi khách chọn chuyên viên trên ứng dụng Bookly."
      >
        <div className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-bold">
              Đường dẫn ảnh (URL https://...)
            </label>
            <Input
              placeholder="https://images.unsplash.com/..."
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">
              Mô tả kiểu tóc (tùy chọn)
            </label>
            <Input
              placeholder="VD: Mid Skin Fade & Textured Crop"
              value={photoCaption}
              onChange={(e) => setPhotoCaption(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setPortfolioStaffId(null)}
            >
              Hủy
            </Button>
            <Button
              disabled={!photoUrl.trim() || addPhotoMutation.isPending}
              onClick={() => addPhotoMutation.mutate()}
            >
              {addPhotoMutation.isPending ? 'Đang lưu...' : 'Lưu ảnh'}
            </Button>
          </div>
        </div>
      </DialogModal>
    </div>
  );
}
