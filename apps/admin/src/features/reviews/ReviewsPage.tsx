import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChatCircleText, Star } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Button, Card, EmptyState, Skeleton } from '../../components/ui/primitives';
import { adminApi } from '../../shared/api/adminApi';

export function ReviewsPage({ businessId }: { businessId: string }) {
  const queryClient = useQueryClient();
  const [unansweredOnly, setUnansweredOnly] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['admin-reviews', businessId, unansweredOnly],
    queryFn: () =>
      adminApi.listBusinessReviews(businessId, { unansweredOnly }),
  });

  const replyMutation = useMutation({
    mutationFn: ({ reviewId, reply }: { reviewId: string; reply: string }) =>
      adminApi.replyToReview(businessId, reviewId, reply),
    onSuccess: () => {
      setEditingId(null);
      toast.success('Đã lưu phản hồi đánh giá của khách hàng');
      void queryClient.invalidateQueries({ queryKey: ['admin-reviews'] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Không thể gửi phản hồi');
    },
  });

  const reviews = query.data?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
            Khách hàng &amp; Uy tín
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-atelier-text">
            Đánh giá xác thực
          </h1>
          <p className="mt-1 text-sm text-atelier-muted">
            Mọi đánh giá đều từ khách hàng đã hoàn tất dịch vụ tại cửa hàng. Phản hồi nhanh giúp tăng uy tín trên Bookly.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={!unansweredOnly ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setUnansweredOnly(false)}
          >
            Tất cả ({query.data?.meta.total ?? 0})
          </Button>
          <Button
            variant={unansweredOnly ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setUnansweredOnly(true)}
          >
            Chưa phản hồi
          </Button>
        </div>
      </div>

      {query.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </div>
      ) : reviews.length === 0 ? (
        <Card className="p-10">
          <EmptyState
            icon={<Star size={28} weight="duotone" />}
            title={
              unansweredOnly
                ? 'Tất cả đánh giá đã được phản hồi'
                : 'Chưa có đánh giá nào'
            }
            description="Đánh giá từ khách hàng sau khi hoàn tất lịch hẹn sẽ hiển thị tại đây."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {reviews.map((rev) => {
            const isEditing = editingId === rev.id;
            const draft = replyDrafts[rev.id] ?? rev.ownerReply ?? '';

            return (
              <Card key={rev.id} className="space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-atelier-text">
                        {rev.customerName}
                      </span>
                      <span className="text-xs text-atelier-muted">·</span>
                      <span className="text-xs font-medium text-atelier-muted">
                        {rev.branchName} · Thợ: {rev.staffName}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-3 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-600 dark:text-amber-400">
                        <Star size={12} weight="fill" />
                        Cửa hàng: {rev.branchRating}/5
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-atelier-brand-soft px-2.5 py-0.5 font-semibold text-atelier-brand">
                        <Star size={12} weight="fill" />
                        Chuyên viên: {rev.staffRating}/5
                      </span>
                    </div>
                  </div>
                  <span className="text-xs tabular-nums text-atelier-muted">
                    {new Date(rev.createdAt).toLocaleDateString('vi-VN')}
                  </span>
                </div>

                {rev.comment ? (
                  <p className="text-sm leading-relaxed text-atelier-text">
                    “{rev.comment}”
                  </p>
                ) : (
                  <p className="text-xs italic text-atelier-muted">
                    Khách hàng chỉ chấm sao, không để lại nhận xét.
                  </p>
                )}

                {rev.ownerReply && !isEditing ? (
                  <div className="rounded-xl border border-atelier-border bg-atelier-bg/70 p-3.5">
                    <div className="mb-1 flex items-center justify-between text-xs font-semibold text-atelier-brand">
                      <span className="inline-flex items-center gap-1.5">
                        <ChatCircleText size={14} weight="duotone" />
                        Phản hồi từ cửa hàng
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [rev.id]: rev.ownerReply ?? '',
                          }));
                          setEditingId(rev.id);
                        }}
                        className="text-atelier-muted hover:text-atelier-text"
                      >
                        Chỉnh sửa
                      </button>
                    </div>
                    <p className="text-sm text-atelier-text">{rev.ownerReply}</p>
                  </div>
                ) : isEditing ? (
                  <div className="space-y-2.5 pt-1">
                    <textarea
                      rows={3}
                      value={draft}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [rev.id]: e.target.value,
                        }))
                      }
                      placeholder="Nhập phản hồi lịch sự gửi tới khách hàng..."
                      className="w-full rounded-xl border border-atelier-border-strong bg-atelier-bg px-3.5 py-2.5 text-sm text-atelier-text outline-none focus:border-atelier-brand"
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        disabled={!draft.trim() || replyMutation.isPending}
                        onClick={() =>
                          replyMutation.mutate({
                            reviewId: rev.id,
                            reply: draft.trim(),
                          })
                        }
                      >
                        {replyMutation.isPending ? 'Đang gửi...' : 'Gửi phản hồi'}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setEditingId(null)}
                      >
                        Hủy
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setReplyDrafts((prev) => ({ ...prev, [rev.id]: '' }));
                        setEditingId(rev.id);
                      }}
                    >
                      <ChatCircleText size={15} weight="duotone" />
                      Phản hồi khách hàng
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
