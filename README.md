<div align="center">
  <img src="docs/screenshots/app_icon.png" alt="Bookly App Icon" width="116" />

  <h1>Bookly</h1>

  <p><strong>Barber Shop &amp; Hair Salon SaaS Booking Platform · NestJS + PostgreSQL + Bare React Native + HeroUI v3</strong></p>

  <p>
    Multi-tenant appointment booking and shop operations platform featuring 3-layer PostgreSQL anti-double-booking protection, 3-tier service pricing, an iOS 26 Liquid Glass customer mobile app, and a dark/light Web Admin operations console.
  </p>

  <p>
    <a href="https://github.com/haevynx/bookly/actions/workflows/ci.yml">
      <img src="https://github.com/haevynx/bookly/actions/workflows/ci.yml/badge.svg" alt="Bookly CI" />
    </a>
    <img src="https://img.shields.io/badge/NestJS-11-E0234E?style=flat-square&logo=nestjs&logoColor=white" alt="NestJS 11" />
    <img src="https://img.shields.io/badge/PostgreSQL-16%20%7C%20GiST-336791?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 16" />
    <img src="https://img.shields.io/badge/Prisma-6-2D3748?style=flat-square&logo=prisma&logoColor=white" alt="Prisma 6" />
    <img src="https://img.shields.io/badge/React_Native-0.88%20Bare-61DAFB?style=flat-square&logo=react&logoColor=black" alt="Bare React Native 0.88" />
    <img src="https://img.shields.io/badge/React-19%20%7C%20HeroUI%20v3-D56036?style=flat-square&logo=react&logoColor=white" alt="React 19 + HeroUI v3" />
    <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.8" />
    <img src="https://img.shields.io/badge/Docker-Production%20Ready-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker Ready" />
  </p>

  <p>
    <a href="#mobile-app-screenshots">Mobile App</a> •
    <a href="#web-admin--api-screenshots">Web Admin</a> •
    <a href="#highlights--engineering">Engineering</a> •
    <a href="#system-architecture">Architecture</a> •
    <a href="#quick-start">Quick Start</a> •
    <a href="#production-deployment-docker">Docker Prod</a>
  </p>
</div>

---

## Mobile App Screenshots

*Bare React Native 0.88.1 + TypeScript — 23 màn hình chuẩn Apple SwiftUI / iOS 26 Liquid Glass (`@callstack/liquid-glass`), Native Bottom Tabs và Reanimated v4.*

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/mobile-home-dark.png" alt="Bookly Mobile Home Dark Mode" width="250" /><br />
      <sub><strong>Home &amp; Curated Discovery (Dark)</strong><br />Khám phá gần bạn, GPS distance &amp; iOS 26 Liquid Glass Tab Bar</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/mobile-search-light.png" alt="Bookly Mobile Search & Live Slots" width="250" /><br />
      <sub><strong>Search &amp; Live Available Slots</strong><br />Lọc chi nhánh trống hôm nay, khoảng cách km &amp; mở bản đồ</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/mobile-branch-detail.png" alt="Bookly Mobile Branch Detail" width="250" /><br />
      <sub><strong>Branch Detail &amp; Barbers</strong><br />Đánh giá xác thực, đội ngũ thợ, chính sách hủy &amp; nhắn tin</sub>
    </td>
  </tr>
</table>

<table align="center">
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/mobile-booking-services.png" alt="Bookly Mobile 5-Step Booking Flow" width="250" /><br />
      <sub><strong>5-Step Booking Flow</strong><br />Chọn tối đa 5 dịch vụ, thợ, khung giờ real-time, Voucher &amp; QR</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/mobile-splash.png" alt="Bookly Mobile Branded Splash" width="250" /><br />
      <sub><strong>Branded Precision Crest Splash</strong><br />Khởi động mượt mà, Keychain auth &amp; offline booking cache</sub>
    </td>
  </tr>
</table>

---

## Web Admin & API Screenshots

