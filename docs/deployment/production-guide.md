# Bookly Production Deployment Guide (Phase 7)

Tài liệu hướng dẫn triển khai **Bookly** (PostgreSQL 16 + NestJS API + Web Admin Nginx) lên môi trường Production an toàn, tối giản và dễ bảo trì.

---

## 1. Kiến trúc triển khai Production

```text
Internet (HTTPS via Cloudflare / Caddy / Load Balancer)
  └── Nginx Container (port 80 — apps/admin static bundle)
        ├── /            → React SPA (Code-split immutable assets)
        ├── /api/v1/*    → Reverse proxy → NestJS API (:3000)
        └── /uploads/*   → Reverse proxy → NestJS Static / hoặc Cloudflare R2 CDN
                              └── PostgreSQL 16 (btree_gist, ACID Exclusion Constraint)
```

---

## 2. Chuẩn bị biến môi trường (`.env.prod`)

Tạo file `.env.prod` trên server (tuyệt đối **không commit** vào Git):

```env
POSTGRES_USER=bookly
POSTGRES_PASSWORD=<mat-khau-manh-32-ky-tu>
POSTGRES_DB=bookly_prod

# Sinh bằng: openssl rand -hex 48
JWT_ACCESS_SECRET=<chuoi-ngau-nhien-toi-thieu-64-ky-tu>
CORS_ORIGINS=https://admin.bookly.vn,https://bookly.vn
SWAGGER_ENABLED=false
LOG_LEVEL=info

# Email OTP thật qua Resend (khuyến nghị)
MAIL_PROVIDER=resend
RESEND_API_KEY=re_xxxxxxxxxxxxxxxxx
MAIL_FROM="Bookly <no-reply@bookly.vn>"

# Lưu trữ Ảnh & Video lên Cloudflare R2 / AWS S3 (khuyến nghị khi mở rộng)
STORAGE_PROVIDER=s3
S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
S3_REGION=auto
S3_BUCKET=bookly-media
S3_ACCESS_KEY_ID=<r2-access-key>
S3_SECRET_ACCESS_KEY=<r2-secret-key>
S3_PUBLIC_BASE_URL=https://media.bookly.vn
```

> Nếu triển khai 1 VPS đơn giản ở giai đoạn đầu, có thể giữ `STORAGE_PROVIDER=local` — dữ liệu ảnh/video được giữ an toàn trong Docker named volume `bookly_uploads`.

---

## 3. Khởi chạy & Cập nhật phiên bản

```bash
# Build & chạy toàn bộ stack (tự động chạy prisma migrate deploy trước khi mở port API)
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build

# Kiểm tra sức khỏe container
docker compose -f docker-compose.prod.yml ps
curl -fsS http://localhost/api/v1/health
```

---

## 4. Sao lưu PostgreSQL tự động & Khôi phục

Cấp quyền chạy script backup và gắn cron hằng ngày lúc 02:30 sáng:

```bash
chmod +x infrastructure/scripts/backup-postgres.sh
./infrastructure/scripts/backup-postgres.sh /var/backups/bookly
```

Khôi phục khi cần thiết:

```bash
gunzip -c /var/backups/bookly/bookly_prod_YYYYMMDD_HHMMSS.sql.gz \
  | docker exec -i bookly-prod-postgres psql -U bookly -d bookly_prod
```

---

## 5. Checklist trước khi Go-Live (Go-Live Gate)

- [ ] Đã thay `JWT_ACCESS_SECRET` và `POSTGRES_PASSWORD` bằng chuỗi ngẫu nhiên mạnh (`env.validation.ts` sẽ chặn boot nếu còn placeholder dev).
- [ ] `SWAGGER_ENABLED=false` và `VITE_ENABLE_DEMO_ACCOUNTS=false` (mặc định production đã tự ẩn cả hai).
- [ ] Đã bật HTTPS (Cloudflare Proxy / Caddy / Nginx Certbot) trước container `admin`.
- [ ] Đã cấu hình `MAIL_PROVIDER=resend` và kiểm tra thử luồng Quên mật khẩu OTP 6 số.
- [ ] Đã bật `STORAGE_PROVIDER=s3` (Cloudflare R2 / S3) hoặc sao lưu định kỳ volume `bookly_uploads`.
- [ ] Đã kiểm tra GitHub Actions CI xanh 100% (`typecheck`, `lint`, `build`, unit tests & E2E concurrency tests).
