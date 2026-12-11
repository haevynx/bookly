# PROJECT_STATUS.md — Tiến độ dự án Bookly

> **Cập nhật lần cuối:** 2026-12-11
> **Phase hiện tại:** **Phase 7 — Production Hardening, Pluggable Mail/S3, Docker Stack & CI/CD hoàn tất** *(Đã xác minh build, typecheck, ESLint, Vite code-splitting & 61/61 API unit tests; sẵn sàng chạy E2E trên Docker PostgreSQL & deploy production)*

---

## 1. Tổng quan trạng thái các Phase

| Phase | Tên giai đoạn | Trạng thái | Ghi chú |
| :---: | :--- | :--- | :--- |
| **0** | Discovery & Architecture | 🟢 **Hoàn thành & Đã duyệt** | Tài liệu kiến trúc, DB, API, Booking rules & Roadmap trong `bookly/docs/` |
| **1** | Monorepo Foundation, Tooling, Docker & DB Connection | 🟢 **Hoàn thành & Đã duyệt** | Monorepo `pnpm`, Docker PostgreSQL 16, 2 Prisma migrations (19 bảng + Exclusion Constraint), NestJS foundation, Bare RN 0.88.1 |
| **2** | Authentication, Users & RBAC | 🟢 **Hoàn thành & Đã duyệt** | Argon2id, JWT, Refresh Token Rotation + Reuse Detection, Global Guards 2 tầng, Users & Admin Users API |
| **3** | Businesses, Branches, Services (`branch_services`) & Staff | 🟢 **Hoàn thành & Đã duyệt** | 3 modules (`businesses`, `services`, `staff`), Public Discovery, giá 3 tầng (`staff → branch → base`), idempotent seed, Cross-Tenant Isolation tests |
| **4** | Schedules, Availability & Booking Core | 🟢 **Hoàn thành & Đã duyệt** | `schedules` + `AvailabilityService`, `bookings` phòng thủ 3 lớp (Idempotency + `pg_advisory_xact_lock` + PostgreSQL Exclusion Constraint `23P01`), 28 unit tests + 13 E2E & Concurrency tests |
| **5** | Mobile App (Bare React Native — Customer Flows) | 🟢 **Hoàn thành & Đã duyệt** | 14 màn hình khách hàng tích hợp API thật, Keychain storage, Single-Flight Refresh Token, `Idempotency-Key` + `409 Conflict` UX; Metro + iOS + Android build PASS |
| **6** | Web Admin (`apps/admin`), Notifications & Basic Analytics | 🟢 **Hoàn thành (Chờ review)** | Backend `notifications` (EventEmitter2) + `analytics` (SQL aggregation), Mobile Notifications + badge, Web Admin (`React + Vite + TypeScript`) đầy đủ luồng Owner/Staff/Admin |
| **7** | Testing, Security Hardening, CI/CD & Deployment | 🟢 **Hoàn thành** | Production env hardening, MailService (Resend), ObjectStorageService (S3/R2 SigV4), Admin code-splitting, Multi-stage Docker + Nginx + Backup script, GitHub Actions CI & E2E spec mới |

---

## 2. Kết quả đã hoàn thành & Kiểm chứng trong Phase 6

### Backend (`apps/api`)
- [x] **Booking Domain Events (`@nestjs/event-emitter`):** `BookingsService` phát 5 sự kiện (`booking.created`, `booking.confirmed`, `booking.rejected`, `booking.cancelled`, `booking.rescheduled`) sau khi transaction đã commit (bỏ qua khi là idempotent replay), tách biệt hoàn toàn với `NotificationsModule`.
- [x] **Notifications Module (`apps/api/src/modules/notifications/`):**
  - `NotificationsListener` lắng nghe domain events và ghi in-app notifications cho đúng nhóm người nhận (Khách hàng, Owner, và Staff có liên kết `userId`).
  - REST API: `GET /api/v1/notifications` (kèm `meta.unreadCount` và bộ lọc `?unreadOnly=true`), `PATCH /api/v1/notifications/:notificationId/read`, `PATCH /api/v1/notifications/read-all`.
  - Cô lập dữ liệu theo `userId` (User B không thể đọc/đánh dấu thông báo của User A → `404`).
