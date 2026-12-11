import { validateEnv } from '../../config/env.validation';
import { buildSignedS3PutRequest } from './object-storage.service';

describe('ObjectStorageService SigV4 & Production Env Validation', () => {
  describe('buildSignedS3PutRequest', () => {
    it('builds a deterministic AWS Signature V4 PUT request for S3 / Cloudflare R2', () => {
      const fixedNow = new Date('2026-12-09T10:15:30.000Z');
      const payload = Buffer.from('bookly-test-media-bytes');

      const signed = buildSignedS3PutRequest({
        endpoint: 'https://account123.r2.cloudflarestorage.com/',
        region: 'auto',
        bucket: 'bookly-media',
        objectKey: 'portfolio/2026/sample file.png',
        accessKeyId: 'AKIAEXAMPLEKEY',
        secretAccessKey: 'super-secret-r2-signing-key',
        contentType: 'image/png',
        body: payload,
        now: fixedNow,
      });

      expect(signed.url).toBe(
        'https://account123.r2.cloudflarestorage.com/bookly-media/portfolio/2026/sample%20file.png',
      );
      expect(signed.headers['Content-Type']).toBe('image/png');
      expect(signed.headers['x-amz-date']).toBe('20261209T101530Z');
      expect(signed.headers['x-amz-content-sha256']).toMatch(/^[a-f0-9]{64}$/);
      expect(signed.headers.Authorization).toMatch(
        /^AWS4-HMAC-SHA256 Credential=AKIAEXAMPLEKEY\/20261209\/auto\/s3\/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=[a-f0-9]{64}$/,
      );

      // Deterministic for identical inputs
      const second = buildSignedS3PutRequest({
        endpoint: 'https://account123.r2.cloudflarestorage.com',
        region: 'auto',
        bucket: 'bookly-media',
        objectKey: 'portfolio/2026/sample file.png',
        accessKeyId: 'AKIAEXAMPLEKEY',
        secretAccessKey: 'super-secret-r2-signing-key',
        contentType: 'image/png',
        body: payload,
        now: fixedNow,
      });
      expect(second.headers.Authorization).toBe(signed.headers.Authorization);
    });
  });

  describe('validateEnv production hardening', () => {
    const baseEnv = {
      DATABASE_URL: 'postgresql://bookly:strong_pass@db:5432/bookly_prod',
      JWT_ACCESS_SECRET:
        '9f2a8c4e1b7d6f0a3c5e8b2d4f6a9c1e3b5d7f9a2c4e6b8d0f1a3c5e7b9d2f4a',
    };

    it('defaults SWAGGER_ENABLED=false and LOG_LEVEL=info in production', () => {
      const parsed = validateEnv({
        ...baseEnv,
        NODE_ENV: 'production',
      });

      expect(parsed.SWAGGER_ENABLED).toBe(false);
      expect(parsed.LOG_LEVEL).toBe('info');
      expect(parsed.MAIL_PROVIDER).toBe('console');
      expect(parsed.STORAGE_PROVIDER).toBe('local');
    });

    it('rejects development placeholder JWT_ACCESS_SECRET in production', () => {
      expect(() =>
        validateEnv({
          ...baseEnv,
          NODE_ENV: 'production',
          JWT_ACCESS_SECRET: 'change-me-super-secret-jwt-key-32-chars',
        }),
      ).toThrow(/development placeholder in production/);
    });

    it('requires RESEND_API_KEY when MAIL_PROVIDER=resend', () => {
      expect(() =>
        validateEnv({
          ...baseEnv,
          NODE_ENV: 'production',
          MAIL_PROVIDER: 'resend',
          RESEND_API_KEY: '',
        }),
      ).toThrow(/RESEND_API_KEY is required/);
    });

    it('requires all S3 fields when STORAGE_PROVIDER=s3', () => {
      expect(() =>
        validateEnv({
          ...baseEnv,
          NODE_ENV: 'production',
          STORAGE_PROVIDER: 's3',
          S3_ENDPOINT: 'https://r2.example.com',
          S3_BUCKET: 'bookly-media',
        }),
      ).toThrow(/S3_ACCESS_KEY_ID is required/);

      const validS3 = validateEnv({
        ...baseEnv,
        NODE_ENV: 'production',
        STORAGE_PROVIDER: 's3',
        S3_ENDPOINT: 'https://r2.example.com',
        S3_BUCKET: 'bookly-media',
        S3_ACCESS_KEY_ID: 'key-id',
        S3_SECRET_ACCESS_KEY: 'secret-key',
        S3_PUBLIC_BASE_URL: 'https://cdn.bookly.vn',
      });
      expect(validS3.STORAGE_PROVIDER).toBe('s3');
      expect(validS3.S3_PUBLIC_BASE_URL).toBe('https://cdn.bookly.vn');
    });
  });
});
