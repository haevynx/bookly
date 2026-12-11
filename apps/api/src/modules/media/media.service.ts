import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ObjectStorageService } from '../../common/storage/object-storage.service';

export type MediaFolder =
  | 'branding'
  | 'branches'
  | 'portfolio'
  | 'chat'
  | 'general';

export interface UploadedMediaResult {
  url: string;
  mediaType: 'image' | 'video';
  mimeType: string;
  sizeBytes: number;
  originalName: string;
}

const ALLOWED_FOLDERS = new Set<MediaFolder>([
  'branding',
  'branches',
  'portfolio',
  'chat',
  'general',
]);

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

export interface DetectedMediaSignature {
  mediaType: 'image' | 'video';
  ext: 'jpg' | 'png' | 'webp' | 'gif' | 'mp4' | 'mov' | 'webm';
  mimeType: string;
}

export function detectMediaSignature(
  buffer: Buffer,
): DetectedMediaSignature | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mediaType: 'image', ext: 'jpg', mimeType: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { mediaType: 'image', ext: 'png', mimeType: 'image/png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mediaType: 'image', ext: 'webp', mimeType: 'image/webp' };
  }

  // GIF: GIF87a or GIF89a
  const gifHeader = buffer.subarray(0, 6).toString('ascii');
  if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') {
    return { mediaType: 'image', ext: 'gif', mimeType: 'image/gif' };
  }

  // MP4 / MOV (ISO Base Media File Format): bytes 4..8 === "ftyp"
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const majorBrand = buffer.subarray(8, 12).toString('ascii');
    if (majorBrand === 'qt  ') {
      return { mediaType: 'video', ext: 'mov', mimeType: 'video/quicktime' };
    }
    return { mediaType: 'video', ext: 'mp4', mimeType: 'video/mp4' };
  }

  // WebM / Matroska EBML header: 1A 45 DF A3
  if (
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    return { mediaType: 'video', ext: 'webm', mimeType: 'video/webm' };
  }

  return null;
}

@Injectable()
export class MediaService {
  constructor(
    @Optional() private readonly storageService?: ObjectStorageService,
  ) {}

  async saveUploadedFile(params: {
    buffer: Buffer;
    originalName: string;
    userId: string;
    folder?: string;
  }): Promise<UploadedMediaResult> {
    const { buffer, originalName, userId, folder } = params;

    if (!buffer || buffer.length === 0) {
      throw new BadRequestException({
        code: 'EMPTY_FILE',
        message: 'Tệp tải lên không hợp lệ hoặc bị rỗng.',
      });
    }

    const detected = detectMediaSignature(buffer);
    if (!detected) {
      throw new BadRequestException({
        code: 'UNSUPPORTED_MEDIA_TYPE',
        message:
          'Chỉ hỗ trợ ảnh (JPG, PNG, WebP, GIF) hoặc video (MP4, WebM, MOV).',
      });
    }

    const maxBytes =
      detected.mediaType === 'video' ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (buffer.length > maxBytes) {
      const limitMb = Math.round(maxBytes / (1024 * 1024));
      throw new BadRequestException({
        code: 'MEDIA_TOO_LARGE',
        message: `${detected.mediaType === 'video' ? 'Video' : 'Hình ảnh'} vượt quá dung lượng tối đa ${limitMb} MB.`,
      });
    }

    const safeFolder: MediaFolder =
      folder && ALLOWED_FOLDERS.has(folder as MediaFolder)
        ? (folder as MediaFolder)
        : 'general';

    const safePrefix = userId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'media';
    const filename = `${safePrefix}-${Date.now()}-${randomUUID().slice(0, 8)}.${detected.ext}`;

    let publicUrl: string;
    if (this.storageService) {
      publicUrl = await this.storageService.putObject({
        folder: safeFolder,
        filename,
        buffer,
        contentType: detected.mimeType,
      });
    } else {
      const uploadsDir = join(process.cwd(), 'uploads', safeFolder);
      await mkdir(uploadsDir, { recursive: true });
      await writeFile(join(uploadsDir, filename), buffer);
      publicUrl = `/uploads/${safeFolder}/${filename}`;
    }

    return {
      url: publicUrl,
      mediaType: detected.mediaType,
      mimeType: detected.mimeType,
      sizeBytes: buffer.length,
      originalName: originalName.slice(0, 200),
    };
  }
}
