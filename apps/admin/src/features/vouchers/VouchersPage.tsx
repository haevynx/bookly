import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Tag } from '@phosphor-icons/react';
import { VoucherDiscountType } from '@bookly/shared-types';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Card,
  DialogModal,
  EmptyState,
  Input,
  Skeleton,
} from '../../components/ui/primitives';
import { formatVnd } from '../../lib/utils';
import { adminApi } from '../../shared/api/adminApi';

export function VouchersPage({
  businessId,
  isOwner,
}: {
  businessId: string;
  isOwner: boolean;
}) {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [discountType, setDiscountType] = useState<VoucherDiscountType>(
    VoucherDiscountType.PERCENTAGE,
  );
  const [discountValue, setDiscountValue] = useState('20');
  const [maxDiscountAmount, setMaxDiscountAmount] = useState('50000');
  const [minOrderAmount, setMinOrderAmount] = useState('100000');
  const [usageLimit, setUsageLimit] = useState('100');

  const query = useQuery({
    queryKey: ['admin-vouchers', businessId],
    queryFn: () => adminApi.listBusinessVouchers(businessId),
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
      return adminApi.createVoucher(businessId, {
        code: code.trim().toUpperCase(),
        title: title.trim(),
        discountType,
        discountValue: Number(discountValue),
        ...(discountType === VoucherDiscountType.PERCENTAGE &&
        Number(maxDiscountAmount) > 0
          ? { maxDiscountAmount: Number(maxDiscountAmount) }
          : {}),
        minOrderAmount: Math.max(0, Number(minOrderAmount) || 0),
        ...(Number(usageLimit) > 0 ? { usageLimit: Number(usageLimit) } : {}),
        startsAt: now.toISOString(),
        expiresAt: expiresAt.toISOString(),
      });
    },
    onSuccess: (created) => {
      setModalOpen(false);
      setCode('');
      setTitle('');
      toast.success(`Đã tạo mã giảm giá ${created.code}`);
      void queryClient.invalidateQueries({
        queryKey: ['admin-vouchers', businessId],
      });
    },
    onError: (err) => toast.error(err.message),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      adminApi.toggleVoucherStatus(businessId, id, isActive),
    onSuccess: (updated) => {
      toast.success(
        updated.isActive
          ? `Đã kích hoạt mã ${updated.code}`
          : `Đã tạm dừng mã ${updated.code}`,
      );
      void queryClient.invalidateQueries({
        queryKey: ['admin-vouchers', businessId],
      });
    },
    onError: (err) => toast.error(err.message),
  });

  const vouchers = query.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
            Khuyến mãi &amp; Tăng trưởng
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-atelier-text">
            Voucher &amp; Mã giảm giá
          </h1>
          <p className="mt-1 text-sm text-atelier-muted">
            Tạo mã ưu đãi theo % hoặc tiền mặt. Hệ thống tự bảo vệ giới hạn lượt dùng khi có nhiều khách đặt đồng thời.
          </p>
        </div>
        {isOwner ? (
          <Button onClick={() => setModalOpen(true)}>
            <Plus size={16} weight="bold" />
            Tạo mã giảm giá
          </Button>
        ) : null}
      </div>

      {query.isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-36 w-full rounded-2xl" />
          <Skeleton className="h-36 w-full rounded-2xl" />
        </div>
      ) : vouchers.length === 0 ? (
        <Card className="p-10">
          <EmptyState
            icon={<Tag size={28} weight="duotone" />}
            title="Chưa có mã giảm giá nào"
            description="Tạo mã ưu đãi đầu tiên để thu hút khách đặt lịch qua Bookly."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {vouchers.map((v) => (
            <Card key={v.id} className="flex flex-col gap-3 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-atelier-brand-soft px-2.5 py-1 font-mono text-sm font-bold text-atelier-brand">
                      {v.code}
                    </span>
                    <Badge variant={v.isActive ? 'success' : 'muted'}>
                      {v.isActive ? 'Đang chạy' : 'Tạm dừng'}
                    </Badge>
                  </div>
                  <div className="mt-2 font-semibold text-atelier-text">
                    {v.title}
                  </div>
                </div>
                {isOwner ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={toggleMutation.isPending}
                    onClick={() =>
                      toggleMutation.mutate({ id: v.id, isActive: !v.isActive })
                    }
                  >
                    {v.isActive ? 'Tạm dừng' : 'Bật lại'}
                  </Button>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-atelier-muted">
                <span>
                  Giảm:{' '}
                  <strong className="text-atelier-text">
                    {v.discountType === VoucherDiscountType.PERCENTAGE
                      ? `${v.discountValue}%${v.maxDiscountAmount ? ` (tối đa ${formatVnd(v.maxDiscountAmount)})` : ''}`
                      : formatVnd(v.discountValue)}
                  </strong>
                </span>
                <span>
                  Đơn tối thiểu:{' '}
                  <strong className="text-atelier-text">
                    {formatVnd(v.minOrderAmount)}
                  </strong>
                </span>
                <span className="tabular-nums">
                  Đã dùng:{' '}
                  <strong className="text-atelier-text">
                    {v.usedCount}
                    {v.usageLimit !== null ? ` / ${v.usageLimit}` : ''}
                  </strong>
                </span>
              </div>
              <div className="text-[11.5px] text-atelier-muted">
                HSD: {new Date(v.expiresAt).toLocaleDateString('vi-VN')}
              </div>
            </Card>
          ))}
        </div>
      )}

      <DialogModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Tạo mã giảm giá mới"
        description="Mã sẽ có hiệu lực ngay lập tức trong 60 ngày cho tất cả chi nhánh của cửa hàng."
      >
        <div className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-atelier-muted">
              Mã Voucher (A-Z, 0-9)
            </label>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="VD: SUMMER20"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-atelier-muted">
              Tên chương trình
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Giảm 20% mừng hè"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-atelier-muted">
                Loại giảm giá
              </label>
              <select
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value as VoucherDiscountType)
                }
                className="h-10 w-full rounded-lg border border-atelier-border-strong bg-atelier-surface px-3 text-sm text-atelier-text"
              >
                <option value={VoucherDiscountType.PERCENTAGE}>
                  Theo phần trăm (%)
                </option>
                <option value={VoucherDiscountType.FIXED_AMOUNT}>
                  Số tiền cố định (đ)
                </option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-atelier-muted">
                Giá trị ({discountType === VoucherDiscountType.PERCENTAGE ? '%' : 'đ'})
              </label>
              <Input
                type="number"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {discountType === VoucherDiscountType.PERCENTAGE ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-atelier-muted">
                  Giảm tối đa (đ)
                </label>
                <Input
                  type="number"
                  value={maxDiscountAmount}
                  onChange={(e) => setMaxDiscountAmount(e.target.value)}
                />
              </div>
            ) : null}
            <div>
              <label className="mb-1 block text-xs font-semibold text-atelier-muted">
                Đơn tối thiểu (đ)
              </label>
              <Input
                type="number"
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-atelier-muted">
                Giới hạn lượt
              </label>
              <Input
                type="number"
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button
              disabled={
                code.trim().length < 3 ||
                title.trim().length < 2 ||
                createMutation.isPending
              }
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? 'Đang tạo...' : 'Tạo Voucher'}
            </Button>
          </div>
        </div>
      </DialogModal>
    </div>
  );
}