- [x] **Analytics Module (`apps/api/src/modules/analytics/`):**
  - `GET /api/v1/businesses/:businessId/analytics/overview` (chỉ `OWNER`, hỗ trợ lọc `?branchId=&from=&to=`).
  - Dùng Prisma `groupBy` & `aggregate` chạy song song (`Promise.all`) để tính KPI: tổng lịch hẹn, phân bổ theo trạng thái, tỷ lệ hủy/no-show, doanh thu hoàn thành / dự kiến / đã thanh toán, Top 5 dịch vụ và hiệu suất nhân viên.

### Mobile (`apps/mobile`)
- [x] Thêm `notificationsApi.ts`, màn hình `NotificationsScreen` (xem thông báo, chạm để đánh dấu đã đọc + mở chi tiết lịch hẹn, nút "Đọc tất cả").
- [x] Thêm nút chuông kèm badge `unreadCount` trên `HomeScreen` và route `Notifications` trong `RootNavigator`.

### Web Admin (`apps/admin` — React 19 + Vite 6 + TypeScript)
- [x] Kiến trúc dùng chung `@bookly/shared-types`, `httpClient.ts` có Single-Flight Refresh Token, Zustand auth store, TanStack Query, React Hook Form + Zod.
- [x] **7 trang chức năng theo phân quyền:**
  - `LoginPage` (kèm nút điền nhanh tài khoản dev Owner Barber / Staff Q1 / System Admin)
  - `OverviewPage` (KPI doanh thu & đặt lịch, bảng Top dịch vụ, bảng Hiệu suất thợ, lọc theo chi nhánh và ngày — dành cho `OWNER`)
  - `BookingsPage` (lọc trạng thái/tìm kiếm, thao tác State Machine: Xác nhận / Từ chối / Bắt đầu / Hoàn tất / No-show / Hủy / Cập nhật thanh toán)
  - `BranchServicesPage` (tạo dịch vụ gốc và cấu hình bật/tắt, giá/thời lượng riêng `branch_services` cho từng chi nhánh)
  - `StaffPage` (quản lý danh sách & thêm thợ theo chi nhánh)
  - `NotificationsPage` (hộp thư thông báo kèm badge chưa đọc)
  - `PlatformUsersPage` (quản lý & khóa/mở tài khoản toàn hệ thống — dành cho `SYSTEM_ADMIN`)

### Kết quả kiểm chứng thực tế (2026-11-28)
- [x] `pnpm build` (`@bookly/shared-types`, `@bookly/api`, `@bookly/admin` Vite production bundle) — **PASS** (`dist/assets/index-*.js` built in 365ms)
- [x] `pnpm typecheck` (4 workspaces: `shared-types`, `api`, `mobile`, `admin`) — **PASS**
- [x] `pnpm lint` (ESLint toàn bộ 4 workspaces) — **PASS** (0 lỗi, 0 cảnh báo)
- [x] `pnpm test:api` — **PASS** (`7/7` suites, `28/28` unit tests)
- [x] `pnpm test:api:e2e` trên PostgreSQL 16 (`bookly_test` port `5433`) — **PASS** (`4/4` suites, `15/15` E2E tests gồm `notifications-analytics.e2e-spec.ts`)
- [x] Mobile Metro JS bundle (`react-native bundle`) — **PASS**

---

## 3. UI/UX Design System Upgrade (Theo Design Master Prompt)

