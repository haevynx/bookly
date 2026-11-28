# Bookly — Development Roadmap & Phase Dependencies

> **Trạng thái:** Phase 0 — Đã xác nhận (Approved)
> **Cập nhật lần cuối:** 2026-11-27

---

## 1. Biểu đồ phụ thuộc giữa các Phase

```mermaid
flowchart LR
    P0["Phase 0\nDiscovery &\nArchitecture"] --> P1["Phase 1\nMonorepo, Docker &\nDB Foundation"]
    P1 --> P2["Phase 2\nAuth, Users &\nRBAC"]
    P2 --> P3["Phase 3\nBusiness, Branch,\nServices & Staff"]
    P3 --> P4["Phase 4\nSchedules, Availability\n& Booking Core"]
    P4 --> P5["Phase 5\nMobile App\n(Customer Flows)"]
    P4 --> P6["Phase 6\nShop Management,\nNotifications & Analytics"]
    P5 --> P7["Phase 7\nHardening, Testing,\nCI/CD & Deploy"]
    P6 --> P7
```

**Lý do sắp xếp thứ tự này:**
- Hoàn thiện toàn bộ **lõi Backend & Booking Engine (Phase 1 → 4)** trước khi làm UI Mobile (Phase 5) giúp Mobile luôn tích hợp với API thật có Swagger rõ ràng, không phải viết mock data rồi đập đi sửa lại.
- Phase 5 (Mobile Customer Flows) và Phase 6 (Shop Management, Notifications, Analytics) đều phụ thuộc vào Phase 4 và có thể thực hiện tuần tự để giữ nhịp độ dễ kiểm soát và dễ học.

---

## 2. Chi tiết từng Phase

### Phase 0 — Discovery & Architecture *(Đã hoàn thành & Xác nhận)*
- **Mục tiêu:** Thống nhất phạm vi MVP, kiến trúc hệ thống, database schema, booking concurrency design, API specification và quy tắc làm việc trước khi viết dòng code đầu tiên.
- **Deliverables:**
  - `docs/architecture/system-design.md`
  - `docs/business-rules/booking.md`
  - `docs/database/schema.md`
  - `docs/api/api-specification.md`
  - `docs/development/roadmap.md`
  - `AGENTS.md`, `PROJECT_STATUS.md`, `LEARNING_GUIDE.md`
- **Trạng thái Exit Criteria:** Đã chốt toàn bộ 5 quyết định kiến trúc (`pnpm` hoisted, `branch_services`, Web Admin `apps/admin`, Booking MVP rules, thư mục `bookly/`).

---

### Phase 1 — Monorepo Foundation, Tooling, Docker & Database Connection
- **Phụ thuộc:** Phase 0 được duyệt.
- **Mục tiêu:** Dựng nền tảng monorepo gọn sạch trong `bookly/`, chạy được PostgreSQL trên Docker, khởi chạy NestJS API kết nối thành công tới DB qua Prisma, có Swagger, logging, validation và health check.
- **Hạng mục chính:**
  - Khởi tạo workspace bằng **`pnpm` workspaces** + `.npmrc` (`node-linker=hoisted`) + `packages/shared-types`.
  - Tạo `docker-compose.yml` chạy PostgreSQL 16 (dev DB + test DB riêng) kèm init script `btree_gist`.
  - Khởi tạo `apps/api` (NestJS + TypeScript + Prisma + Swagger + Pino logger + Config validation + Global Exception Filter + Response Interceptor).
  - Thiết lập `GET /api/v1/health` kiểm tra app + PostgreSQL.
  - Khởi tạo khung `apps/mobile` (Bare React Native + TypeScript) ở mức tối thiểu có thể build/verify cấu trúc workspace (chưa làm màn hình nghiệp vụ).
  - Viết `README.md` hướng dẫn chạy local từ con số 0.
- **Tiêu chí hoàn thành:** `docker compose up -d`, `prisma migrate dev`, khởi động API và gọi `GET /api/v1/health` trả `200 OK`, mở được Swagger `/api/docs`.

---

