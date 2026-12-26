<div align="center">

# Bookly

**Nền tảng đặt lịch & vận hành cửa hàng Barber Shop / Hair Salon chuẩn thương mại**

*Multi-tenant SaaS Booking Engine · Chống Double Booking 3 lớp trên PostgreSQL · Web Admin HeroUI v3 · Bare React Native Customer App*

<p>
  <a href="https://github.com/haevynx/bookly/actions/workflows/ci.yml">
    <img src="https://github.com/haevynx/bookly/actions/workflows/ci.yml/badge.svg" alt="Bookly CI" />
  </a>
  <img src="https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white" alt="NestJS 11" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL 16" />
  <img src="https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white" alt="Prisma 6" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/React_Native-0.88-61DAFB?logo=react&logoColor=black" alt="React Native 0.88" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5.8" />
  <img src="https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker&logoColor=white" alt="Docker Ready" />
</p>

<p>
  <a href="#-giao-diện-thực-tế-screenshots">Screenshots</a> •
  <a href="#-kiến-trúc-hệ-thống">Kiến trúc</a> •
  <a href="#-điểm-nhấn-kỹ-thuật">Điểm nhấn kỹ thuật</a> •
  <a href="#-khởi-chạy-nhanh-local-development">Cài đặt nhanh</a> •
  <a href="#-triển-khai-production-docker">Production</a> •
  <a href="#-tài-liệu-thiết-kế">Tài liệu</a>
</p>

<br />

<img src="docs/screenshots/admin-dashboard-dark.png" alt="Bookly Web Admin Executive Dashboard (Dark Mode)" width="100%" />

</div>

---

## Tổng quan

**Bookly** là hệ sinh thái đặt lịch & quản trị vận hành toàn diện dành cho **Barber Shop & Hair Salon**, được xây dựng theo kiến trúc **pnpm Monorepo** với **Modular Monolith** (NestJS + PostgreSQL 16 + Prisma ORM), **Web Admin Console** (React 19 + Vite 6 + HeroUI v3) và **Mobile App khách hàng** (Bare React Native 0.88 + TypeScript).

Thay vì dừng ở một bản CRUD demo, Bookly tập trung giải quyết các bài toán cốt lõi ngoài thực tế của hệ thống đặt lịch SaaS:
- **Tuyệt đối không trùng lịch (Zero Double Booking)** ngay cả khi hàng chục khách hoặc lễ tân Walk-in bấm đặt cùng 1 thợ ở cùng mili-giây.
- **Cô lập dữ liệu đa cửa hàng (Multi-tenant Isolation)** với phân quyền RBAC 2 tầng (`PlatformRole` + `BusinessMemberRole`).
- **Định giá linh hoạt 3 tầng** (`Nhân viên` → `Chi nhánh` → `Menu gốc`) kèm **Price Snapshot** bảo toàn lịch sử doanh thu.
- **Vận hành thương mại khép kín**: Walk-in POS, QR Check-in, CRM & Thẻ tích tem Loyalty, Danh sách chờ tự động (Waitlist), Gói liệu trình (Service Packages), Voucher chống vượt giới hạn nguyên tử, Chat 1-1, Upload ảnh/video kiểm tra magic-bytes, xuất báo cáo Excel `.xlsx` và triển khai Docker + Nginx + S3/R2 + Resend.

---

## 📸 Giao diện thực tế (Screenshots)

Toàn bộ ảnh dưới đây được chụp trực tiếp từ hệ thống Bookly chạy trên dữ liệu PostgreSQL thực tế (3 chi nhánh, 10 dịch vụ, 8 chuyên viên, 175+ lịch hẹn, 46 khách hàng CRM).

### 1. Bảng điều khiển Tổng quan & Doanh thu — Hỗ trợ Dark / Light Mode
KPI thời gian thực bằng SQL Aggregation (`groupBy`/`aggregate`), biểu đồ biến động doanh thu Spline, bản đồ nhiệt **Giờ vàng cao điểm 7×4**, bảng tính hoa hồng thợ và xuất báo cáo Excel `.xlsx`.

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/admin-dashboard-dark.png" alt="Dashboard Dark Mode" />
      <p align="center"><sub><b>Dark Mode</b> — Giao diện Warm Obsidian & Terracotta mặc định</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/admin-dashboard-light.png" alt="Dashboard Light Mode" />
      <p align="center"><sub><b>Light Mode</b> — Chuyển đổi mượt mà đồng bộ token</sub></p>
    </td>
  </tr>
