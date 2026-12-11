import { useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Gallery, Play, Trash } from './Icons';
import { DialogModal } from './primitives';
import { cn } from '../../lib/utils';
import {
  adminApi,
  resolveAdminMediaUrl,
  type MediaUploadFolder,
  type UploadedMediaItem,
} from '../../shared/api/adminApi';

export function isVideoUrl(url?: string | null): boolean {
  if (!url) return false;
  return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url.trim());
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface MediaDropzoneProps {
  folder: MediaUploadFolder;
  accept?: 'image' | 'image-video';
  label?: string;
  hint?: string;
  compact?: boolean;
  onUploaded: (result: UploadedMediaItem) => void;
}

export function MediaDropzone({
  folder,
  accept = 'image-video',
  label,
  hint,
  compact = false,
  onUploaded,
}: MediaDropzoneProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  const acceptAttr =
    accept === 'image'
      ? 'image/jpeg,image/png,image/webp,image/gif'
      : 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime';

  const handleFile = async (file: File) => {
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');

    if (accept === 'image' && !isImage) {
      toast.error('Chỉ hỗ trợ file ảnh (JPG, PNG, WebP, GIF)');
      return;
    }
    if (!isImage && !isVideo) {
      toast.error('Chỉ hỗ trợ Ảnh (JPG, PNG, WebP, GIF) hoặc Video (MP4, WebM, MOV)');
      return;
    }

    const maxBytes = isVideo ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error(
        isVideo
          ? 'Video vượt quá dung lượng tối đa 50 MB'
          : 'Ảnh vượt quá dung lượng tối đa 10 MB',
      );
      return;
    }

    setUploading(true);
    try {
      const uploaded = await adminApi.uploadMedia(file, folder);
      toast.success(
        `Đã tải lên ${uploaded.mediaType === 'video' ? 'video' : 'ảnh'} (${formatFileSize(uploaded.sizeBytes)})`,
      );
      onUploaded(uploaded);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể tải tệp lên máy chủ',
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div>
      <input
        id={inputId}
        ref={inputRef}
        type="file"
        accept={acceptAttr}
        disabled={uploading}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file && !uploading) void handleFile(file);
        }}
        className={cn(
          'group flex cursor-pointer items-center justify-center rounded-[14px] border border-dashed transition-all',
          compact ? 'gap-2.5 px-3.5 py-2.5' : 'flex-col gap-2 px-4 py-5 text-center',
          dragging
            ? 'border-accent bg-accent/12'
            : 'border-border bg-surface-secondary/35 hover:border-accent/60 hover:bg-surface-secondary/60',
          uploading && 'pointer-events-none opacity-65',
        )}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-accent/12 text-accent">
          <Gallery size={18} color="currentColor" variant="Bulk" />
        </span>
        <div className={cn(compact ? 'min-w-0 flex-1 text-left' : '')}>
          <div className="text-xs font-bold text-foreground">
            {uploading
              ? 'Đang tải tệp lên máy chủ...'
              : label ??
                (accept === 'image'
                  ? 'Chọn hoặc kéo thả ảnh từ máy tính'
                  : 'Chọn hoặc kéo thả Ảnh / Video từ máy tính')}
          </div>
          <div className="mt-0.5 text-[11px] text-muted">
            {hint ??
              (accept === 'image'
                ? 'Hỗ trợ JPG, PNG, WebP, GIF · Tối đa 10 MB'
                : 'Hỗ trợ Ảnh (≤10MB) & Video MP4, WebM, MOV (≤50MB)')}
          </div>
        </div>
        {compact ? (
          <span className="shrink-0 rounded-full bg-surface-secondary px-3.5 py-1.5 text-xs font-semibold text-accent transition-colors group-hover:bg-accent/15">
            {uploading ? 'Đang tải...' : 'Chọn tệp'}
          </span>
        ) : null}
      </label>
    </div>
  );
}

export function MediaTile({
  url,
  caption,
  badge,
  heightClass = 'h-32',
  onZoom,
  onDelete,
}: {
  url: string;
  caption?: string | null;
  badge?: string;
  heightClass?: string;
  onZoom?: (resolvedUrl: string) => void;
  onDelete?: () => void;
}) {
  const resolved = resolveAdminMediaUrl(url) ?? url;
  const video = isVideoUrl(resolved);

  return (
    <div className="group relative overflow-hidden rounded-[12px] border border-border bg-surface-secondary/40">
      <button
        type="button"
        onClick={() => onZoom?.(resolved)}
        className="relative block w-full text-left"
      >
        {video ? (
          <div className={cn('relative w-full bg-black', heightClass)}>
            <video
              src={resolved}
              muted
              playsInline
              preload="metadata"
              className="h-full w-full object-cover"
            />
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25 transition-colors group-hover:bg-black/40">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-white shadow-md">
                <Play size={16} color="currentColor" variant="Bold" />
              </span>
            </span>
          </div>
        ) : (
          <img
            src={resolved}
            alt={caption ?? 'Media'}
            className={cn('w-full object-cover', heightClass)}
          />
        )}
      </button>

      {badge || video ? (
        <span className="pointer-events-none absolute top-2 left-2 rounded-[6px] bg-black/75 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
          {badge ?? 'VIDEO'}
        </span>
      ) : null}

      {onDelete ? (
        <button
          type="button"
          onClick={onDelete}
          aria-label="Xóa media"
          className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-[8px] bg-black/75 text-white opacity-90 transition-colors hover:bg-rose-600"
        >
          <Trash size={13} color="currentColor" variant="Bold" />
        </button>
      ) : null}

      {caption ? (
        <div className="truncate bg-surface px-2.5 py-1.5 text-[11px] font-medium text-foreground">
          {caption}
        </div>
      ) : null}
    </div>
  );
}

export function MediaLightboxModal({
  url,
  title = 'Xem chi tiết Ảnh / Video',
  onClose,
}: {
  url: string | null;
  title?: string;
  onClose: () => void;
}) {
  const video = isVideoUrl(url);
  return (
    <DialogModal
      open={Boolean(url)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      size="lg"
      title={title}
    >
      {url ? (
        video ? (
          <video
            src={url}
            controls
            autoPlay
            playsInline
            className="max-h-[72vh] w-full rounded-[14px] bg-black"
          />
        ) : (
          <img
            src={url}
            alt={title}
            className="max-h-[72vh] w-full rounded-[14px] object-contain"
          />
        )
      ) : null}
    </DialogModal>
  );
}
