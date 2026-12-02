# PROJECT_STATUS.md — Tiến độ dự án Bookly

> **Cập nhật lần cuối:** 2026-11-30
> **Phase hiện tại:** **Commercial Feature Pack (Waves 1–3) + Phase 6 hoàn tất** *(Đã xác minh — Sẵn sàng sang Stage 4 Admin UI polish & Phase 7 Deployment)*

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
| **7** | Testing, Security Hardening, CI/CD & Deployment | ⚪ Chưa bắt đầu | Security audit, CI/CD GitHub Actions, Docker production build & deployment guide |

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
| **Stage 4** | Admin Web (`apps/admin` — Shell, Dashboard, Appointments, Services, Staff, Notifications, Users) | ⚪ Chờ duyệt Stage 3 | Chuyển toàn bộ trang Admin sang `iconsax-reactjs` + thiết kế tiết chế chuẩn Linear/Stripe + gỡ `@phosphor-icons/react` + kiểm chứng giao diện trình duyệt |
| **Stage 5** | Refinement (Responsive, Motion, Accessibility, Visual Regression) | ⚪ Chưa bắt đầu | Chuẩn hóa trước khi sang Phase 7 |

---

## 4. Commercial Feature Pack (Waves 1–3 — Chuẩn thương mại)
- [x] **Wave 1 — Trust & Discovery:** Verified Reviews & Ratings (`reviews` + denormalized ratings trên `businesses`/`branches`/`staff`, Owner reply trên Admin), Favorites (`favorite_branches` + tim lưu trên Mobile), GPS Haversine distance (`km`) & sort "Gần tôi nhất" / "Đánh giá cao nhất".
- [x] **Wave 2 — Growth & In-Store:** Vouchers & Promotions (`vouchers` với atomic usage-limit protection + snapshot giảm giá trên `bookings`, quản lý trên Admin), QR Check-in (`BookingQrCode` SVG chuẩn ISO Version 2 trên Mobile + `POST /businesses/:id/bookings/check-in` trên Admin), Loyalty Stamp Cards (`loyalty_accounts` / `loyalty_transactions`, tự tích tem khi `COMPLETED`, đổi 5 tem lấy voucher 50.000đ).
- [x] **Wave 3 — Operations & Craft:** Booking Reminder Scheduler (`BookingReminderService` tự gửi `BOOKING_REMINDER` trước 2 giờ, idempotent qua `reminderSentAt`), nút "Thêm vào Lịch" trên Mobile, Waitlist tự động báo khi có lịch hủy (`waitlist_entries` + `@OnEvent(booking.cancelled)`), Stylist Portfolio Gallery (`staff_portfolio_images` trên Mobile & Admin).

---

## 5. Bước tiếp theo

Chờ người dùng trải nghiệm bản nâng cấp Commercial Waves 1–3 trên Mobile & Web Admin trước khi chuyển sang **Stage 4 — Admin Web UI Polish** hoặc **Phase 7 — Security Hardening, CI/CD & Deployment**.