</table>

### 2. Điều phối Lịch hẹn — Lịch thợ (Timeline) & Bảng Kanban
Theo dõi lịch theo từng cột chuyên viên, tạo lịch Walk-in (dùng chung lõi chống trùng 3 lớp), quét QR Check-in bằng camera, thu ngân POS + in biên lai và kéo/chuyển trạng thái theo State Machine.

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/admin-bookings-timeline.png" alt="Bookings Staff Timeline" />
      <p align="center"><sub><b>Lịch thợ theo khung giờ</b> — Walk-in Booking, QR Check-in, xuất Excel</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/admin-bookings-kanban.png" alt="Bookings Kanban Board" />
      <p align="center"><sub><b>Bảng Kanban</b> — Phân luồng Chờ duyệt → Đã xác nhận → Đang phục vụ → Hoàn thành</sub></p>
    </td>
  </tr>
</table>

### 3. CRM Khách hàng, Thẻ tích tem Loyalty & Tin nhắn trực tuyến 1-1
Tổng hợp chi tiêu trọn đời (LTV), phân khúc khách VIP/Quen/Mới, lịch sử kiểu tóc/dị ứng, cộng/trừ tem thủ công có sổ cái kiểm toán (Owner-only), danh sách chờ Waitlist và hộp thư tư vấn khách hàng trực tiếp từ Mobile App.

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/admin-customers-crm.png" alt="CRM Customers & Loyalty" />
      <p align="center"><sub><b>Khách hàng CRM & Loyalty</b> — LTV, phân khúc VIP, thẻ tích tem 5/5 & Waitlist</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/admin-chat.png" alt="Live 1-on-1 Customer Chat" />
      <p align="center"><sub><b>Tin nhắn khách hàng</b> — Tư vấn kiểu tóc & mẫu trả lời nhanh</sub></p>
    </td>
  </tr>
</table>

### 4. Quản lý Đa chi nhánh & Bảng giá Dịch vụ 3 tầng
Cấu hình giờ mở cửa 7 ngày/tuần, tự động xác nhận đặt lịch, ngày lễ nghỉ đột xuất, thư viện ảnh/video chi nhánh và ghi đè giá/thời lượng riêng từng chi nhánh (`branch_services`).

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/admin-branches.png" alt="Branches & Operating Hours" />
      <p align="center"><sub><b>Chi nhánh & Giờ mở cửa</b> — 3 cơ sở hoạt động, cấu hình Auto-Confirm</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/admin-services.png" alt="3-Tier Services Pricing Matrix" />
      <p align="center"><sub><b>Bảng giá 3 tầng</b> — Giá gốc vs Giá ghi đè riêng từng chi nhánh</sub></p>
    </td>
  </tr>
</table>

### 5. Cổng đăng nhập Đối tác & Tài liệu REST API (Swagger / OpenAPI 3.0)

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/admin-login.png" alt="Admin Partner Login" />
      <p align="center"><sub><b>Cổng Đối tác & Quản trị</b> — Tự ẩn tài khoản Demo khi build Production</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/api-swagger.png" alt="Swagger OpenAPI 3.0 Docs" />
      <p align="center"><sub><b>Swagger UI (`/api/docs`)</b> — Đặc tả đầy đủ `/api/v1` (mặc định tắt ở Production)</sub></p>
    </td>
  </tr>
</table>

---

## 📱 Ứng dụng Khách hàng — Bare React Native (`apps/mobile`)