| Stage | Tên giai đoạn | Trạng thái | Ghi chú |
| :---: | :--- | :--- | :--- |
| **Stage 1** | Design Foundation (`packages/design-tokens` + `docs/design/`) | 🟢 **Hoàn thành & Đã duyệt** | 10 tài liệu thiết kế trong `docs/design/`, package `@bookly/design-tokens`, chốt stack Admin (Vite + Iconsax) & Mobile (iOS Native Tabs + iOS 26 Liquid Glass + Reanimated v4) |
| **Stage 2** | Core Components (`iconsax` + `@bookly/design-tokens` + iOS 26 Liquid Glass + Reanimated v4) | 🟢 **Hoàn thành & Đã duyệt** | Web Admin Core Primitives (Radix Tabs/Tooltip/Dropdown/Dialog/Switch + Iconsax + `@bookly/design-tokens/css`); Mobile Core Primitives (`GlassSurface` native iOS 26+, `Reanimated v4`, iOS Native SF Symbols Tab Bar / Android Iconsax Tab Bar); iOS (`** BUILD SUCCEEDED **`, 96 pods) & Android (`BUILD SUCCESSFUL`, 373 tasks) PASS |
| **Stage 3** | Customer Mobile App (`apps/mobile` — 23 màn hình chuẩn Apple SwiftUI / iOS 26) | 🟢 **Hoàn thành (Chờ duyệt)** | Hoàn thiện đầy đủ 23 màn hình: Splash (animated), Onboarding (3 trang), Welcome Auth, Login, Register, Forgot Password, Home, Search, Business/Branch Detail, Booking Flow (5 bước), Appointments/Detail/Reschedule, Notifications, Profile Hub, Edit Profile, Change Password, Settings, Help & Support; đồng bộ `StickyFooterBar`, `BookingStepProgress` dạng capsule, `iconsax-react-nativejs` + iOS 26 Liquid Glass + Reanimated v4; gỡ bỏ `phosphor-react-native`. Typecheck/Lint & Metro iOS/Android PASS |
| **Stage 4** | Admin Web (`apps/admin` — Production UI & Full Operations Console) | 🟢 **Hoàn thành & Đã nâng cấp thương mại** | Nâng cấp toàn bộ lên **HeroUI v3 + Iconly + SF Pro Rounded + Precision Crest** đồng bộ tuyệt đối với Mobile; đầy đủ 13 phân hệ vận hành: Dashboard KPI + Biểu đồ Spline & Heatmap 7×4 + Tính hoa hồng thợ & CSV lương, Lịch thợ / Kanban / Danh sách (Walk-in Booking 3 lớp, Đổi giờ/Đổi thợ, Quầy thu ngân POS + Tip + In biên lai, QR Camera Scanner, Phân trang & CSV), Chat 1-1, CRM Khách hàng + Loyalty + Waitlist, CRUD Dịch vụ & Danh mục 3 tầng, Đội ngũ 4 tab, Chi nhánh + Giờ mở + Ngày lễ + Thư viện ảnh, Gói liệu trình, Voucher, Đánh giá, Thông báo + Âm thanh real-time, Cài đặt Thương hiệu / Phân quyền thành viên / Tài khoản & Bảo mật, Đăng ký đối tác & Quên mật khẩu OTP, và Quản trị nền tảng. Typecheck, ESLint, Vite build, NestJS build & 53 API unit tests PASS |
| **Stage 5** | Refinement (Responsive, Motion, Accessibility, Visual Regression) | ⚪ Chưa bắt đầu | Chuẩn hóa trước khi sang Phase 7 |

---

## 4. Commercial Feature Pack (Waves 1–3 — Chuẩn thương mại)
- [x] **Wave 1 — Trust & Discovery:** Verified Reviews & Ratings (`reviews` + denormalized ratings trên `businesses`/`branches`/`staff`, Owner reply trên Admin), Favorites (`favorite_branches` + tim lưu trên Mobile), GPS Haversine distance (`km`) & sort "Gần tôi nhất" / "Đánh giá cao nhất".
- [x] **Wave 2 — Growth & In-Store:** Vouchers & Promotions (`vouchers` với atomic usage-limit protection + snapshot giảm giá trên `bookings`, quản lý trên Admin), QR Check-in (`BookingQrCode` SVG chuẩn ISO Version 2 trên Mobile + `POST /businesses/:id/bookings/check-in` trên Admin), Loyalty Stamp Cards (`loyalty_accounts` / `loyalty_transactions`, tự tích tem khi `COMPLETED`, đổi 5 tem lấy voucher 50.000đ).
- [x] **Wave 3 — Operations & Craft:** Booking Reminder Scheduler (`BookingReminderService` tự gửi `BOOKING_REMINDER` trước 2 giờ, idempotent qua `reminderSentAt`), nút "Thêm vào Lịch" trên Mobile, Waitlist tự động báo khi có lịch hủy (`waitlist_entries` + `@OnEvent(booking.cancelled)`), Stylist Portfolio Gallery (`staff_portfolio_images` trên Mobile & Admin).

---

## 5. Kết quả hoàn thành & Kiểm chứng Phase 7 (Production Readiness)

