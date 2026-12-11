import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageText, Send2, Star1 } from '../../components/ui/Icons';
import { toast } from 'sonner';
import { PaginationBar } from '../../components/ui/PaginationBar';
import {
  Badge,
  Button,
  Card,
  DialogModal,
  SearchInput,
  SelectField,
  Skeleton,
} from '../../components/ui/primitives';
import { cn, getInitials } from '../../lib/utils';
import { adminApi, resolveAdminMediaUrl } from '../../shared/api/adminApi';

export function ReviewsPage({ businessId }: { businessId: string }) {
  const queryClient = useQueryClient();
  const [unansweredOnly, setUnansweredOnly] = useState(false);
  const [reviewSearch, setReviewSearch] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');
  const [page, setPage] = useState(1);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);

  const reviewsQuery = useQuery({
    queryKey: ['admin-reviews', businessId, unansweredOnly, page],
    queryFn: () =>
      adminApi.listBusinessReviews(businessId, {
        unansweredOnly,
        page,
        limit: 15,
      }),
  });

  const replyMutation = useMutation({
    mutationFn: ({ reviewId, reply }: { reviewId: string; reply: string }) =>
      adminApi.replyToReview(businessId, reviewId, reply),
    onSuccess: (_data, vars) => {
      setReplyDrafts((prev) => ({ ...prev, [vars.reviewId]: '' }));
      void queryClient.invalidateQueries({
        queryKey: ['admin-reviews', businessId],
      });
      toast.success('Đã gửi phản hồi chính thức tới khách hàng');
    },
    onError: (err) => toast.error(err.message),
  });

  const rawReviews = reviewsQuery.data?.data ?? [];
  const reviews = rawReviews.filter((rev) => {
    if (ratingFilter === '5' && rev.branchRating < 5) return false;
    if (ratingFilter === '4' && rev.branchRating !== 4) return false;
    if (ratingFilter === 'low' && rev.branchRating > 3) return false;
    const q = reviewSearch.trim().toLowerCase();
    if (
      q &&
      !`${rev.customerName} ${rev.staffName ?? ''} ${rev.branchName ?? ''} ${rev.comment ?? ''}`
        .toLowerCase()
        .includes(q)
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
            VERIFIED REVIEWS &amp; PHOTO FEEDBACK
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-atelier-text sm:text-3xl">
            Đánh giá khách hàng
          </h1>
          <p className="mt-1 text-sm text-atelier-muted">
            Xem nhận xét thực tế kèm hình ảnh từ khách đã hoàn tất dịch vụ và
            phản hồi chính thức
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-atelier-border bg-atelier-surface p-1">
          <button
            type="button"
            onClick={() => {
              setUnansweredOnly(false);
              setPage(1);
            }}
            className={cn(
              'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors',
              !unansweredOnly
                ? 'bg-atelier-brand text-white'
                : 'text-atelier-muted hover:text-atelier-text',
            )}
          >
            Tất cả đánh giá
          </button>
          <button
            type="button"
            onClick={() => {
              setUnansweredOnly(true);
              setPage(1);
            }}
            className={cn(
              'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors',
              unansweredOnly
                ? 'bg-atelier-brand text-white'
                : 'text-atelier-muted hover:text-atelier-text',
            )}
          >
            Chưa phản hồi
          </button>
        </div>
      </div>

      {/* Review Filter Bar */}
      <Card className="flex-row flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            value={reviewSearch}
            onChange={setReviewSearch}
            placeholder="Tìm khách hàng, thợ hoặc nội dung..."
            className="w-full sm:w-[250px]"
          />
          <SelectField
            value={ratingFilter}
            onChange={setRatingFilter}
            ariaLabel="Lọc theo số sao"
            options={[
              { value: '', label: 'Tất cả mức sao' },
              { value: '5', label: '5 sao' },
              { value: '4', label: '4 sao' },
              { value: 'low', label: '≤ 3 sao (Cần xử lý)' },
            ]}
            className="w-[180px]"
          />
        </div>
        <Badge variant="brand">
          {reviewsQuery.data?.meta.total ?? reviews.length} đánh giá
        </Badge>
      </Card>

      {reviewsQuery.isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-36 p-5">
              <Skeleton className="h-full w-full" />
            </Card>
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 p-12 text-center text-sm text-atelier-muted">
          <Star1 size={30} color="currentColor" variant="Bulk" />
          <span>
            {unansweredOnly
              ? 'Tuyệt vời! Bạn đã phản hồi tất cả đánh giá của khách hàng.'
              : 'Chưa có đánh giá nào.'}
          </span>
        </Card>
      ) : (
        <div className="space-y-4">
          {reviews.map((rev) => {
            const draft = replyDrafts[rev.id] ?? '';
            const photos = (rev.photoUrls ?? [])
              .map((u) => resolveAdminMediaUrl(u))
              .filter((u): u is string => Boolean(u));
            return (
              <Card key={rev.id} className="space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-atelier-brand-soft text-xs font-bold text-atelier-brand">
                      {getInitials(rev.customerName)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-atelier-text">
                          {rev.customerName}
                        </span>
                        <Badge variant="muted">{rev.branchName}</Badge>
                      </div>
                      <div className="text-xs text-atelier-muted">
                        Chuyên viên: {rev.staffName} ·{' '}
                        {new Date(rev.createdAt).toLocaleDateString('vi-VN')}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2.5 py-1 text-xs font-bold text-amber-600 dark:text-amber-400">
                      <Star1 size={13} color="currentColor" variant="Bold" />
                      Tiệm {rev.branchRating}.0
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-atelier-subtle px-2.5 py-1 text-xs font-semibold text-atelier-text">
                      <Star1
                        size={13}
                        color="currentColor"
                        variant="Bold"
                        className="text-amber-500"
                      />
                      Thợ {rev.staffRating}.0
                    </span>
                  </div>
                </div>

                {rev.comment ? (
                  <p className="text-sm leading-relaxed text-atelier-text">
                    “{rev.comment}”
                  </p>
                ) : null}

                {/* Customer Uploaded Review Photos */}
                {photos.length > 0 ? (
                  <div className="flex flex-wrap gap-2.5">
                    {photos.map((url, idx) => (
                      <button
                        key={`${rev.id}-p-${idx}`}
                        type="button"
                        onClick={() => setZoomPhoto(url)}
                        className="overflow-hidden rounded-xl border border-atelier-border transition-transform hover:scale-[1.03]"
                      >
                        <img
                          src={url}
                          alt={`Ảnh đánh giá ${idx + 1}`}
                          className="h-20 w-20 object-cover"
                        />
                      </button>
                    ))}
                  </div>
                ) : null}

                {rev.ownerReply ? (
                  <div className="rounded-xl border border-atelier-brand/20 bg-atelier-brand-soft/45 p-3.5 text-xs">
                    <div className="mb-1 flex items-center gap-1.5 font-bold text-atelier-brand">
                      <MessageText
                        size={14}
                        color="currentColor"
                        variant="Bulk"
                      />
                      <span>Phản hồi chính thức từ cửa hàng</span>
                    </div>
                    <p className="leading-relaxed text-atelier-text">
                      {rev.ownerReply}
                    </p>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (draft.trim()) {
                        replyMutation.mutate({
                          reviewId: rev.id,
                          reply: draft.trim(),
                        });
                      }
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [rev.id]: e.target.value,
                        }))
                      }
                      placeholder="Viết lời cảm ơn hoặc phản hồi khách hàng..."
                      className="h-9.5 flex-1 rounded-xl border border-atelier-border-strong bg-atelier-bg px-3.5 text-xs text-atelier-text outline-none focus:border-atelier-brand"
                    />
                    <Button
                      type="submit"
                      variant="brand"
                      size="sm"
                      disabled={!draft.trim() || replyMutation.isPending}
                    >
                      <Send2 size={14} color="currentColor" variant="Bold" />
                      <span>Gửi phản hồi</span>
                    </Button>
                  </form>
                )}
              </Card>
            );
          })}
          <Card className="overflow-hidden">
            <PaginationBar
              page={reviewsQuery.data?.meta.page ?? page}
              totalPages={reviewsQuery.data?.meta.totalPages ?? 1}
              total={reviewsQuery.data?.meta.total ?? reviews.length}
              pageSize={15}
              onPageChange={setPage}
              itemLabel="đánh giá"
            />
          </Card>
        </div>
      )}

      <DialogModal
        open={Boolean(zoomPhoto)}
        onOpenChange={(open) => {
          if (!open) setZoomPhoto(null);
        }}
        title="Ảnh đánh giá từ khách hàng"
      >
        {zoomPhoto ? (
          <img
            src={zoomPhoto}
            alt="Ảnh phóng to"
            className="max-h-[70vh] w-full rounded-xl object-contain"
          />
        ) : null}
      </DialogModal>
    </div>
  );
}