Ứng dụng mobile dành cho khách hàng được xây dựng bằng **Bare React Native 0.88.1 + TypeScript** (không phụ thuộc Expo) với **23 màn hình hoàn chỉnh** theo ngôn ngữ thiết kế iOS 26 / Apple SwiftUI:
- **Giao diện Native hiện đại:** `@callstack/liquid-glass` (iOS 26 Liquid Glass), Native Bottom Tabs (`@bottom-tabs/react-navigation`), `react-native-reanimated` v4, `@lnanhkhoa/react-native-iconly` và đồng bộ 100% token từ `@bookly/design-tokens`.
- **Khám phá & Đặt lịch 5 bước:** Định vị GPS tính khoảng cách Haversine (`km`), bản đồ chi nhánh, đánh giá xác thực có ảnh, chọn dịch vụ → chuyên viên → khung giờ trống real-time → áp Voucher / Gói liệu trình → xác nhận kèm `Idempotency-Key` và tự làm mới slot khi gặp `409 Conflict`.
- **Tiện ích khách hàng đầy đủ:** Mã QR Check-in SVG, ví Gói liệu trình, Thẻ tích tem Loyalty (đổi 5 tem lấy Voucher 50.000đ), Chat 1-1 gửi ảnh mẫu tóc, Lưu lịch hẹn offline (`offlineBookingCache`), Thêm vào lịch điện thoại, Quên mật khẩu qua OTP 6 số, và **Single-Flight Refresh Token** lưu an toàn trong iOS Keychain / Android Keystore.

---

## 🏗 Kiến trúc hệ thống

```mermaid
flowchart LR
    subgraph Clients["Clients"]
        Mobile["Bare React Native App<br/>(apps/mobile · iOS & Android)"]
        Admin["Web Admin Console<br/>(apps/admin · React 19 + HeroUI v3)"]
    end

    subgraph Edge["Production Edge"]
        Nginx["Nginx Reverse Proxy<br/>Same-Origin SPA · Security Headers<br/>/api/v1 & /uploads (55MB · Range)"]
    end

    subgraph Core["Modular Monolith (apps/api · NestJS 11)"]
        Pipeline["Helmet · CORS · Throttler<br/>JWT & 2-Tier RBAC Guards · ValidationPipe"]
        Modules["Auth · Businesses · Branches · Services<br/>Staff · Schedules · Availability · Bookings<br/>CRM · Loyalty · Vouchers · Packages<br/>Waitlist · Reviews · Chat · Media · Analytics"]
        Events["EventEmitter2 Domain Events<br/>Notifications · Waitlist Auto-Notify · Reminders"]
    end

    subgraph Infra["Data & Cloud Adapters"]
        PG[("PostgreSQL 16 + Prisma 6<br/>btree_gist · EXCLUDE USING gist<br/>pg_advisory_xact_lock")]
        Storage["ObjectStorageService<br/>Local Disk (Dev) / S3 & Cloudflare R2 (SigV4)"]
        Mail["MailService<br/>Console (Dev) / Resend HTTPS API (Prod)"]
    end

    Mobile -->|HTTPS / REST /api/v1| Nginx
    Admin -->|Same-Origin SPA| Nginx
    Nginx --> Pipeline
    Pipeline --> Modules
    Modules --> Events
    Modules --> PG
    Modules --> Storage
    Modules --> Mail
```

---

## ⚡ Điểm nhấn kỹ thuật

### 1. Phòng thủ Chống Double Booking 3 lớp (`BookingsService`)
Tuyệt đối không dùng kiểu *"query kiểm tra trống rồi insert"* dễ vỡ dưới tải song song. Mọi thao tác đặt lịch (Mobile & Walk-in) và đổi lịch (Reschedule) đều đi qua 3 lớp bảo vệ:
1. **Lớp 1 — Idempotency (`Idempotency-Key`):** Lưu khóa idempotency theo người dùng trong `bookings` để chống bấm đúp hoặc retry khi mạng yếu.
2. **Lớp 2 — Transaction & Advisory Lock (`pg_advisory_xact_lock`):** Khóa theo `hashtext('booking:staff:' || staffId)` ngay trong ACID transaction; khi Reschedule đổi từ thợ A sang thợ B luôn sắp xếp `[oldStaffId, newStaffId].sort()` để **triệt tiêu Deadlock**.
3. **Lớp 3 — PostgreSQL Exclusion Constraint (`EXCLUDE USING gist`):** Ràng buộc toán học ở tầng database dùng `btree_gist` trên khoảng nửa mở `[start_at, occupied_end_at)` cho các lịch đang hoạt động — tự động chặn ở mức cơ sở dữ liệu với mã lỗi `23P01` → `409 BOOKING_SLOT_UNAVAILABLE`.