### Bảo mật, Email & Object Storage (`apps/api`)
- [x] **Production Env Validation (`apps/api/src/config/env.validation.ts`):** Mặc định tắt `SWAGGER_ENABLED=false` và đặt `LOG_LEVEL=info` khi `NODE_ENV=production`; từ chối `JWT_ACCESS_SECRET` dạng placeholder dev (`change-me`, `dev_secret`, `example`); kiểm tra chéo bắt buộc `RESEND_API_KEY` khi `MAIL_PROVIDER=resend` và đủ 5 biến S3/R2 khi `STORAGE_PROVIDER=s3`.
- [x] **Pluggable Mail Delivery (`apps/api/src/common/mail/`):** `MailService` tích hợp Resend HTTPS API qua native `fetch` (không thêm dependency) để gửi email OTP đặt lại mật khẩu; tự động fallback `console` an toàn ở môi trường dev và không bao giờ log OTP ở production.
- [x] **Pluggable Object Storage (`apps/api/src/common/storage/`):** `ObjectStorageService` tự ký AWS Signature V4 (`buildSignedS3PutRequest`) tương thích Cloudflare R2 / AWS S3 / MinIO, fallback về local disk `/uploads` khi phát triển.
- [x] **Web Admin Production Fixes (`apps/admin`):** Sửa `resolveAdminMediaUrl` đọc đồng bộ `VITE_API_URL || VITE_API_BASE_URL` (hỗ trợ reverse proxy `/api/v1`), ẩn khối nút `DEMO_ACCOUNTS` trong production build, và tách chunk với `React.lazy` + `manualChunks` (`vendor-charts`, `vendor-heroui`, `vendor-motion`, `vendor-react`, từng trang 4.7–37.2 kB).

### Hạ tầng Production, Backup & CI/CD
- [x] **Docker & Nginx Production Stack:** `.dockerignore`, `infrastructure/docker/api.Dockerfile` (multi-stage Node 22 Alpine non-root + `prisma migrate deploy`), `infrastructure/docker/admin.Dockerfile`, `infrastructure/docker/nginx.admin.conf` (security headers, gzip, 55MB upload, `/api/` & `/uploads/` reverse proxy), `docker-compose.prod.yml`, `infrastructure/scripts/backup-postgres.sh`, và hướng dẫn triển khai `docs/deployment/production-guide.md`.
- [x] **GitHub Actions CI (`.github/workflows/ci.yml`):** 2 job tự động: `quality-and-build` (typecheck, lint, build, unit tests) và `api-e2e` (PostgreSQL 16 service + `pgcrypto`/`btree_gist` + `prisma migrate deploy` + full E2E & concurrency tests).
- [x] **Tests mới:** `apps/api/src/common/storage/object-storage.service.spec.ts` (SigV4 + production env checks) và `apps/api/test/admin-commercial-ops.e2e-spec.ts` (Media magic-byte upload, internal note, CRM, Owner-only loyalty adjust, Waitlist & cross-tenant `403`).

### Kết quả kiểm chứng thực tế (2026-12-11)
- [x] `pnpm build:shared && pnpm build:api && pnpm build:admin` — **PASS** (13 route chunks lazy-loaded từ `4.76 kB`–`37.21 kB`, `vendor-charts` tách riêng `428.73 kB` / gzip `122.81 kB`)
- [x] `pnpm typecheck` (5 workspaces: `shared-types`, `design-tokens`, `api` gồm `src/` + `test/`, `mobile`, `admin`) — **PASS**
- [x] `pnpm lint` (ESLint toàn bộ monorepo, đã bổ sung rule Node/CJS cho `*.config.js`) — **PASS** (0 lỗi)
- [x] `pnpm test:api` — **PASS** (`18/18` suites, `61/61` unit tests)
- [x] `docker compose -f docker-compose.prod.yml config --quiet` — **PASS**
- [ ] `pnpm test:api:e2e` — Chưa chạy trực tiếp trên máy local do Docker/OrbStack daemon đang tắt (PostgreSQL test port `5433` chưa khởi động); toàn bộ file E2E đã qua `tsc --noEmit` và sẵn sàng chạy khi bật Docker (`docker compose --profile test up -d postgres_test && pnpm test:api:e2e`).

---

## 6. Bước tiếp theo

1. Khởi động OrbStack / Docker Desktop, chạy `docker compose --profile test up -d postgres_test && pnpm test:api:e2e` để xác minh trực tiếp suite E2E mới trên PostgreSQL 16.
2. Cấu hình `.env` production theo `docs/deployment/production-guide.md` (Resend API key + Cloudflare R2/S3 bucket + HTTPS Reverse Proxy Caddy/Cloudflare) để triển khai thực tế.
