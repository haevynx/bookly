import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export function detectImageExtension(
  buffer: Buffer,
): 'jpg' | 'png' | 'webp' | null {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'jpg';
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

export async function saveBase64Image(params: {
  dataUrl: string;
  subdir: 'avatars' | 'reviews' | 'chat';
  prefix: string;
  maxBytes?: number;
}): Promise<string> {
  const { dataUrl, subdir, prefix, maxBytes = 2 * 1024 * 1024 } = params;

  const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl,
  );
  if (!match) {
    throw new BadRequestException({
      code: 'INVALID_IMAGE_FORMAT',
      message: 'Image must be a valid JPEG, PNG, or WebP base64 data URL',
    });
  }

  const declaredSubtype = match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > maxBytes) {
    throw new BadRequestException({
      code: 'IMAGE_TOO_LARGE',
      message: `Image must be smaller than ${Math.round(maxBytes / (1024 * 1024))} MB`,
    });
  }

  const detectedExt = detectImageExtension(buffer);
  if (!detectedExt) {
    throw new BadRequestException({
      code: 'INVALID_IMAGE_CONTENT',
      message: 'Uploaded file is not a valid JPEG, PNG, or WebP image',
    });
  }

  const normalizedDeclared =
    declaredSubtype === 'jpeg' ? 'jpg' : declaredSubtype;
  if (detectedExt !== normalizedDeclared) {
    throw new BadRequestException({
      code: 'INVALID_IMAGE_CONTENT',
      message: 'Image content does not match declared MIME type',
    });
  }

  const uploadsDir = join(process.cwd(), 'uploads', subdir);
  await mkdir(uploadsDir, { recursive: true });
  const filename = `${prefix}-${randomUUID().slice(0, 8)}.${detectedExt}`;
  await writeFile(join(uploadsDir, filename), buffer);

  return `/uploads/${subdir}/${filename}`;
}