### 2. Quy tắc ghi đè Giá & Thời lượng 3 tầng + Price Snapshot
```text
staff_services (Giá riêng theo tay nghề thợ)
   └── ?? branch_services (Giá/bật-tắt riêng theo chi nhánh)
          └── ?? services (Giá & thời lượng gốc của thương hiệu)
```
Khi tạo lịch hẹn, toàn bộ tên dịch vụ, đơn giá, giảm giá Voucher và tổng tiền được **snapshot** vào `booking_items` và `bookings`, đảm bảo báo cáo doanh thu lịch sử không bao giờ bị sai lệch khi cửa hàng điều chỉnh bảng giá về sau.

### 3. Bảo mật chuẩn Production & Cô lập Multi-tenant
- **Mật khẩu & Token:** Hash mật khẩu bằng **Argon2id**; Refresh Token sinh 384-bit entropy, chỉ lưu mã băm **SHA-256**, áp dụng **Refresh Token Rotation** và phát hiện dùng lại token (**Reuse Attack Detection** thu hồi toàn bộ `family_id`).
- **RBAC 2 tầng + Chống IDOR:** Global Guards chạy theo thứ tự `ThrottlerGuard → JwtAuthGuard → PlatformRolesGuard → BusinessAccessGuard`, kết hợp kiểm tra quyền sở hữu `businessId` ngay cả với các ID nằm trong request body.
- **Zero-Bloat Cloud Adapters:** Tự ký **AWS Signature Version 4** bằng `node:crypto` + native `fetch` cho Cloudflare R2 / AWS S3 / MinIO và gọi trực tiếp Resend HTTPS API — không kéo thêm hàng chục MB SDK nặng.
- **Kiểm tra Magic Bytes khi Upload:** `MediaService` xác thực chữ ký nhị phân thực tế của file ảnh (`JPG/PNG/WebP/GIF ≤ 10MB`) và video (`MP4/WebM/MOV ≤ 50MB`), chặn file giả mạo đuôi/MIME type.
- **Fail-Fast Production Env:** Zod `superRefine` tự động tắt Swagger, đặt `LOG_LEVEL=info`, từ chối `JWT_ACCESS_SECRET` placeholder mẫu và kiểm tra đủ biến S3/Resend ngay lúc khởi động.

### 4. Atomic Concurrency cho Voucher, Loyalty & Reminder
Sử dụng mẫu **Atomic Conditional Update** (`updateMany` kèm điều kiện nghiệp vụ ở `WHERE`) cho các điểm nóng đồng thời: giành suất Voucher cuối cùng (`usedCount < usageLimit`), đổi 5 tem Loyalty (`stampsCount >= 5`), và đánh dấu gửi nhắc lịch tự động trước 2 giờ (`reminderSentAt IS NULL`).

---

## 🛠 Công nghệ sử dụng (Tech Stack)

| Thành phần | Công nghệ chính |
| :--- | :--- |
| **Monorepo** | `pnpm` Workspaces (`node-linker=hoisted`), TypeScript 5.8, ESLint 9, Prettier 3 |
| **Backend (`apps/api`)** | Node.js 22, NestJS 11, Prisma 6, PostgreSQL 16 (`pgcrypto`, `btree_gist`), Argon2id, JWT/Passport, Zod, Pino, EventEmitter2, Swagger/OpenAPI 3.0, Jest + Supertest |
| **Web Admin (`apps/admin`)** | React 19, Vite 6 (Code-splitting + `React.lazy`), HeroUI v3, Tailwind CSS v4, TanStack Query v5, Zustand v5, React Hook Form + Zod, Recharts 3, Framer Motion, Iconly, Native OpenXML `.xlsx` Export |
| **Mobile (`apps/mobile`)** | Bare React Native 0.88.1, React Navigation v7, Native Bottom Tabs, iOS 26 Liquid Glass (`@callstack/liquid-glass`), Reanimated v4, Keychain/Keystore, Geolocation, Image Picker, SVG QR |
| **Shared Packages** | `@bookly/shared-types` (Enums & Contracts), `@bookly/design-tokens` (Color/Typography/Motion Tokens) |
| **DevOps & CI/CD** | Multi-stage Dockerfiles (Non-root Node 22 + Nginx 1.27), `docker-compose.prod.yml`, PostgreSQL Backup Script, GitHub Actions CI (Lint, Typecheck, Build, Unit + PostgreSQL 16 E2E) |

---

## 📁 Cấu trúc Monorepo