*React 19 + Vite 6 + HeroUI v3 + Iconly — chụp trực tiếp từ hệ thống chạy trên dữ liệu PostgreSQL thực tế (3 chi nhánh, 10 dịch vụ, 8 chuyên viên, 175+ lịch hẹn, 46 khách hàng CRM).*

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/admin-dashboard-dark.png" alt="Web Admin Dashboard Dark Mode" /><br />
      <sub><strong>Executive Dashboard (Dark Mode)</strong><br />KPI SQL aggregation, biểu đồ doanh thu Spline &amp; Heatmap Giờ vàng 7×4</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/admin-dashboard-light.png" alt="Web Admin Dashboard Light Mode" /><br />
      <sub><strong>Executive Dashboard (Light Mode)</strong><br />Chuyển đổi Dark/Light đồng bộ token, bảng hoa hồng thợ &amp; xuất Excel <code>.xlsx</code></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/admin-bookings-timeline.png" alt="Bookings Staff Timeline" /><br />
      <sub><strong>Staff Timeline &amp; Walk-in POS</strong><br />Lịch theo cột chuyên viên, tạo lịch Walk-in 3 lớp &amp; quét QR Check-in</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/admin-bookings-kanban.png" alt="Bookings Kanban Board" /><br />
      <sub><strong>Bookings Kanban Board</strong><br />Luồng trạng thái Chờ duyệt → Xác nhận → Đang phục vụ → Hoàn thành</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/admin-customers-crm.png" alt="Customers CRM & Loyalty" /><br />
      <sub><strong>CRM Khách hàng, Loyalty &amp; Waitlist</strong><br />LTV trọn đời, phân khúc VIP, thẻ tích tem 5/5 &amp; sổ cái điều chỉnh tem</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/admin-chat.png" alt="Live 1-on-1 Customer Chat" /><br />
      <sub><strong>Live 1-on-1 Customer Messaging</strong><br />Tư vấn kiểu tóc trực tiếp từ Mobile App &amp; mẫu trả lời nhanh</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/admin-branches.png" alt="Branches & Operating Hours" /><br />
      <sub><strong>Multi-Branch &amp; Operating Schedule</strong><br />Quản lý đa cơ sở, tự động xác nhận đặt lịch, ngày lễ &amp; thư viện ảnh/video</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/admin-services.png" alt="3-Tier Service Pricing Matrix" /><br />
      <sub><strong>3-Tier Service Pricing Catalog</strong><br />Giá gốc thương hiệu vs Ghi đè giá/thời lượng riêng theo chi nhánh &amp; thợ</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/admin-login.png" alt="Admin Partner Portal Login" /><br />
      <sub><strong>Partner &amp; Admin Portal</strong><br />Đăng ký mở tiệm, quên mật khẩu OTP &amp; tự ẩn tài khoản demo ở Production</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/api-swagger.png" alt="Swagger OpenAPI 3.0 Docs" /><br />
      <sub><strong>OpenAPI 3.0 / Swagger UI (<code>/api/docs</code>)</strong><br />Tài liệu tương tác toàn bộ <code>/api/v1</code> (mặc định tắt khi <code>NODE_ENV=production</code>)</sub>
    </td>
  </tr>
</table>

---

## Highlights & Engineering

### 1. 3-Layer Anti-Double-Booking Engine
Mọi luồng đặt lịch (Customer Mobile, Lễ tân Walk-in) và đổi lịch (Reschedule) đều được bảo vệ đồng thời ở 3 tầng — tuyệt đối không dùng kiểu *"query kiểm tra trống rồi insert"*:
- **Layer 1 — Idempotency (`Idempotency-Key`):** Chống tạo trùng lịch khi người dùng bấm đúp hoặc retry do mạng chập chờn.
- **Layer 2 — ACID Transaction + Advisory Lock (`pg_advisory_xact_lock`):** Khóa nhẹ theo `hashtext('booking:staff:' || staffId)` ngay trong transaction; khi Reschedule đổi từ thợ A sang thợ B luôn sắp xếp `[oldStaffId, newStaffId].sort()` để **triệt tiêu Deadlock**.
- **Layer 3 — PostgreSQL Exclusion Constraint (`EXCLUDE USING gist`):** Ràng buộc ở mức cơ sở dữ liệu dùng `btree_gist` trên khoảng nửa mở `[start_at, occupied_end_at)` cho các lịch đang hoạt động — tự động chặn lỗi `23P01` → `409 BOOKING_SLOT_UNAVAILABLE`.

### 2. 3-Tier Service Pricing & Price Snapshot
- Thứ tự ưu tiên giá & thời lượng rõ ràng: `staff_services` → `branch_services` → `services` (dùng toán tử `??` để bảo toàn giá khuyến mãi `0đ`).
- Toàn bộ tên dịch vụ, đơn giá, giảm giá Voucher và tổng tiền được **snapshot** vào `booking_items` & `bookings` tại thời điểm đặt lịch, bảo toàn báo cáo doanh thu lịch sử khi cửa hàng đổi giá sau này.

