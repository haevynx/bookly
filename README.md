# Bookly — Barber Shop & Hair Salon Booking Platform

Nền tảng đặt lịch & quản lý cửa hàng **Barber Shop / Hair Salon** theo kiến trúc **Monorepo** (`pnpm` workspaces), **NestJS Modular Monolith**, **PostgreSQL + Prisma** và **Bare React Native + TypeScript**.

---

## Cấu trúc Monorepo

```text
bookly/
├── apps/
│   ├── api/                 # NestJS + Prisma + PostgreSQL (/api/v1, Swagger /api/docs)
│   ├── mobile/              # Bare React Native CLI + TypeScript (Customer App)
│   └── admin/               # Web Admin (React + Vite + TypeScript — Owner/Staff/Admin)
├── packages/
│   └── shared-types/        # Enums & API response types dùng chung
├── infrastructure/
│   └── docker/postgres/     # Init SQL script (pgcrypto, btree_gist)
├── docs/                    # Tài liệu kiến trúc, DB schema, API spec, booking rules, roadmap
├── docker-compose.yml       # PostgreSQL 16 (dev + test profile)
├── AGENTS.md                # Quy tắc kỹ thuật cho AI Agent
├── PROJECT_STATUS.md        # Tiến độ từng Phase & ADRs đã chốt
└── LEARNING_GUIDE.md        # Lộ trình học Backend cùng dự án Bookly
```

---

## Yêu cầu môi trường

- **Node.js** `>= 22.11.0` (React Native 0.88 requirement)
- **pnpm** `10.x`
- **Docker** (Docker Desktop / OrbStack / Colima) để chạy PostgreSQL 16
- **iOS (macOS):** Xcode + CocoaPods
- **Android:** JDK 17 + Android SDK (`ANDROID_HOME`)

---

## Khởi chạy nhanh (Local Development)

### 1. Cài đặt dependencies & build shared types
```bash
cd bookly
pnpm install
pnpm build:shared
```

### 2. Tạo file `.env` cho Backend
```bash
cp apps/api/.env.example apps/api/.env
```

### 3. Khởi chạy PostgreSQL 16 bằng Docker Compose, chạy migration & seed dữ liệu mẫu
```bash
pnpm db:up
pnpm db:migrate
pnpm db:seed
```
*(Nếu muốn khởi chạy thêm PostgreSQL test trên port `5433`: `docker compose --profile test up -d`.)*

Tài khoản mẫu sau khi chạy `pnpm db:seed` (chỉ dùng cho môi trường dev local):
- **System Admin:** `admin@bookly.vn` / `Admin1234!`
- **Owner (Barber Shop):** `owner.barber@bookly.vn` / `Owner1234!`
- **Owner (Hair Salon):** `owner.salon@bookly.vn` / `Owner1234!`
- **Staff (Chi nhánh Q1):** `staff.tuan@bookly.vn` / `Staff1234!`
- **Customer:** `customer@bookly.vn` / `Customer1234!`

### 4. Khởi chạy Backend API
```bash
pnpm dev:api
```
- **Health Check:** `http://localhost:3000/api/v1/health`
- **Swagger UI:** `http://localhost:3000/api/docs`

### 5. Khởi chạy Web Admin (`apps/admin`)
```bash
pnpm dev:admin
```
- **Web Admin URL:** `http://localhost:5173` (mặc định gọi API tại `http://localhost:3000/api/v1`, có thể đổi qua biến môi trường `VITE_API_URL`)
- **Production build:** `pnpm build:admin`

### 6. Khởi chạy Mobile (Bare React Native)
```bash
# Terminal 1: Khởi chạy Metro bundler
pnpm dev:mobile

# Terminal 2 — iOS (cài pods lần đầu trong apps/mobile/ios)
cd apps/mobile/ios && pod install && cd ../..
pnpm --filter @bookly/mobile ios

# Terminal 2 — Android
pnpm --filter @bookly/mobile android
```

---

## Lệnh kiểm tra chất lượng

```bash
pnpm build          # Build shared-types, NestJS API và Web Admin (Vite)
pnpm typecheck      # TypeScript check toàn bộ monorepo (shared-types, api, mobile, admin)
pnpm lint           # ESLint toàn bộ monorepo
pnpm format:check   # Kiểm tra format Prettier
pnpm test:api       # Chạy unit tests cho API
pnpm test:api:e2e   # Chạy E2E tests trên PostgreSQL test (port 5433)
```

---

## Tài liệu thiết kế (Phase 0)

- [System Architecture](docs/architecture/system-design.md)
- [Booking Rules & Concurrency](docs/business-rules/booking.md)
- [PostgreSQL Schema](docs/database/schema.md)
- [REST API Specification](docs/api/api-specification.md)
- [Development Roadmap](docs/development/roadmap.md)