```text
bookly/
├── .github/workflows/
│   └── ci.yml                          # GitHub Actions CI (Build/Lint/Unit + Postgres 16 E2E)
├── apps/
│   ├── api/                            # NestJS 11 Modular Monolith + Prisma 6 + PostgreSQL 16
│   │   ├── prisma/                     # Schema (19+ bảng), migrations SQL, realistic shop seed
│   │   ├── src/
│   │   │   ├── common/                 # Mail (Resend), ObjectStorage (S3/R2 SigV4), Filters, Helpers
│   │   │   ├── config/                 # Fail-fast Zod env validation
│   │   │   └── modules/                # auth, users, businesses, services, staff, schedules,
│   │   │                               # bookings, loyalty, vouchers, packages, waitlist,
│   │   │                               # reviews, favorites, chat, media, notifications, analytics
│   │   └── test/                       # E2E & Concurrency test suites (Supertest + PostgreSQL)
│   ├── admin/                          # Web Admin Console (React 19 + Vite 6 + HeroUI v3)
│   └── mobile/                         # Bare React Native 0.88 Customer App (iOS & Android)
├── packages/
│   ├── shared-types/                   # Enums & shared TypeScript contracts
│   └── design-tokens/                  # Shared Design System tokens (Web CSS + Mobile TS)
├── infrastructure/
│   ├── docker/                         # api.Dockerfile, admin.Dockerfile, nginx.admin.conf, postgres/
│   └── scripts/                        # backup-postgres.sh (pg_dump + 14-day retention)
├── docs/
│   ├── screenshots/                    # Bộ 10 screenshot thực tế cho README
│   ├── architecture/                   # Kiến trúc hệ thống (ADR)
│   ├── business-rules/                 # Quy tắc Booking, Availability & Concurrency
│   ├── database/                       # ERD & thiết kế PostgreSQL Schema
│   ├── api/                            # Đặc tả REST API (/api/v1)
│   ├── deployment/                     # Hướng dẫn triển khai Production chi tiết
│   └── development/                    # Roadmap 7 Phase
├── docker-compose.yml                  # PostgreSQL 16 Local Dev & Test (port 5432 / 5433)
├── docker-compose.prod.yml             # Production Stack (PostgreSQL 16 + API + Admin Nginx)
├── PROJECT_STATUS.md                   # Nhật ký tiến độ & kết quả kiểm chứng từng Phase
└── LEARNING_GUIDE.md                   # Ghi chú kỹ thuật Backend & Full-Stack thực chiến
```

---

## 🚀 Khởi chạy nhanh (Local Development)

### Yêu cầu môi trường
- **Node.js** `>= 22.11.0` & **pnpm** `10.x`
- **Docker** (Docker Desktop / OrbStack / Colima) cho PostgreSQL 16
- *(Nếu chạy Mobile)* **iOS:** macOS + Xcode + CocoaPods · **Android:** JDK 17 + Android SDK

### 1. Cài đặt & Build gói dùng chung
```bash
git clone https://github.com/haevynx/bookly.git
cd bookly
pnpm install
pnpm build:shared
```

### 2. Cấu hình môi trường & Khởi chạy PostgreSQL 16
```bash
cp apps/api/.env.example apps/api/.env
pnpm db:up
pnpm db:migrate
pnpm db:seed
```

<details>
<summary><b>Danh sách tài khoản Demo sau khi chạy <code>pnpm db:seed</code> (chỉ dành cho môi trường Dev)</b></summary>

| Vai trò | Email | Mật khẩu | Phạm vi truy cập |
| :--- | :--- | :--- | :--- |
| **Chủ tiệm Barber (Owner)** | `owner.barber@bookly.vn` | `Owner1234!` | Toàn quyền Classic Saigon Barber (3 chi nhánh, dữ liệu thực tế) |
| **Chủ Hair Salon (Owner)** | `owner.salon@bookly.vn` | `Owner1234!` | Toàn quyền Lumi Hair Studio (kiểm thử Cross-Tenant Isolation) |
| **Chuyên viên (Staff Q1)** | `staff.tuan@bookly.vn` | `Staff1234!` | Lịch hẹn, CRM, Chat chi nhánh Quận 1 (bị chặn Analytics & Loyalty Adjust) |
| **Quản trị nền tảng (System Admin)** | `admin@bookly.vn` | `Admin1234!` | Quản lý toàn bộ người dùng & cửa hàng trên hệ thống |
| **Khách hàng (Customer)** | `customer@bookly.vn` | `Customer1234!` | Đặt lịch, Loyalty, Voucher, Chat, Đánh giá trên Mobile App |

