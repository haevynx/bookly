import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Add,
  Calendar,
  CalendarRemove,
  Gallery,
  People,
  Scissor,
  Setting2,
  Shop,
  Trash,
} from '../../components/ui/Icons';
import { toast } from 'sonner';
import {
  MediaDropzone,
  MediaLightboxModal,
  MediaTile,
} from '../../components/ui/MediaUploader';
import { PaginationBar } from '../../components/ui/PaginationBar';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DatePickerField,
  DialogModal,
  Input,
  SearchInput,
  SegmentedTabs,
  SelectField,
  SheetDrawer,
  Skeleton,
  Switch,
} from '../../components/ui/primitives';
import { getInitials } from '../../lib/utils';
import { adminApi, type AdminStaffItem } from '../../shared/api/adminApi';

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

export function StaffPage({
  businessId,
  isOwner,
}: {
  businessId: string;
  isOwner: boolean;
}) {
  const queryClient = useQueryClient();
  const [branchFilter, setBranchFilter] = useState('');
  const [staffSearch, setStaffSearch] = useState('');
  const [bookableFilter, setBookableFilter] = useState<'all' | 'yes' | 'no'>(
    'all',
  );
  const [staffPage, setStaffPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [title, setTitle] = useState('');
  const [branchId, setBranchId] = useState('');

  // Drawer state
  const [selectedStaff, setSelectedStaff] = useState<AdminStaffItem | null>(
    null,
  );
  const [drawerTab, setDrawerTab] = useState<
    'schedule' | 'services' | 'timeoff' | 'portfolio'
  >('schedule');

  // Schedule draft
  const [schedDraft, setSchedDraft] = useState<
    Record<
      number,
      {
        isWorking: boolean;
        startTime: string;
        endTime: string;
        breakStartTime: string;
        breakEndTime: string;
      }
    >
  >({});

  // Services draft
  const [assignedServiceIds, setAssignedServiceIds] = useState<string[]>([]);

  // Time-off form
  const [timeOffDate, setTimeOffDate] = useState('');
  const [timeOffReason, setTimeOffReason] = useState('');

  // Portfolio form
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [portfolioCaption, setPortfolioCaption] = useState('');
  const [zoomPortfolioUrl, setZoomPortfolioUrl] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'timeOff'; id: string; label: string }
    | { kind: 'portfolio'; id: string; label: string }
    | null
  >(null);

  const businessQuery = useQuery({
    queryKey: ['admin-business', businessId],
    queryFn: () => adminApi.getBusinessWithBranches(businessId),
  });

  const staffQuery = useQuery({
    queryKey: ['admin-staff', businessId],
    queryFn: () => adminApi.listStaff(businessId),
  });

  const baseServicesQuery = useQuery({
    queryKey: ['admin-base-services', businessId],
    queryFn: () => adminApi.listBaseServices(businessId),
    enabled: Boolean(selectedStaff),
  });

  const staffScheduleQuery = useQuery({
    queryKey: ['admin-staff-schedule', businessId, selectedStaff?.id],
    queryFn: () => adminApi.listStaffSchedules(businessId, selectedStaff!.id),
    enabled: Boolean(selectedStaff),
  });

  const staffTimeOffsQuery = useQuery({
    queryKey: ['admin-staff-timeoffs', businessId, selectedStaff?.id],
    queryFn: () => adminApi.listStaffTimeOffs(businessId, selectedStaff!.id),
    enabled: Boolean(selectedStaff),
  });

  useEffect(() => {
    if (!selectedStaff) return;
    setAssignedServiceIds(selectedStaff.staffServices.map((s) => s.serviceId));
  }, [selectedStaff]);

  useEffect(() => {
    const next: typeof schedDraft = {};
    for (const wd of WEEKDAYS) {
      const found = (staffScheduleQuery.data ?? []).find(
        (s) => s.dayOfWeek === wd.dayOfWeek,
      );
      next[wd.dayOfWeek] = {
        isWorking: found?.isWorking ?? true,
        startTime: minsToHHMM(found?.startMinute ?? null, '09:00'),
        endTime: minsToHHMM(found?.endMinute ?? null, '20:00'),
        breakStartTime: minsToHHMM(found?.breakStartMinute ?? null, '12:00'),
        breakEndTime: minsToHHMM(found?.breakEndMinute ?? null, '13:00'),
      };
    }
    setSchedDraft(next);
  }, [staffScheduleQuery.data, selectedStaff?.id]);

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createStaff(businessId, {
        branchId: branchId || businessQuery.data?.branches[0]?.id || '',
        displayName: displayName.trim(),
        title: title.trim() || undefined,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['admin-staff', businessId],
      });
      setCreateOpen(false);
      setDisplayName('');
      setTitle('');
      toast.success('Đã thêm chuyên viên mới');
    },
    onError: (err) => toast.error(err.message),
  });

  const saveScheduleMutation = useMutation({
    mutationFn: () =>
      adminApi.upsertStaffSchedules(
        businessId,
        selectedStaff!.id,
        WEEKDAYS.map((wd) => {
          const r = schedDraft[wd.dayOfWeek];
          return {
            dayOfWeek: wd.dayOfWeek,
            isWorking: r?.isWorking ?? true,
            startTime: r?.isWorking ? r.startTime : null,
            endTime: r?.isWorking ? r.endTime : null,
            breakStartTime: r?.isWorking && r.breakStartTime ? r.breakStartTime : null,
            breakEndTime: r?.isWorking && r.breakEndTime ? r.breakEndTime : null,
          };
        }),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['admin-staff-schedule', businessId, selectedStaff?.id],
      });
      toast.success('Đã lưu ca làm việc của chuyên viên');
    },
    onError: (err) => toast.error(err.message),
  });

  const saveServicesMutation = useMutation({
    mutationFn: () =>
      adminApi.assignStaffServices(
        businessId,
        selectedStaff!.id,
        assignedServiceIds.map((serviceId) => ({ serviceId })),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['admin-staff', businessId],
      });
      toast.success('Đã cập nhật kỹ năng dịch vụ');
    },
    onError: (err) => toast.error(err.message),
  });

  const addTimeOffMutation = useMutation({
    mutationFn: () =>
      adminApi.createStaffTimeOff(businessId, selectedStaff!.id, {
        startAt: new Date(`${timeOffDate}T00:00:00+07:00`).toISOString(),
        endAt: new Date(`${timeOffDate}T23:59:59+07:00`).toISOString(),
        reason: timeOffReason.trim() || 'Nghỉ phép cá nhân',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['admin-staff-timeoffs', businessId, selectedStaff?.id],
      });
      setTimeOffDate('');
      setTimeOffReason('');
      toast.success('Đã thêm lịch nghỉ phép');
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteTimeOffMutation = useMutation({
    mutationFn: (id: string) =>
      adminApi.deleteStaffTimeOff(businessId, selectedStaff!.id, id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['admin-staff-timeoffs', businessId, selectedStaff?.id],
      });
      toast.success('Đã xóa lịch nghỉ phép');
    },
    onError: (err) => toast.error(err.message),
  });

  const addPortfolioMutation = useMutation({
    mutationFn: () =>
      adminApi.addStaffPortfolioImage(businessId, selectedStaff!.id, {
        url: portfolioUrl.trim(),
        caption: portfolioCaption.trim() || undefined,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['admin-staff', businessId],
      });
      setPortfolioUrl('');
      setPortfolioCaption('');
      toast.success('Đã thêm ảnh vào Portfolio');
    },
    onError: (err) => toast.error(err.message),
  });

  const deletePortfolioMutation = useMutation({
    mutationFn: (imageId: string) =>
      adminApi.deleteStaffPortfolioImage(
        businessId,
        selectedStaff!.id,
        imageId,
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['admin-staff', businessId],
      });
      toast.success('Đã xóa ảnh Portfolio');
    },
    onError: (err) => toast.error(err.message),
  });

  const allStaff = staffQuery.data ?? [];
  const visibleStaff = allStaff.filter((s) => {
    if (branchFilter && s.branch.id !== branchFilter) return false;
    if (bookableFilter === 'yes' && !s.isBookable) return false;
    if (bookableFilter === 'no' && s.isBookable) return false;
    const q = staffSearch.trim().toLowerCase();
    if (
      q &&
      !`${s.displayName} ${s.title ?? ''} ${s.branch.name}`
        .toLowerCase()
        .includes(q)
    ) {
      return false;
    }
    return true;
  });

  const STAFF_PAGE_SIZE = 6;
  const staffTotalPages = Math.max(
    1,
    Math.ceil(visibleStaff.length / STAFF_PAGE_SIZE),
  );
  const safeStaffPage = Math.min(staffPage, staffTotalPages);
  const pagedStaff = visibleStaff.slice(
    (safeStaffPage - 1) * STAFF_PAGE_SIZE,
    safeStaffPage * STAFF_PAGE_SIZE,
  );

  const liveSelectedStaff = selectedStaff
    ? (allStaff.find((s) => s.id === selectedStaff.id) ?? selectedStaff)
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
            TEAM, SHIFTS &amp; PORTFOLIO
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-atelier-text sm:text-3xl">
            Đội ngũ &amp; Ca làm việc
          </h1>
          <p className="mt-1 text-sm text-atelier-muted">
            Quản lý chuyên viên, phân công dịch vụ, ca làm việc hàng tuần, nghỉ
            phép và bộ sưu tập tác phẩm
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {isOwner ? (
            <Button variant="brand" onClick={() => setCreateOpen(true)}>
              <Add size={18} color="currentColor" variant="Linear" />
              <span>Thêm chuyên viên</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Staff Filter Bar */}
      <Card className="flex-row flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            value={staffSearch}
            onChange={(val) => {
              setStaffSearch(val);
              setStaffPage(1);
            }}
            placeholder="Tìm tên thợ, chức danh..."
            className="w-full sm:w-[220px]"
          />
          <SelectField
            value={branchFilter}
            onChange={(val) => {
              setBranchFilter(val);
              setStaffPage(1);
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
            value={bookableFilter}
            onChange={(val) => {
              setBookableFilter(val as 'all' | 'yes' | 'no');
              setStaffPage(1);
            }}
            ariaLabel="Lọc trạng thái nhận lịch"
            options={[
              { value: 'all', label: 'Mọi trạng thái' },
              { value: 'yes', label: 'Đang nhận lịch' },
              { value: 'no', label: 'Đang tạm ẩn' },
            ]}
            className="w-[175px]"
          />
        </div>
        <Badge variant="brand">{visibleStaff.length} chuyên viên</Badge>
      </Card>

      {staffQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-48 p-5">
              <Skeleton className="h-full w-full" />
            </Card>
          ))}
        </div>
      ) : visibleStaff.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 p-12 text-center text-sm text-atelier-muted">
          <People size={30} color="currentColor" variant="Bulk" />
          <span>Chưa có chuyên viên nào trong chi nhánh này.</span>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {pagedStaff.map((stf) => (
            <Card
              key={stf.id}
              className="flex flex-col justify-between gap-4 p-5 transition-colors hover:border-atelier-brand/40"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-atelier-brand-soft font-display text-sm font-bold text-atelier-brand">
                    {getInitials(stf.displayName)}
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-atelier-text">
                      {stf.displayName}
                    </h3>
                    <div className="text-xs text-atelier-muted">
                      {stf.title ?? 'Chuyên viên'} · {stf.branch.name}
                    </div>
                  </div>
                </div>
                <Badge variant={stf.isBookable ? 'success' : 'muted'}>
                  {stf.isBookable ? 'Nhận lịch' : 'Tạm ẩn'}
                </Badge>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {stf.staffServices.slice(0, 4).map((ss) => (
                  <span
                    key={ss.serviceId}
                    className="rounded-lg bg-atelier-subtle px-2 py-1 text-[11px] font-medium text-atelier-secondary-text"
                  >
                    {ss.service.name}
                  </span>
                ))}
                {stf.staffServices.length > 4 ? (
                  <span className="rounded-lg bg-atelier-subtle px-2 py-1 text-[11px] font-semibold text-atelier-muted">
                    +{stf.staffServices.length - 4}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center justify-between border-t border-atelier-border pt-3">
                <span className="text-xs text-atelier-muted">
                  {(stf.portfolioImages ?? []).length} ảnh tác phẩm
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSelectedStaff(stf);
                    setDrawerTab('schedule');
                  }}
                >
                  <Setting2 size={14} color="currentColor" variant="Bulk" />
                  <span>Quản lý ca &amp; hồ sơ</span>
                </Button>
              </div>
            </Card>
          ))}
          </div>
          <Card className="overflow-hidden">
            <PaginationBar
              page={safeStaffPage}
              totalPages={staffTotalPages}
              total={visibleStaff.length}
              pageSize={STAFF_PAGE_SIZE}
              onPageChange={setStaffPage}
              itemLabel="chuyên viên"
            />
          </Card>
        </div>
      )}

      {/* 4-Tab Staff Management Drawer */}
      <SheetDrawer
        open={Boolean(liveSelectedStaff)}
        onOpenChange={(open) => {
          if (!open) setSelectedStaff(null);
        }}
        title={liveSelectedStaff?.displayName ?? 'Hồ sơ chuyên viên'}
        description={
          liveSelectedStaff
            ? `${liveSelectedStaff.title ?? 'Chuyên viên'} · ${liveSelectedStaff.branch.name}`
            : undefined
        }
      >
        {liveSelectedStaff ? (
          <div className="space-y-4">
            <SegmentedTabs
              value={drawerTab}
              onChange={setDrawerTab}
              ariaLabel="Quản lý chuyên viên"
              fullWidth
              items={[
                {
                  key: 'schedule',
                  label: 'Ca làm',
                  icon: (
                    <Calendar
                      size={14}
                      color="currentColor"
                      variant={drawerTab === 'schedule' ? 'Bold' : 'Linear'}
                    />
                  ),
                },
                {
                  key: 'services',
                  label: 'Dịch vụ',
                  icon: (
                    <Scissor
                      size={14}
                      color="currentColor"
                      variant={drawerTab === 'services' ? 'Bold' : 'Linear'}
                    />
                  ),
                },
                {
                  key: 'timeoff',
                  label: 'Nghỉ phép',
                  icon: (
                    <CalendarRemove
                      size={14}
                      color="currentColor"
                      variant={drawerTab === 'timeoff' ? 'Bold' : 'Linear'}
                    />
                  ),
                },
                {
                  key: 'portfolio',
                  label: 'Ảnh mẫu',
                  icon: (
                    <Gallery
                      size={14}
                      color="currentColor"
                      variant={drawerTab === 'portfolio' ? 'Bold' : 'Linear'}
                    />
                  ),
                },
              ]}
            />

            {/* Tab 1: Weekly Shifts */}
            {drawerTab === 'schedule' ? (
              <div className="space-y-3">
                <div className="divide-y divide-atelier-border rounded-xl border border-atelier-border px-3">
                  {WEEKDAYS.map((wd) => {
                    const row = schedDraft[wd.dayOfWeek] ?? {
                      isWorking: true,
                      startTime: '09:00',
                      endTime: '20:00',
                      breakStartTime: '12:00',
                      breakEndTime: '13:00',
                    };
                    return (
                      <div key={wd.dayOfWeek} className="space-y-2 py-2.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={row.isWorking}
                              disabled={!isOwner}
                              onCheckedChange={(checked) =>
                                setSchedDraft((prev) => ({
                                  ...prev,
                                  [wd.dayOfWeek]: {
                                    ...row,
                                    isWorking: checked,
                                  },
                                }))
                              }
                            />
                            <span className="text-xs font-bold text-atelier-text">
                              {wd.label}
                            </span>
                          </div>
                          {row.isWorking ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="time"
                                disabled={!isOwner}
                                value={row.startTime}
                                onChange={(e) =>
                                  setSchedDraft((prev) => ({
                                    ...prev,
                                    [wd.dayOfWeek]: {
                                      ...row,
                                      startTime: e.target.value,
                                    },
                                  }))
                                }
                                className="h-7.5 rounded-lg border border-atelier-border bg-atelier-bg px-1.5 text-[11.5px] font-semibold"
                              />
                              <span className="text-[11px] text-atelier-muted">
                                –
                              </span>
                              <input
                                type="time"
                                disabled={!isOwner}
                                value={row.endTime}
                                onChange={(e) =>
                                  setSchedDraft((prev) => ({
                                    ...prev,
                                    [wd.dayOfWeek]: {
                                      ...row,
                                      endTime: e.target.value,
                                    },
                                  }))
                                }
                                className="h-7.5 rounded-lg border border-atelier-border bg-atelier-bg px-1.5 text-[11.5px] font-semibold"
                              />
                            </div>
                          ) : (
                            <Badge variant="muted">Ngày nghỉ</Badge>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {isOwner ? (
                  <Button
                    variant="brand"
                    className="w-full"
                    disabled={saveScheduleMutation.isPending}
                    onClick={() => saveScheduleMutation.mutate()}
                  >
                    {saveScheduleMutation.isPending
                      ? 'Đang lưu ca làm...'
                      : 'Lưu ca làm việc hàng tuần'}
                  </Button>
                ) : null}
              </div>
            ) : null}

            {/* Tab 2: Assigned Services */}
            {drawerTab === 'services' ? (
              <div className="space-y-3">
                <div className="space-y-2">
                  {(baseServicesQuery.data ?? []).map((svc) => {
                    const checked = assignedServiceIds.includes(svc.id);
                    return (
                      <label
                        key={svc.id}
                        className="flex cursor-pointer items-center justify-between rounded-xl border border-atelier-border px-3.5 py-2.5 hover:bg-atelier-subtle/40"
                      >
                        <div>
                          <div className="text-xs font-bold text-atelier-text">
                            {svc.name}
                          </div>
                          <div className="text-[11px] text-atelier-muted">
                            {svc.durationMinutes} phút
                          </div>
                        </div>
                        <Switch
                          checked={checked}
                          disabled={!isOwner}
                          onCheckedChange={(on) =>
                            setAssignedServiceIds((prev) =>
                              on
                                ? [...prev, svc.id]
                                : prev.filter((id) => id !== svc.id),
                            )
                          }
                        />
                      </label>
                    );
                  })}
                </div>
                {isOwner ? (
                  <Button
                    variant="brand"
                    className="w-full"
                    disabled={saveServicesMutation.isPending}
                    onClick={() => saveServicesMutation.mutate()}
                  >
                    {saveServicesMutation.isPending
                      ? 'Đang cập nhật...'
                      : 'Lưu danh sách dịch vụ'}
                  </Button>
                ) : null}
              </div>
            ) : null}

            {/* Tab 3: Time-Offs */}
            {drawerTab === 'timeoff' ? (
              <div className="space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (timeOffDate) addTimeOffMutation.mutate();
                  }}
                  className="space-y-2.5 rounded-xl border border-atelier-border p-3.5"
                >
                  <div className="text-xs font-bold text-atelier-text">
                    Đăng ký ngày nghỉ đột xuất
                  </div>
                  <DatePickerField
                    value={timeOffDate}
                    onChange={setTimeOffDate}
                    ariaLabel="Chọn ngày nghỉ phép"
                    className="w-full"
                  />
                  <Input
                    value={timeOffReason}
                    onChange={(e) => setTimeOffReason(e.target.value)}
                    placeholder="Lý do nghỉ (VD: Việc gia đình)"
                  />
                  <Button
                    type="submit"
                    variant="brand"
                    size="sm"
                    className="w-full"
                    disabled={!timeOffDate || addTimeOffMutation.isPending}
                  >
                    Thêm lịch nghỉ phép
                  </Button>
                </form>

                <div className="space-y-2">
                  {(staffTimeOffsQuery.data ?? []).length === 0 ? (
                    <p className="text-center text-xs text-atelier-muted">
                      Chưa có ngày nghỉ phép nào.
                    </p>
                  ) : (
                    (staffTimeOffsQuery.data ?? []).map((to) => (
                      <div
                        key={to.id}
                        className="flex items-center justify-between rounded-xl border border-atelier-border px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-bold text-atelier-text">
                            {new Date(to.startAt).toLocaleDateString('vi-VN')}
                          </div>
                          <div className="text-atelier-muted">
                            {to.reason ?? 'Nghỉ phép'}
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setDeleteTarget({
                              kind: 'timeOff',
                              id: to.id,
                              label: `${new Date(to.startAt).toLocaleDateString('vi-VN')} (${to.reason ?? 'Nghỉ phép'})`,
                            })
                          }
                        >
                          <Trash
                            size={15}
                            color="currentColor"
                            variant="Linear"
                            className="text-rose-500"
                          />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : null}

            {/* Tab 4: Portfolio (Images & Videos) */}
            {drawerTab === 'portfolio' ? (
              <div className="space-y-4">
                <div className="space-y-2.5 rounded-xl border border-atelier-border p-3.5">
                  <div className="text-xs font-bold text-atelier-text">
                    Tải lên Ảnh hoặc Video kiểu tóc tiêu biểu
                  </div>
                  <Input
                    value={portfolioCaption}
                    onChange={(e) => setPortfolioCaption(e.target.value)}
                    placeholder="Chú thích tác phẩm (VD: Mid Skin Fade & Crop)"
                  />
                  <MediaDropzone
                    folder="portfolio"
                    accept="image-video"
                    label="Chọn hoặc kéo thả Ảnh / Video từ máy tính"
                    hint="Ảnh ≤10MB · Video ngắn MP4/WebM/MOV ≤50MB"
                    onUploaded={(uploaded) => {
                      if (!selectedStaff) return;
                      void adminApi
                        .addStaffPortfolioImage(businessId, selectedStaff.id, {
                          url: uploaded.url,
                          caption:
                            portfolioCaption.trim() ||
                            uploaded.originalName.replace(/\.[^.]+$/, ''),
                        })
                        .then(() => {
                          setPortfolioCaption('');
                          void queryClient.invalidateQueries({
                            queryKey: ['admin-staff', businessId],
                          });
                        })
                        .catch((err: unknown) =>
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : 'Không thể lưu vào Portfolio',
                          ),
                        );
                    }}
                  />
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (portfolioUrl.trim()) addPortfolioMutation.mutate();
                    }}
                    className="flex items-center gap-2 pt-1"
                  >
                    <Input
                      value={portfolioUrl}
                      onChange={(e) => setPortfolioUrl(e.target.value)}
                      placeholder="Hoặc dán URL ảnh / video (https://...)"
                    />
                    <Button
                      type="submit"
                      variant="secondary"
                      size="sm"
                      disabled={
                        !portfolioUrl.trim() || addPortfolioMutation.isPending
                      }
                    >
                      Thêm
                    </Button>
                  </form>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {(liveSelectedStaff.portfolioImages ?? []).map((img) => (
                    <MediaTile
                      key={img.id}
                      url={img.url}
                      caption={img.caption}
                      heightClass="h-32"
                      onZoom={setZoomPortfolioUrl}
                      onDelete={() =>
                        setDeleteTarget({
                          kind: 'portfolio',
                          id: img.id,
                          label: img.caption || 'Tác phẩm Portfolio',
                        })
                      }
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </SheetDrawer>

      {/* Create Staff Modal */}
      <DialogModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Thêm chuyên viên mới"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-3.5"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-atelier-text">
              Tên hiển thị *
            </label>
            <Input
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="VD: Master Hoàng Nam"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-atelier-text">
              Chức danh
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Senior Barber / Color Stylist"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-atelier-text">
              Chi nhánh làm việc *
            </label>
            <SelectField
              value={branchId || businessQuery.data?.branches[0]?.id || ''}
              onChange={setBranchId}
              ariaLabel="Chi nhánh làm việc"
              options={(businessQuery.data?.branches ?? []).map((b) => ({
                value: b.id,
                label: b.name,
              }))}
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
              disabled={!displayName.trim() || createMutation.isPending}
            >
              {createMutation.isPending ? 'Đang thêm...' : 'Thêm chuyên viên'}
            </Button>
          </div>
        </form>
      </DialogModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        status="danger"
        title={
          deleteTarget?.kind === 'timeOff'
            ? 'Xóa lịch nghỉ phép của chuyên viên?'
            : 'Xóa ảnh khỏi bộ sưu tập Portfolio?'
        }
        description={
          deleteTarget ? (
            <>
              Bạn chắc chắn muốn xóa{' '}
              <strong className="text-foreground">{deleteTarget.label}</strong>?
              Thao tác này không thể hoàn tác.
            </>
          ) : null
        }
        confirmLabel="Xóa ngay"
        isLoading={
          deleteTimeOffMutation.isPending || deletePortfolioMutation.isPending
        }
        onConfirm={() => {
          if (!deleteTarget) return;
          if (deleteTarget.kind === 'timeOff') {
            deleteTimeOffMutation.mutate(deleteTarget.id, {
              onSettled: () => setDeleteTarget(null),
            });
          } else {
            deletePortfolioMutation.mutate(deleteTarget.id, {
              onSettled: () => setDeleteTarget(null),
            });
          }
        }}
      />
      <MediaLightboxModal
        url={zoomPortfolioUrl}
        title={`Portfolio — ${liveSelectedStaff?.displayName ?? 'Chuyên viên'}`}
        onClose={() => setZoomPortfolioUrl(null)}
      />
    </div>
  );
}