### 3. Multi-Tenant Security, Zero-Bloat Cloud Adapters & Concurrency
- **Authentication & Token Safety:** Argon2id password hashing, Refresh Token 384-bit lưu dạng SHA-256 + **Rotation** + **Family Reuse Detection**, kết hợp **Single-Flight Refresh Queue** trên cả Mobile và Web Admin.
- **2-Tier RBAC & Tenant Isolation:** Global Guards `ThrottlerGuard → JwtAuthGuard → PlatformRolesGuard → BusinessAccessGuard` và xác thực quyền sở hữu `businessId` đối với cả ID truyền trong request body.
- **Atomic Conditional Updates (`updateMany`):** Bảo vệ các điểm nóng đồng thời như giành lượt Voucher cuối cùng (`usedCount < usageLimit`), đổi 5 tem Loyalty (`stampsCount >= 5`), và đánh dấu nhắc lịch trước 2 giờ (`reminderSentAt IS NULL`).
- **Pluggable Production Adapters (Zero Heavy SDKs):** Tự ký **AWS Signature V4** thuần bằng `node:crypto` + `fetch` cho **Cloudflare R2 / AWS S3 / MinIO** (`ObjectStorageService`), gửi OTP email qua **Resend HTTPS API** (`MailService`), và xác thực **magic bytes** ảnh (`≤10MB`) & video (`≤50MB`) ở backend.

### 4. Full Commercial Operations (Mobile + Web Admin)
- **Customer Mobile (`apps/mobile`):** GPS Haversine discovery, bản đồ chi nhánh, đánh giá xác thực có ảnh, 5-step booking + `409 Conflict` auto-refresh, mã QR Check-in SVG, ví Gói liệu trình, Thẻ tích tem Loyalty, Chat 1-1 gửi ảnh mẫu tóc, Thêm vào lịch điện thoại & bộ đệm lịch hẹn offline.
- **Web Admin (`apps/admin`):** 13 phân hệ lazy-loaded code-split (`4.7–37.2 kB`/route), Dashboard Analytics + Heatmap 7×4 + tính hoa hồng thợ, Timeline & Kanban, Walk-in Booking, Quầy POS + Tip + In biên lai, QR Camera Scanner, CRM + Loyalty Adjust + Waitlist, Chat 1-1, Quản lý Chi nhánh/Dịch vụ/Đội ngũ/Gói/Voucher/Đánh giá và xuất bảng tính Excel `.xlsx` có định dạng.

---

## System Architecture

```mermaid
flowchart LR
  subgraph Clients["Clients"]
    Mobile["Bare React Native 0.88<br/>(apps/mobile · iOS & Android)"]
    Admin["Web Admin Console<br/>(apps/admin · React 19 + HeroUI v3)"]
  end

  subgraph Edge["Production Edge"]
    Nginx["Nginx 1.27 Reverse Proxy<br/>Same-Origin SPA · Security Headers<br/>/api/v1 & /uploads (55MB · Range)"]
  end

  subgraph Core["Modular Monolith (apps/api · NestJS 11)"]
    Pipeline["Helmet · CORS · Throttler<br/>JWT & 2-Tier RBAC · ValidationPipe"]
    Domain["Auth · Businesses · Branches · Services<br/>Staff · Schedules · Availability · Bookings<br/>CRM · Loyalty · Vouchers · Packages<br/>Waitlist · Reviews · Chat · Media · Analytics"]
    Events["EventEmitter2 Domain Events<br/>Notifications · Waitlist Auto-Notify · Reminders"]
  end

  subgraph Infra["Data & Cloud Adapters"]
    PG[("PostgreSQL 16 + Prisma 6<br/>btree_gist · EXCLUDE USING gist<br/>pg_advisory_xact_lock")]
    Storage["ObjectStorageService<br/>Local Disk (Dev) / S3 & R2 (SigV4)"]
    Mail["MailService<br/>Console (Dev) / Resend HTTPS (Prod)"]
  end

  Mobile -->|HTTPS / REST /api/v1| Nginx
  Admin -->|Same-Origin SPA| Nginx
  Nginx --> Pipeline
  Pipeline --> Domain
  Domain --> Events
  Domain --> PG
  Domain --> Storage
  Domain --> Mail
```

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Monorepo** | `pnpm` Workspaces (`node-linker=hoisted`), TypeScript 5.8, ESLint 9, Prettier 3 |
| **Backend (`apps/api`)** | Node.js 22, NestJS 11, Prisma 6, PostgreSQL 16 (`pgcrypto`, `btree_gist`), Argon2id, JWT/Passport, Zod, Pino, EventEmitter2, Swagger/OpenAPI 3.0, Jest + Supertest |
| **Web Admin (`apps/admin`)** | React 19, Vite 6 (Route `React.lazy` + `manualChunks`), HeroUI v3, Tailwind CSS v4, TanStack Query v5, Zustand v5, React Hook Form + Zod, Recharts 3, Framer Motion, Iconly, Native OpenXML `.xlsx` |
| **Mobile (`apps/mobile`)** | Bare React Native 0.88.1, React Navigation v7, Native Bottom Tabs, iOS 26 Liquid Glass (`@callstack/liquid-glass`), Reanimated v4, Keychain/Keystore, Geolocation, Image Picker, SVG QR |
| **Shared Packages** | `@bookly/shared-types` (Enums & Contracts), `@bookly/design-tokens` (Web CSS + Mobile TS Tokens) |
| **DevOps & CI/CD** | Multi-stage Dockerfiles (Non-root Node 22 + Nginx 1.27), `docker-compose.prod.yml`, PostgreSQL Backup Script, GitHub Actions CI |