</details>

### 3. Khởi chạy API, Web Admin & Mobile
```bash
# Terminal 1 — Backend API (http://localhost:3000/api/v1 · Swagger: http://localhost:3000/api/docs)
pnpm dev:api

# Terminal 2 — Web Admin Console (http://localhost:5173)
pnpm dev:admin

# Terminal 3 — Mobile App (Bare React Native)
pnpm dev:mobile
# Chạy iOS (lần đầu chạy `cd apps/mobile/ios && pod install`)
pnpm dev:ios
# Hoặc chạy Android
pnpm dev:android
```

---

## 🐳 Triển khai Production (Docker)

Bookly đi kèm sẵn bộ **Multi-stage Docker** (non-root Node 22 Alpine + Nginx 1.27 Alpine reverse proxy) tự động chạy `prisma migrate deploy` khi khởi động và hỗ trợ cắm **Cloudflare R2 / AWS S3** + **Resend Email** chỉ qua biến môi trường:

```bash
# 1. Chuẩn bị biến môi trường production (POSTGRES_PASSWORD, JWT_ACCESS_SECRET >= 32 ký tự, CORS_ORIGINS, S3/Resend...)
# Xem hướng dẫn chi tiết từng bước tại docs/deployment/production-guide.md

# 2. Build & khởi chạy toàn bộ Production Stack
docker compose -f docker-compose.prod.yml up --build -d

# 3. Sao lưu định kỳ PostgreSQL (tự động nén .sql.gz & xoay vòng 14 ngày)
./infrastructure/scripts/backup-postgres.sh
```

Xem đầy đủ checklist bảo mật HTTPS (Caddy / Cloudflare), cấu hình Cloudflare R2 & Resend tại **[docs/deployment/production-guide.md](docs/deployment/production-guide.md)**.

---

## 🧪 Kiểm thử & Đảm bảo chất lượng

Dự án tích hợp **GitHub Actions CI** ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) tự động chạy toàn bộ pipeline trên mỗi Pull Request và commit vào `main`:

```bash
pnpm build          # Build shared-types, design-tokens, NestJS API & Web Admin (code-split)
pnpm typecheck      # TypeScript check toàn bộ 5 workspaces
pnpm lint           # ESLint toàn bộ monorepo (0 errors)
pnpm test:api       # 18 suites · 61 unit tests (Availability, Pricing, SigV4, Env Hardening, Guards...)

# Chạy bộ E2E & Concurrency Tests trên PostgreSQL 16 thật (port 5433)
docker compose --profile test up -d postgres_test
pnpm --filter @bookly/api exec prisma migrate deploy
pnpm test:api:e2e   # Gồm test bắn request đồng thời chứng minh 3-layer Anti-Double-Booking & Cross-Tenant 403
```

---

## 📚 Tài liệu thiết kế

| Tài liệu | Nội dung |
| :--- | :--- |
| [System Architecture](docs/architecture/system-design.md) | Kiến trúc Modular Monolith, Monorepo & Architectural Decision Records |
| [Booking Rules & Concurrency](docs/business-rules/booking.md) | Thuật toán Availability Engine, State Machine & 3 lớp chống Double Booking |
| [PostgreSQL Schema](docs/database/schema.md) | Thiết kế 19+ bảng, Exclusion Constraint `btree_gist` & Indexing strategy |
| [REST API Specification](docs/api/api-specification.md) | Đặc tả endpoint `/api/v1`, chuẩn response/error & phân quyền RBAC |
| [Production Deployment Guide](docs/deployment/production-guide.md) | Hướng dẫn deploy Docker Compose, Nginx HTTPS, Cloudflare R2, Resend & Backup |
| [Development Roadmap](docs/development/roadmap.md) | Lộ trình phát triển 7 Phase & phụ thuộc kỹ thuật |
| [Project Status](PROJECT_STATUS.md) | Báo cáo tiến độ & kết quả kiểm chứng thực tế |
| [Backend Learning Guide](LEARNING_GUIDE.md) | Tổng hợp kiến thức Backend & Full-Stack áp dụng xuyên suốt dự án |