### Phase 2 — Authentication, Users & RBAC Foundation
- **Phụ thuộc:** Phase 1.
- **Mục tiêu:** Xây dựng hệ thống xác thực an toàn và nền tảng phân quyền 2 tầng (`PlatformRole` + `BusinessMemberRole`).
- **Hạng mục chính:**
  - Prisma schema & migration cho `users`, `refresh_tokens`, `business_members` (cùng skeleton `businesses` nếu cần FK, hoặc tạo migration Users + RefreshTokens trước và tách BusinessAccessGuard ở đầu Phase 3 — khuyến nghị tạo `users` + `refresh_tokens` trong Phase 2, test kỹ Auth + PlatformRoleGuard, rồi bổ sung `BusinessAccessGuard` ngay khi có bảng `businesses`/`business_members` ở Phase 3).
  - Hash mật khẩu bằng Argon2id.
  - Endpoints: `/auth/register`, `/auth/login`, `/auth/refresh` (rotation + reuse detection), `/auth/logout`, `/auth/logout-all`, `/users/me`, `/users/me/password`.
  - Rate limiting cho các endpoint auth.
  - Unit + E2E tests: đăng ký, đăng nhập, token hết hạn, refresh rotation, reuse attack thu hồi toàn bộ family, không lộ `passwordHash`.
- **Tiêu chí hoàn thành:** Toàn bộ auth E2E tests pass trên PostgreSQL test DB.

---

### Phase 3 — Businesses, Branches, Services & Staff
- **Phụ thuộc:** Phase 2.
- **Mục tiêu:** Hoàn thiện mô hình dữ liệu SaaS đa cửa hàng/đa chi nhánh, dịch vụ, nhân viên và phân quyền truy cập theo cửa hàng/chi nhánh.
- **Hạng mục chính:**
  - Prisma migrations cho `businesses`, `business_members`, `branches`, `branch_images`, `service_categories`, `services`, `branch_services`, `staff`, `staff_services`.
  - Triển khai `BusinessAccessGuard` (kiểm tra `OWNER` / `STAFF` + `branchId` scope).
  - CRUD quản trị cho Business, Branch, ServiceCategory, Service, **BranchService** (bật/tắt dịch vụ & ghi đè giá/thời lượng theo chi nhánh), Staff, StaffService.
  - Public discovery endpoints cho khách hàng (`GET /businesses`, `GET /branches/:id`, `GET /branches/:id/services` với giá/thời lượng hiệu lực theo chi nhánh, `GET /branches/:id/staff?serviceIds=...`) có search, filter theo `category`/`city`/`district` và pagination.
  - Script `prisma/seed.ts` tạo dữ liệu mẫu thực tế (2–3 Barber Shop & Hair Salon với nhiều chi nhánh, dịch vụ, nhân viên).
  - Integration/E2E tests: **bắt buộc test cross-tenant isolation** (Owner A không thể đọc/sửa/xóa tài nguyên của Owner B).
- **Tiêu chí hoàn thành:** Seed chạy sạch, toàn bộ CRUD + Public listing + Cross-tenant RBAC tests pass.

---

### Phase 4 — Schedules, Availability Engine & Booking Core *(Trọng tâm Backend)*
- **Phụ thuộc:** Phase 3.
- **Mục tiêu:** Xây dựng trái tim nghiệp vụ của Bookly — tính slot trống chính xác theo múi giờ và đặt lịch an toàn tuyệt đối chống double booking.
- **Hạng mục chính:**
  - Prisma migrations cho `branch_operating_hours`, `branch_closures`, `staff_schedules`, `staff_time_offs`, `bookings`, `booking_items`, `booking_status_histories`.
  - **Custom SQL Migration** kích hoạt `btree_gist`, tạo Exclusion Constraint `bookings_no_overlapping_staff_slot` và Partial Unique Index cho `idempotency_key`.
  - Module `schedules`: CRUD giờ mở cửa, ca làm việc, ngày nghỉ + **`AvailabilityService`** (kiểm tra `branch_services.is_available`, áp dụng quy tắc ưu tiên 3 tầng `staff_services → branch_services → services`, hỗ trợ nhiều dịch vụ, buffer time, múi giờ chi nhánh, chọn thợ cụ thể & "Bất kỳ nhân viên nào").
  - Module `bookings`:
    - `POST /api/v1/bookings` (Idempotency + Transaction + `pg_advisory_xact_lock` + re-validate availability + Exclusion Constraint fallback `23P01 → 409`).
    - State machine & action endpoints (`/confirm`, `/reject`, `/start`, `/complete`, `/no-show`, `/cancel`, `/reschedule`).
    - Snapshot giá/thời lượng + ghi `booking_status_histories`.
  - Bộ test chuyên sâu:
    - Unit test `AvailabilityService` (break, time-off, closure, buffer, timezone, min/max advance).
    - **Concurrency integration test:** bắn song song 5–10 request đặt cùng 1 slot của cùng 1 thợ → chứng minh **chính xác 1 request `201`**, toàn bộ còn lại `409`.
    - Test idempotency retry, hủy lịch quá hạn `422`, đổi lịch an toàn rollback khi slot mới trùng, state transition bất hợp lệ `409`.