---

## Repository Structure

```text
bookly/
├── .github/workflows/ci.yml            # GitHub Actions CI (Lint, Typecheck, Build, Unit + Postgres 16 E2E)
├── apps/
│   ├── api/                            # NestJS 11 Modular Monolith + Prisma 6 + PostgreSQL 16
│   │   ├── prisma/                     # Schema (19+ bảng), migrations SQL, realistic shop seed
│   │   ├── src/
│   │   │   ├── common/                 # Mail (Resend), ObjectStorage (S3/R2 SigV4), Filters, Helpers
│   │   │   ├── config/                 # Fail-fast Zod production env validation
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
│   ├── screenshots/                    # App icon, 5 Mobile captures & 10 Web Admin/Swagger captures
│   ├── architecture/                   # System Architecture & ADRs
│   ├── business-rules/                 # Booking, Availability & Concurrency Rules
│   ├── database/                       # ERD & PostgreSQL Schema
│   ├── api/                            # REST API Specification (/api/v1)
│   ├── deployment/                     # Production Deployment Guide
│   └── development/                    # 7-Phase Development Roadmap
├── docker-compose.yml                  # PostgreSQL 16 Local Dev & Test (port 5432 / 5433)
├── docker-compose.prod.yml             # Production Stack (PostgreSQL 16 + API + Admin Nginx)
├── PROJECT_STATUS.md                   # Phase progress & verified test metrics
└── LEARNING_GUIDE.md                   # Backend & Full-Stack engineering notes
```

---

## Key API Endpoints

| Area | Endpoints |
| --- | --- |
| **Auth & Security** | `POST /api/v1/auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET/PATCH/DELETE /users/me` |
| **Discovery & Catalog** | `GET /businesses`, `GET /branches/:id/services`, `GET /branches/:id/staff`, `GET /branches/:id/availability`, `GET/POST/PUT /businesses/:id/branches/:branchId/services` |
| **Bookings & POS** | `POST /bookings` (`Idempotency-Key`), `GET /bookings/my`, `PATCH /bookings/:id/{confirm,reject,start,complete,no-show,cancel,reschedule,payment-status,internal-note}`, `POST /businesses/:id/bookings/check-in` |
| **CRM, Loyalty & Growth** | `GET /businesses/:id/customers`, `POST /businesses/:id/customers/:cid/loyalty-adjust`, `POST /loyalty/:bizId/redeem`, `POST /waitlist`, `GET/PATCH /businesses/:id/waitlist`, `GET/POST /businesses/:id/vouchers`, `GET/POST /businesses/:id/packages` |
| **Engagement & Media** | `GET/POST /chat/conversations`, `POST /media/upload` (Magic-byte validated), `GET/POST /branches/:id/reviews`, `GET /notifications`, `GET /businesses/:id/analytics/overview` |

---

## Quick Start

### Prerequisites
- **Node.js** `>= 22.11.0` & **pnpm** `10.x`
- **Docker** (Docker Desktop / OrbStack / Colima) for PostgreSQL 16
- *(For Mobile)* **iOS:** macOS + Xcode + CocoaPods · **Android:** JDK 17 + Android SDK

