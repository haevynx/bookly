import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BusinessCategory, BusinessMemberRole } from '@bookly/shared-types';
import { toast } from 'sonner';
import {
  Add,
  Gallery,
  Key,
  Logout,
  NotificationBing,
  People,
  Setting2,
  ShieldTick,
  Shop,
  Trash,
  User,
} from '../../components/ui/Icons';
import {
  isVideoUrl,
  MediaDropzone,
} from '../../components/ui/MediaUploader';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DialogModal,
  Input,
  SegmentedTabs,
  SelectField,
  Skeleton,
  SwitchToggle,
  Textarea,
} from '../../components/ui/primitives';
import {
  getSoundAlertEnabled,
  setSoundAlertEnabled,
} from '../../lib/preferences';
import { adminApi, resolveAdminMediaUrl } from '../../shared/api/adminApi';
import { useAdminAuthStore } from '../../shared/store/useAdminAuthStore';

export function SettingsPage({
  businessId,
  isOwner,
}: {
  businessId: string | null;
  isOwner: boolean;
}) {
  const queryClient = useQueryClient();
  const user = useAdminAuthStore((s) => s.user);
  const clearSession = useAdminAuthStore((s) => s.clearSession);

  const [activeTab, setActiveTab] = useState<'brand' | 'members' | 'account'>(
    isOwner && businessId ? 'brand' : 'account',
  );

  // Brand Profile State
  const [bizName, setBizName] = useState('');
  const [bizCategory, setBizCategory] = useState<BusinessCategory>(
    BusinessCategory.BARBER_SHOP,
  );
  const [bizPhone, setBizPhone] = useState('');
  const [bizEmail, setBizEmail] = useState('');
  const [bizDesc, setBizDesc] = useState('');
  const [bizLogoUrl, setBizLogoUrl] = useState('');
  const [bizCoverUrl, setBizCoverUrl] = useState('');

  // Add Member Modal
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState<BusinessMemberRole>(
    BusinessMemberRole.STAFF,
  );
  const [memberBranchId, setMemberBranchId] = useState('');
  const [removeMemberTarget, setRemoveMemberTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  // Personal Profile & Security State
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [logoutAllConfirmOpen, setLogoutAllConfirmOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    getSoundAlertEnabled(),
  );
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const uploadAvatarMutation = useMutation({
    mutationFn: (dataUrl: string) => adminApi.uploadMyAvatar(dataUrl),
    onSuccess: (updated) => {
      useAdminAuthStore.getState().setUser(updated);
      toast.success('Đã cập nhật ảnh đại diện');
    },
    onError: (err) => toast.error(err.message),
  });

  const removeAvatarMutation = useMutation({
    mutationFn: () => adminApi.removeMyAvatar(),
    onSuccess: (updated) => {
      useAdminAuthStore.getState().setUser(updated);
      toast.success('Đã gỡ ảnh đại diện');
    },
    onError: (err) => toast.error(err.message),
  });

  const handleAvatarSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      toast.error('Avatar chỉ hỗ trợ ảnh JPG, PNG hoặc WebP');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Avatar phải nhỏ hơn 2 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        uploadAvatarMutation.mutate(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const businessQuery = useQuery({
    queryKey: ['admin-business', businessId],
    queryFn: () => adminApi.getBusinessWithBranches(businessId!),
    enabled: Boolean(businessId),
  });

  const membersQuery = useQuery({
    queryKey: ['admin-business-members', businessId],
    queryFn: () => adminApi.listBusinessMembers(businessId!),
    enabled: Boolean(businessId && isOwner),
  });

  useEffect(() => {
    const biz = businessQuery.data;
    if (!biz) return;
    setBizName(biz.name ?? '');
    setBizCategory(biz.category ?? BusinessCategory.BARBER_SHOP);
    setBizPhone(biz.phone ?? '');
    setBizEmail(biz.email ?? '');
    setBizDesc(biz.description ?? '');
    setBizLogoUrl(biz.logoUrl ?? '');
    setBizCoverUrl(biz.coverUrl ?? '');
  }, [businessQuery.data]);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName ?? '');
      setPhone(user.phone ?? '');
    }
  }, [user]);

  const updateBusinessMutation = useMutation({
    mutationFn: () =>
      adminApi.updateBusiness(businessId!, {
        name: bizName.trim(),
        category: bizCategory,
        phone: bizPhone.trim() || undefined,
        email: bizEmail.trim() || undefined,
        description: bizDesc.trim() || undefined,
        logoUrl: bizLogoUrl.trim() || undefined,
        coverUrl: bizCoverUrl.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Đã cập nhật hồ sơ thương hiệu');
      void queryClient.invalidateQueries({
        queryKey: ['admin-business', businessId],
      });
    },
    onError: (err) => toast.error(err.message),
  });

  const addMemberMutation = useMutation({
    mutationFn: () =>
      adminApi.addBusinessMember(businessId!, {
        email: memberEmail.trim().toLowerCase(),
        role: memberRole,
        branchId:
          memberRole === BusinessMemberRole.STAFF && memberBranchId
            ? memberBranchId
            : undefined,
      }),
    onSuccess: (added) => {
      toast.success(`Đã cấp quyền cho ${added.user.fullName}`);
      setAddMemberOpen(false);
      setMemberEmail('');
      setMemberBranchId('');
      void queryClient.invalidateQueries({
        queryKey: ['admin-business-members', businessId],
      });
    },
    onError: (err) => toast.error(err.message),
  });

  const removeMemberMutation = useMutation({
    mutationFn: (memberId: string) =>
      adminApi.removeBusinessMember(businessId!, memberId),
    onSuccess: () => {
      toast.success('Đã thu hồi quyền truy cập của thành viên');
      setRemoveMemberTarget(null);
      void queryClient.invalidateQueries({
        queryKey: ['admin-business-members', businessId],
      });
    },
    onError: (err) => toast.error(err.message),
  });

  const updateProfileMutation = useMutation({
    mutationFn: () =>
      adminApi.updateMe({
        fullName: fullName.trim(),
        phone: phone.trim() || undefined,
      }),
    onSuccess: (updated) => {
      useAdminAuthStore.getState().setUser(updated);
      toast.success('Đã cập nhật hồ sơ cá nhân');
    },
    onError: (err) => toast.error(err.message),
  });

  const changePasswordMutation = useMutation({
    mutationFn: () =>
      adminApi.changeMyPassword({
        currentPassword,
        newPassword,
      }),
    onSuccess: () => {
      toast.success(
        'Đổi mật khẩu thành công! Vui lòng đăng nhập lại bằng mật khẩu mới.',
      );
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      clearSession();
      queryClient.clear();
    },
    onError: (err) => toast.error(err.message),
  });

  const logoutAllMutation = useMutation({
    mutationFn: () => adminApi.logoutAll(),
    onSuccess: () => {
      toast.success('Đã thu hồi tất cả phiên đăng nhập trên mọi thiết bị');
      clearSession();
      queryClient.clear();
    },
    onError: (err) => toast.error(err.message),
  });

  const tabs = [
    ...(isOwner && businessId
      ? [
          {
            key: 'brand' as const,
            label: 'Hồ sơ thương hiệu',
            icon: <Shop size={15} color="currentColor" />,
          },
          {
            key: 'members' as const,
            label: `Thành viên (${membersQuery.data?.length ?? 0})`,
            icon: <People size={15} color="currentColor" />,
          },
        ]
      : []),
    {
      key: 'account' as const,
      label: 'Tài khoản & Bảo mật',
      icon: <ShieldTick size={15} color="currentColor" />,
    },
  ];

  const handleToggleSound = (checked: boolean) => {
    setSoundEnabled(checked);
    setSoundAlertEnabled(checked);
    toast.success(
      checked
        ? 'Đã bật chuông thông báo khi có lịch hẹn mới'
        : 'Đã tắt âm thanh thông báo',
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
            WORKSPACE &amp; SECURITY SETTINGS
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-atelier-text">
            Cài đặt Cửa hàng &amp; Tài khoản
          </h1>
          <p className="mt-1 text-sm text-atelier-muted">
            Quản lý nhận diện thương hiệu, phân quyền nhân sự nội bộ và bảo mật
            tài khoản cá nhân
          </p>
        </div>

        <SegmentedTabs
          value={activeTab}
          onChange={setActiveTab}
          ariaLabel="Tab cài đặt"
          items={tabs}
        />
      </div>

      {/* ================= TAB 1: BRAND PROFILE ================= */}
      {activeTab === 'brand' && businessId && isOwner ? (
        <Card className="p-6">
          <div className="mb-5 flex items-center gap-2.5 border-b border-border pb-4">
            <Setting2
              size={20}
              color="currentColor"
              variant="Bulk"
              className="text-accent"
            />
            <div>
              <h2 className="font-display text-base font-bold text-foreground">
                Thông tin thương hiệu hiển thị trên Bookly App
              </h2>
              <p className="text-xs text-muted">
                Các thông tin này sẽ đồng bộ ngay lập tức lên ứng dụng đặt lịch của
                khách hàng.
              </p>
            </div>
          </div>

          {businessQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (bizName.trim()) updateBusinessMutation.mutate();
              }}
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">
                    Tên cửa hàng / Chuỗi thương hiệu *
                  </label>
                  <Input
                    value={bizName}
                    onChange={(e) => setBizName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">
                    Loại hình kinh doanh
                  </label>
                  <SelectField
                    value={bizCategory}
                    onChange={(v) => setBizCategory(v as BusinessCategory)}
                    options={[
                      {
                        value: BusinessCategory.BARBER_SHOP,
                        label: 'Barber Shop (Tóc nam)',
                      },
                      {
                        value: BusinessCategory.HAIR_SALON,
                        label: 'Hair Salon (Tóc nữ / Unisex)',
                      },
                      {
                        value: BusinessCategory.BOTH,
                        label: 'Cả Barber Shop & Hair Salon',
                      },
                    ]}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">
                    Hotline thương hiệu
                  </label>
                  <Input
                    value={bizPhone}
                    onChange={(e) => setBizPhone(e.target.value)}
                    placeholder="028 3822 1234"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">
                    Email liên hệ
                  </label>
                  <Input
                    type="email"
                    value={bizEmail}
                    onChange={(e) => setBizEmail(e.target.value)}
                    placeholder="contact@barber.vn"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2.5 rounded-[16px] border border-border bg-surface-secondary/30 p-4">
                  <label className="block text-xs font-bold text-foreground">
                    Logo thương hiệu
                  </label>
                  {bizLogoUrl ? (
                    <div className="flex items-center gap-3">
                      <img
                        src={resolveAdminMediaUrl(bizLogoUrl) ?? bizLogoUrl}
                        alt="Logo thương hiệu"
                        className="h-14 w-14 rounded-[12px] border border-border object-cover"
                      />
                      <Button
                        size="sm"
                        variant="dangerSoft"
                        onClick={() => setBizLogoUrl('')}
                      >
                        <Trash size={13} color="currentColor" />
                        Gỡ logo
                      </Button>
                    </div>
                  ) : null}
                  <MediaDropzone
                    folder="branding"
                    accept="image"
                    compact
                    label="Tải logo từ máy tính"
                    hint="PNG, JPG, WebP ≤10MB"
                    onUploaded={(up) => setBizLogoUrl(up.url)}
                  />
                  <Input
                    value={bizLogoUrl}
                    onChange={(e) => setBizLogoUrl(e.target.value)}
                    placeholder="Hoặc dán URL logo..."
                  />
                </div>

                <div className="space-y-2.5 rounded-[16px] border border-border bg-surface-secondary/30 p-4">
                  <label className="block text-xs font-bold text-foreground">
                    Ảnh bìa / Video giới thiệu (Cover)
                  </label>
                  {bizCoverUrl ? (
                    <div className="relative overflow-hidden rounded-[12px] border border-border">
                      {isVideoUrl(bizCoverUrl) ? (
                        <video
                          src={resolveAdminMediaUrl(bizCoverUrl) ?? bizCoverUrl}
                          controls
                          muted
                          playsInline
                          className="h-28 w-full bg-black object-cover"
                        />
                      ) : (
                        <img
                          src={resolveAdminMediaUrl(bizCoverUrl) ?? bizCoverUrl}
                          alt="Ảnh bìa thương hiệu"
                          className="h-28 w-full object-cover"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => setBizCoverUrl('')}
                        className="absolute top-2 right-2 rounded-[8px] bg-black/75 p-1.5 text-white hover:bg-rose-600"
                        aria-label="Gỡ ảnh bìa"
                      >
                        <Trash size={13} color="currentColor" />
                      </button>
                    </div>
                  ) : null}
                  <MediaDropzone
                    folder="branding"
                    accept="image-video"
                    compact
                    label="Tải ảnh bìa / video giới thiệu"
                    hint="Ảnh ≤10MB · Video MP4/WebM/MOV ≤50MB"
                    onUploaded={(up) => setBizCoverUrl(up.url)}
                  />
                  <Input
                    value={bizCoverUrl}
                    onChange={(e) => setBizCoverUrl(e.target.value)}
                    placeholder="Hoặc dán URL ảnh / video bìa..."
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  Giới thiệu cửa hàng
                </label>
                <Textarea
                  rows={3}
                  value={bizDesc}
                  onChange={(e) => setBizDesc(e.target.value)}
                  placeholder="Phong cách cắt tóc, điểm nổi bật, không gian phục vụ..."
                />
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="submit"
                  variant="brand"
                  disabled={!bizName.trim() || updateBusinessMutation.isPending}
                >
                  {updateBusinessMutation.isPending
                    ? 'Đang lưu...'
                    : 'Lưu hồ sơ thương hiệu'}
                </Button>
              </div>
            </form>
          )}
        </Card>
      ) : null}

      {/* ================= TAB 2: BUSINESS MEMBERS & RBAC ================= */}
      {activeTab === 'members' && businessId && isOwner ? (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4">
            <div>
              <h2 className="font-display text-base font-bold text-foreground">
                Tài khoản quản trị &amp; Lễ tân / Thợ
              </h2>
              <p className="text-xs text-muted">
                Cấp quyền đăng nhập Web Admin cho đồng sáng lập (OWNER) hoặc
                lễ tân/thợ theo chi nhánh (STAFF).
              </p>
            </div>
            <Button variant="brand" size="sm" onClick={() => setAddMemberOpen(true)}>
              <Add size={15} color="currentColor" />
              Thêm tài khoản thành viên
            </Button>
          </div>

          {membersQuery.isLoading ? (
            <div className="space-y-3 p-6">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : (membersQuery.data ?? []).length === 0 ? (
            <div className="p-10 text-center text-sm text-muted">
              Chưa có thành viên nào.
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {(membersQuery.data ?? []).map((m) => {
                const isSelf = m.user.id === user?.id;
                return (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"
                  >
                    <div className="flex items-center gap-3">
                      <Avatar name={m.user.fullName} size="sm" />
                      <div>
                        <div className="flex items-center gap-2 font-bold text-foreground">
                          <span>{m.user.fullName}</span>
                          {isSelf ? <Badge variant="muted">Bạn</Badge> : null}
                          <Badge
                            variant={
                              m.role === BusinessMemberRole.OWNER
                                ? 'brand'
                                : 'info'
                            }
                          >
                            {m.role === BusinessMemberRole.OWNER
                              ? 'Chủ cửa hàng'
                              : 'Nhân viên / Lễ tân'}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted">
                          {m.user.email}
                          {m.branch ? ` · Chi nhánh: ${m.branch.name}` : ' · Toàn bộ chi nhánh'}
                        </div>
                      </div>
                    </div>

                    {!isSelf ? (
                      <Button
                        size="sm"
                        variant="dangerSoft"
                        onClick={() =>
                          setRemoveMemberTarget({
                            id: m.id,
                            name: m.user.fullName,
                          })
                        }
                      >
                        <Trash size={14} color="currentColor" />
                        Thu hồi quyền
                      </Button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      ) : null}

      {/* ================= TAB 3: PERSONAL ACCOUNT & SECURITY ================= */}
      {activeTab === 'account' ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="p-6">
            <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-foreground">
              <User size={18} color="currentColor" variant="Bulk" className="text-accent" />
              Hồ sơ cá nhân
            </h2>

            {/* Personal Avatar Upload */}
            <div className="mb-5 flex flex-wrap items-center gap-4 rounded-[14px] border border-border bg-surface-secondary/40 p-3.5">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleAvatarSelect}
              />
              {user?.avatarUrl ? (
                <img
                  src={resolveAdminMediaUrl(user.avatarUrl) ?? user.avatarUrl}
                  alt={user.fullName}
                  className="h-14 w-14 rounded-full border border-border object-cover"
                />
              ) : (
                <Avatar name={user?.fullName ?? 'Admin'} size="lg" />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-foreground">
                  Ảnh đại diện tài khoản
                </div>
                <div className="text-[11px] text-muted">
                  Hỗ trợ JPG, PNG, WebP · Tối đa 2 MB
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={uploadAvatarMutation.isPending}
                    onClick={() => avatarInputRef.current?.click()}
                  >
                    <Gallery size={13} color="currentColor" />
                    {uploadAvatarMutation.isPending ? 'Đang tải...' : 'Tải ảnh lên'}
                  </Button>
                  {user?.avatarUrl ? (
                    <Button
                      size="sm"
                      variant="dangerSoft"
                      disabled={removeAvatarMutation.isPending}
                      onClick={() => removeAvatarMutation.mutate()}
                    >
                      Gỡ ảnh
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (fullName.trim()) updateProfileMutation.mutate();
              }}
              className="space-y-4"
            >
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  Email đăng nhập
                </label>
                <Input value={user?.email ?? ''} disabled />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  Họ và tên *
                </label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  Số điện thoại
                </label>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0909123456"
                />
              </div>
              <div className="flex justify-end">
                <Button
                  type="submit"
                  variant="brand"
                  disabled={!fullName.trim() || updateProfileMutation.isPending}
                >
                  {updateProfileMutation.isPending
                    ? 'Đang lưu...'
                    : 'Cập nhật hồ sơ'}
                </Button>
              </div>
            </form>

            {/* Real-time Sound Alert Preference */}
            <div className="mt-6 flex items-center justify-between gap-3 rounded-[14px] border border-border bg-surface-secondary/45 p-4">
              <div className="flex items-center gap-3">
                <NotificationBing
                  size={18}
                  color="currentColor"
                  variant="Bulk"
                  className="text-accent"
                />
                <div>
                  <div className="text-xs font-bold text-foreground">
                    Âm thanh báo lịch hẹn &amp; tin nhắn mới
                  </div>
                  <div className="text-[11px] text-muted">
                    Phát tiếng chuông nhẹ + thông báo nổi khi khách đặt lịch mới
                  </div>
                </div>
              </div>
              <SwitchToggle
                checked={soundEnabled}
                onCheckedChange={handleToggleSound}
                ariaLabel="Bật tắt âm thanh thông báo"
              />
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-foreground">
              <Key size={18} color="currentColor" variant="Bulk" className="text-accent" />
              Đổi mật khẩu &amp; Phiên đăng nhập
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newPassword.length < 8) {
                  toast.error('Mật khẩu mới cần tối thiểu 8 ký tự');
                  return;
                }
                if (newPassword !== confirmPassword) {
                  toast.error('Xác nhận mật khẩu mới không khớp');
                  return;
                }
                changePasswordMutation.mutate();
              }}
              className="space-y-4"
            >
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  Mật khẩu hiện tại *
                </label>
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  Mật khẩu mới (tối thiểu 8 ký tự) *
                </label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  Nhập lại mật khẩu mới *
                </label>
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
              <div className="flex justify-end">
                <Button
                  type="submit"
                  variant="brand"
                  disabled={
                    !currentPassword ||
                    !newPassword ||
                    changePasswordMutation.isPending
                  }
                >
                  {changePasswordMutation.isPending
                    ? 'Đang đổi mật khẩu...'
                    : 'Đổi mật khẩu'}
                </Button>
              </div>
            </form>

            <div className="mt-6 flex items-center justify-between gap-3 rounded-[14px] border border-rose-500/25 bg-rose-500/5 p-4">
              <div>
                <div className="text-xs font-bold text-foreground">
                  Đăng xuất khỏi tất cả thiết bị
                </div>
                <div className="text-[11px] text-muted">
                  Thu hồi toàn bộ Refresh Token đang hoạt động trên Web và Mobile
                </div>
              </div>
              <Button
                size="sm"
                variant="dangerSoft"
                onClick={() => setLogoutAllConfirmOpen(true)}
              >
                <Logout size={14} color="currentColor" />
                Đăng xuất hết
              </Button>
            </div>
          </Card>
        </div>
      ) : null}

      {/* Add Member Modal */}
      <DialogModal
        open={addMemberOpen}
        onOpenChange={setAddMemberOpen}
        title="Mời thành viên quản trị / nhân viên"
        description="Nhập email tài khoản Bookly đã đăng ký để cấp quyền truy cập vào cổng quản trị cửa hàng."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (memberEmail.trim()) addMemberMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              Email tài khoản *
            </label>
            <Input
              type="email"
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              placeholder="nhanvien@bookly.vn"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              Vai trò
            </label>
            <SelectField
              value={memberRole}
              onChange={(v) => setMemberRole(v as BusinessMemberRole)}
              options={[
                {
                  value: BusinessMemberRole.STAFF,
                  label: 'Nhân viên / Lễ tân (STAFF)',
                },
                {
                  value: BusinessMemberRole.OWNER,
                  label: 'Chủ sở hữu (OWNER — Toàn quyền)',
                },
              ]}
            />
          </div>
          {memberRole === BusinessMemberRole.STAFF ? (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                Giới hạn chi nhánh phụ trách (tùy chọn)
              </label>
              <SelectField
                value={memberBranchId}
                onChange={setMemberBranchId}
                options={[
                  { value: '', label: 'Tất cả chi nhánh' },
                  ...(businessQuery.data?.branches ?? []).map((b) => ({
                    value: b.id,
                    label: b.name,
                  })),
                ]}
              />
            </div>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setAddMemberOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="brand"
              disabled={!memberEmail.trim() || addMemberMutation.isPending}
            >
              {addMemberMutation.isPending ? 'Đang cấp quyền...' : 'Cấp quyền ngay'}
            </Button>
          </div>
        </form>
      </DialogModal>

      {/* Confirm Remove Member */}
      <ConfirmDialog
        open={Boolean(removeMemberTarget)}
        onOpenChange={(open) => {
          if (!open) setRemoveMemberTarget(null);
        }}
        status="danger"
        title={`Thu hồi quyền của "${removeMemberTarget?.name ?? ''}"?`}
        description="Người này sẽ không còn truy cập được vào cổng quản trị của cửa hàng."
        confirmLabel="Thu hồi quyền"
        isLoading={removeMemberMutation.isPending}
        onConfirm={() => {
          if (removeMemberTarget) {
            removeMemberMutation.mutate(removeMemberTarget.id);
          }
        }}
      />

      {/* Confirm Logout All */}
      <ConfirmDialog
        open={logoutAllConfirmOpen}
        onOpenChange={setLogoutAllConfirmOpen}
        status="danger"
        title="Đăng xuất khỏi tất cả thiết bị?"
        description="Mọi phiên đăng nhập trên trình duyệt và điện thoại sẽ bị thu hồi ngay lập tức."
        confirmLabel="Đăng xuất toàn bộ"
        isLoading={logoutAllMutation.isPending}
        onConfirm={() => logoutAllMutation.mutate()}
      />
    </div>
  );
}