- **Tiêu chí hoàn thành:** 100% unit + integration + concurrency tests pass trên PostgreSQL thật.

---

### Phase 5 — Mobile App (Bare React Native — Luồng Khách hàng)
- **Phụ thuộc:** Phase 4 (API đặt lịch đã hoàn thiện và kiểm thử xong).
- **Mục tiêu:** Xây dựng ứng dụng di động React Native tích hợp trực tiếp API thật cho toàn bộ hành trình khách hàng.
- **Chia theo luồng (không tạo tất cả màn hình 1 lúc):**
  1. **Foundation & Auth Flow:** Navigation, Theme, API Client (auto refresh token interceptor), Keychain token storage, Splash/Onboarding, Login, Register.
  2. **Discovery Flow:** Home, Search & Filter, Business Listing, Business Detail & Branch Detail.
  3. **Booking Wizard Flow:** Service Selection (đa dịch vụ + tính tổng dự kiến) → Staff Selection (chọn thợ hoặc "Bất kỳ") → Date & Time Slot Picker (gọi `/availability`) → Booking Confirmation (sinh `Idempotency-Key`, xử lý `409` mượt mà bằng cách refresh slots) → Booking Success.
  4. **Post-Booking & Profile Flow:** My Appointments (Upcoming / Past), Booking Detail, Cancel / Reschedule, Profile & Settings.
- **Tiêu chí hoàn thành:** Chạy được end-to-end từ đăng ký → tìm tiệm → đặt lịch → xem & hủy lịch trên simulator/emulator với API local.

---

### Phase 6 — Web Admin (`apps/admin`), In-App Notifications & Basic Analytics
- **Phụ thuộc:** Phase 4 (và song song hoặc sau Phase 5).
- **Mục tiêu:** Hoàn thiện hệ thống thông báo in-app theo sự kiện, thống kê cơ bản và tách riêng ứng dụng **Web Admin (`apps/admin`)** cho Business Owner / Staff / System Admin.
- **Hạng mục chính:**
  - Backend module `notifications`: bảng `notifications`, lắng nghe event từ `bookings` (`@nestjs/event-emitter`), tạo thông báo cho Customer và Owner/Staff, API đọc/đánh dấu đã đọc.
  - Backend module `analytics`: endpoint `GET /businesses/:businessId/analytics/overview` (doanh thu hoàn thành/dự kiến, số booking theo trạng thái, top dịch vụ, hiệu suất nhân viên).
  - Mobile (`apps/mobile`): Bổ sung màn hình Notifications + Unread badge cho Customer.
  - **Web Admin (`apps/admin` — React + Vite + TypeScript + TanStack Query):** Đăng nhập Owner/Staff/Admin, quản lý Business/Branch, cấu hình `branch_services`, nhân viên & lịch làm việc, quản lý lịch hẹn theo ngày (xác nhận/từ chối/hoàn thành/thu tiền tại cửa hàng), thông báo và dashboard thống kê cơ bản.
  - *(Tùy chọn)* Tích hợp upload ảnh với Object Storage (MinIO local / S3 compatible) nếu cần.
- **Tiêu chí hoàn thành:** Sự kiện đặt/xác nhận/hủy lịch tự động sinh thông báo; Owner/Staff vận hành được lịch hẹn, menu chi nhánh và xem thống kê chính xác trên Web Admin `apps/admin`.

---

### Phase 7 — Testing, Security Hardening, CI/CD & Deployment Readiness
- **Phụ thuộc:** Phase 5 & Phase 6.
- **Mục tiêu:** Nâng cấp dự án đạt chuẩn portfolio sẵn sàng demo và triển khai thực tế.
- **Hạng mục chính:**
  - Rà soát bảo mật (CORS theo env, Helmet, rate limiting, kiểm tra không lộ sensitive fields, kiểm tra lại toàn bộ RBAC endpoints).
  - Bổ sung test còn thiếu, đo coverage cho phần core booking & auth.
  - Thiết lập GitHub Actions CI (`.github/workflows/ci.yml`): lint, typecheck, build, chạy unit + integration/concurrency test với PostgreSQL service container.
  - Viết `Dockerfile` production (multi-stage build) cho `apps/api` và mẫu cấu hình `infrastructure/nginx/` reverse proxy.
  - Cập nhật tài liệu `README.md`, kiến trúc và hướng dẫn demo portfolio.
- **Tiêu chí hoàn thành:** CI xanh 100%, Docker production image build & chạy được, đầy đủ tài liệu để tự tin thuyết trình kỹ thuật.
