import { ArrowLeft2, ArrowRight2 } from './Icons';
import { Button } from './primitives';

interface PaginationBarProps {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  itemLabel?: string;
}

export function PaginationBar({
  page,
  totalPages,
  total,
  pageSize,
  onPageChange,
  itemLabel = 'mục',
}: PaginationBarProps) {
  if (total <= 0) return null;
  const safeTotalPages = Math.max(totalPages, 1);
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 px-4 py-3 text-xs text-muted">
      <span className="tabular-nums">
        Hiển thị <strong className="text-foreground">{start}–{end}</strong> trên{' '}
        <strong className="text-foreground">{total}</strong> {itemLabel}
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="outline"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          <ArrowLeft2 size={14} color="currentColor" />
          Trước
        </Button>
        <span className="tabular-nums rounded-lg border border-border bg-surface-secondary/60 px-2.5 py-1 font-semibold text-foreground">
          {page} / {safeTotalPages}
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
        >
          Sau
          <ArrowRight2 size={14} color="currentColor" />
        </Button>
      </div>
    </div>
  );
}
