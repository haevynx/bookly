import { BadRequestException } from '@nestjs/common';
import {
  detectMediaSignature,
  MAX_IMAGE_BYTES,
  MediaService,
} from './media.service';

describe('MediaService & detectMediaSignature', () => {
  const service = new MediaService();

  it('detects JPEG, PNG, WebP, GIF, MP4, MOV, and WebM magic bytes', () => {
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const webp = Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'binary');
    const gif = Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00', 'binary');
    const mp4 = Buffer.from('\x00\x00\x00\x18ftypmp42\x00\x00', 'binary');
    const mov = Buffer.from('\x00\x00\x00\x14ftypqt  \x00\x00', 'binary');
    const webm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0]);

    expect(detectMediaSignature(jpg)).toEqual({
      mediaType: 'image',
      ext: 'jpg',
      mimeType: 'image/jpeg',
    });
    expect(detectMediaSignature(png)).toEqual({
      mediaType: 'image',
      ext: 'png',
      mimeType: 'image/png',
    });
    expect(detectMediaSignature(webp)?.ext).toBe('webp');
    expect(detectMediaSignature(gif)?.ext).toBe('gif');
    expect(detectMediaSignature(mp4)).toEqual({
      mediaType: 'video',
      ext: 'mp4',
      mimeType: 'video/mp4',
    });
    expect(detectMediaSignature(mov)).toEqual({
      mediaType: 'video',
      ext: 'mov',
      mimeType: 'video/quicktime',
    });
    expect(detectMediaSignature(webm)).toEqual({
      mediaType: 'video',
      ext: 'webm',
      mimeType: 'video/webm',
    });
  });

  it('rejects unsupported file content (e.g. spoofed text file)', async () => {
    const fake = Buffer.from('this is definitely not an image or video file');
    await expect(
      service.saveUploadedFile({
        buffer: fake,
        originalName: 'evil.mp4',
        userId: 'user-1234',
        folder: 'branches',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects images larger than MAX_IMAGE_BYTES', async () => {
    const oversized = Buffer.alloc(MAX_IMAGE_BYTES + 16);
    oversized[0] = 0xff;
    oversized[1] = 0xd8;
    oversized[2] = 0xff;

    await expect(
      service.saveUploadedFile({
        buffer: oversized,
        originalName: 'huge.jpg',
        userId: 'user-1234',
        folder: 'branding',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
