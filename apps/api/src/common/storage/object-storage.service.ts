import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppEnv } from '../../config/env.validation';

function sha256Hex(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return createHmac('sha256', key).update(data).digest();
}

export interface SignedS3PutRequest {
  url: string;
  headers: Record<string, string>;
}

/**
 * Pure AWS Signature Version 4 signer for S3-compatible PUT Object uploads
 * (Cloudflare R2, AWS S3, MinIO, DigitalOcean Spaces) — zero heavy SDK dependencies.
 */
export function buildSignedS3PutRequest(params: {
  endpoint: string;
  region: string;
  bucket: string;
  objectKey: string;
  accessKeyId: string;
  secretAccessKey: string;
  contentType: string;
  body: Buffer;
  now?: Date;
}): SignedS3PutRequest {
  const now = params.now ?? new Date();
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, ''); // YYYYMMDDTHHMMSSZ
  const dateStamp = iso.slice(0, 8);
  const service = 's3';

  const baseEndpoint = params.endpoint.replace(/\/+$/, '');
  const encodedKey = params.objectKey
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const targetUrl = new URL(`${baseEndpoint}/${params.bucket}/${encodedKey}`);
  const payloadHash = sha256Hex(params.body);

  const canonicalHeaders =
    `content-type:${params.contentType}\n` +
    `host:${targetUrl.host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${iso}\n`;
  const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    'PUT',
    targetUrl.pathname,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${params.region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    iso,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${params.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, params.region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = createHmac('sha256', kSigning)
    .update(stringToSign)
    .digest('hex');

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    url: targetUrl.toString(),
    headers: {
      'Content-Type': params.contentType,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': iso,
      Authorization: authorization,
    },
  };
}

@Injectable()
export class ObjectStorageService {
  private readonly logger = new Logger(ObjectStorageService.name);

  constructor(private readonly configService: ConfigService<AppEnv, true>) {}

  async putObject(params: {
    folder: string;
    filename: string;
    buffer: Buffer;
    contentType: string;
  }): Promise<string> {
    const provider = this.configService.get('STORAGE_PROVIDER', { infer: true });

    if (provider === 's3') {
      const endpoint = this.configService.get('S3_ENDPOINT', { infer: true })!;
      const region = this.configService.get('S3_REGION', { infer: true });
      const bucket = this.configService.get('S3_BUCKET', { infer: true })!;
      const accessKeyId = this.configService.get('S3_ACCESS_KEY_ID', {
        infer: true,
      })!;
      const secretAccessKey = this.configService.get('S3_SECRET_ACCESS_KEY', {
        infer: true,
      })!;
      const publicBaseUrl = this.configService
        .get('S3_PUBLIC_BASE_URL', { infer: true })!
        .replace(/\/+$/, '');

      const objectKey = `${params.folder}/${params.filename}`;
      const signed = buildSignedS3PutRequest({
        endpoint,
        region,
        bucket,
        objectKey,
        accessKeyId,
        secretAccessKey,
        contentType: params.contentType,
        body: params.buffer,
      });

      const res = await fetch(signed.url, {
        method: 'PUT',
        headers: signed.headers,
        body: new Uint8Array(params.buffer),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        this.logger.error(
          `[ObjectStorage] S3/R2 upload failed (${res.status}): ${errBody.slice(0, 300)}`,
        );
        throw new InternalServerErrorException({
          code: 'STORAGE_UPLOAD_FAILED',
          message: 'Không thể lưu tệp lên bộ nhớ đám mây.',
        });
      }

      return `${publicBaseUrl}/${objectKey}`;
    }

    // Default local filesystem storage (ideal for development & single-node persistent volume)
    const uploadsDir = join(process.cwd(), 'uploads', params.folder);
    await mkdir(uploadsDir, { recursive: true });
    await writeFile(join(uploadsDir, params.filename), params.buffer);
    return `/uploads/${params.folder}/${params.filename}`;
  }
}