### 1. Clone, Install & Build Shared Packages
```bash
git clone https://github.com/haevynx/bookly.git
cd bookly
pnpm install
pnpm build:shared
```

### 2. Configure Env, Start PostgreSQL 16, Migrate & Seed
```bash
cp apps/api/.env.example apps/api/.env
pnpm db:up
pnpm db:migrate
pnpm db:seed
```

<details>
<summary><b>Demo Accounts after <code>pnpm db:seed</code> (Local Development Only)</b></summary>

| Role | Email | Password | Scope |
| --- | --- | --- | --- |
| **Owner (Barber Shop)** | `owner.barber@bookly.vn` | `Owner1234!` | Full access to Classic Saigon Barber (3 branches, seeded dataset) |
| **Owner (Hair Salon)** | `owner.salon@bookly.vn` | `Owner1234!` | Full access to Lumi Hair Studio (cross-tenant isolation testing) |
| **Staff (Branch Q1)** | `staff.tuan@bookly.vn` | `Staff1234!` | Branch Q1 Bookings, CRM & Chat (blocked from Analytics & Loyalty Adjust) |
| **System Admin** | `admin@bookly.vn` | `Admin1234!` | Platform-wide user & tenant management |
| **Customer** | `customer@bookly.vn` | `Customer1234!` | Mobile booking, Loyalty, Vouchers, Packages, Chat & Reviews |

</details>

### 3. Run API, Web Admin & Mobile
```bash
# Terminal 1 — Backend API (http://localhost:3000/api/v1 · Swagger: http://localhost:3000/api/docs)
pnpm dev:api

# Terminal 2 — Web Admin Console (http://localhost:5173)
pnpm dev:admin

# Terminal 3 — Bare React Native Mobile App
pnpm dev:mobile
# iOS (first run: `cd apps/mobile/ios && pod install`)
pnpm dev:ios
# Android
pnpm dev:android
```

---

## Production Deployment (Docker)

```bash
# 1. Configure production env vars (POSTGRES_PASSWORD, JWT_ACCESS_SECRET >= 32 chars, CORS_ORIGINS, S3/R2, Resend)
# Full step-by-step HTTPS + R2 + Resend checklist: docs/deployment/production-guide.md

# 2. Build & start full stack (PostgreSQL 16 + Non-root NestJS API + Nginx Admin Reverse Proxy)
docker compose -f docker-compose.prod.yml up --build -d

# 3. Daily compressed PostgreSQL backup (14-day retention)
./infrastructure/scripts/backup-postgres.sh
```

---

## Quality & Testing

```bash
pnpm build          # Build shared-types, design-tokens, NestJS API & Web Admin (code-split)
pnpm typecheck      # TypeScript check across all 5 workspaces
pnpm lint           # ESLint across entire monorepo (0 errors)
pnpm test:api       # 18 suites · 61 unit tests (Availability, Pricing, SigV4, Env Hardening, Guards...)

# Full E2E & Concurrency Suite on real PostgreSQL 16 (port 5433)
docker compose --profile test up -d postgres_test
pnpm --filter @bookly/api exec prisma migrate deploy
pnpm test:api:e2e   # Concurrent booking race tests, Voucher/Loyalty atomicity & Cross-Tenant 403
```

---

## Design Documentation

| Document | Description |
| --- | --- |
| [System Architecture](docs/architecture/system-design.md) | Modular Monolith architecture, Monorepo design & ADRs |
| [Booking Rules & Concurrency](docs/business-rules/booking.md) | Availability engine math, State Machine & 3-layer anti-double-booking |
| [PostgreSQL Schema](docs/database/schema.md) | 19+ relational tables, `btree_gist` Exclusion Constraint & indexes |
| [REST API Specification](docs/api/api-specification.md) | Full `/api/v1` contracts, error codes & RBAC rules |
| [Production Deployment Guide](docs/deployment/production-guide.md) | Docker Compose, Nginx HTTPS, Cloudflare R2, Resend & backups |
| [Development Roadmap](docs/development/roadmap.md) | 7-Phase roadmap & milestones |
| [Project Status](PROJECT_STATUS.md) | Verified progress & test metrics |
| [Learning Guide](LEARNING_GUIDE.md) | Backend & Full-Stack engineering notes |
