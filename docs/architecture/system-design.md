# Bookly — System Architecture & Technical Design

> **Trạng thái:** Phase 0 — Đã xác nhận (Approved)
> **Cập nhật lần cuối:** 2026-11-27

---

## 1. Tổng quan sản phẩm & Chiến lược MVP

**Bookly** là nền tảng đặt lịch dịch vụ **Barber Shop** và **Hair Salon** theo định hướng kết hợp:

1. **SaaS quản lý cửa hàng (ưu tiên hàng đầu):** Quản lý thương hiệu (Business), chi nhánh (Branch), dịch vụ, nhân viên, lịch làm việc, ngày nghỉ, lịch hẹn và thống kê cơ bản.
2. **Marketplace (phát triển tăng dần):** Khách hàng tìm kiếm cửa hàng/chi nhánh, xem bảng giá/thời lượng, chọn thợ (hoặc để hệ thống gợi ý), chọn khung giờ trống và đặt/hủy lịch.

### Phạm vi MVP vs Post-MVP

| Hạng mục | Trong phạm vi MVP | Ngoài phạm vi MVP (Post-MVP) |
| :--- | :--- | :--- |
| **Ngành hàng** | Barber Shop, Hair Salon (`BARBER_SHOP`, `HAIR_SALON`, `BOTH`) | Nail, Spa, Massage, Skincare |
| **Luồng khách hàng** | Auth, xem/tìm cửa hàng & chi nhánh, xem dịch vụ, chọn 1 hoặc nhiều dịch vụ, chọn thợ hoặc bất kỳ thợ nào, xem slot trống, đặt/hủy lịch, xem lịch sử, thông báo in-app, quản lý hồ sơ | Đánh giá/review chi tiết, mã khuyến mãi/voucher, ranking & gợi ý cá nhân hóa, bản đồ định vị phức tạp |
| **Luồng cửa hàng** | Quản lý Business/Branch, danh mục dịch vụ & giá/khả dụng theo từng chi nhánh (`branch_services`), nhân viên & phân công dịch vụ, giờ mở cửa/ca làm việc/ngày nghỉ, xem lịch hẹn, xác nhận/từ chối/cập nhật trạng thái, thống kê cơ bản | POS tính tiền đầy đủ, quản lý kho sản phẩm, chấm công tính lương/hoa hồng, CRM tự động hóa |
| **Thanh toán** | Thanh toán tại cửa hàng (`PAY_AT_STORE`), ghi nhận trạng thái thanh toán/đặt cọc nội bộ (không giả lập giao dịch thật) | Tích hợp cổng thanh toán thật (VNPay, MoMo, Stripe), hoàn tiền tự động |
| **Thông báo** | In-app notification lưu DB cho các sự kiện booking | Push notification (FCM/APNs), SMS/Zalo ZNS, Email nhắc lịch tự động |
| **Ứng dụng khách hàng & quản lý shop** | **Mobile (`apps/mobile`):** tập trung 100% trải nghiệm **Customer** (Bare React Native). **Web Admin (`apps/admin`):** ứng dụng web quản trị tách riêng cho **Business Owner / Staff / System Admin** (triển khai ở Phase 6) | Ứng dụng mobile riêng cho Staff (nếu cần sau MVP) |

---

## 2. Kiến trúc tổng thể (High-Level Architecture)

Bookly áp dụng mô hình **Client–Server** với Backend theo kiến trúc **Modular Monolith** (một ứng dụng NestJS duy nhất, chia thành các module nghiệp vụ tách biệt rõ ràng, dùng chung một database PostgreSQL).

```mermaid
flowchart LR
    subgraph Clients["Frontend Clients"]
        subgraph Mobile["Mobile App — Customer (Bare React Native + TS)"]
            UI["Screens & Components"]
            TQ["TanStack Query\n(Server State)"]
            ZS["Zustand\n(Auth / Booking Draft)"]
            API_CLIENT["HTTP Client + Refresh Interceptor"]
            UI --> TQ --> API_CLIENT
            UI --> ZS
        end
        subgraph WebAdmin["Web Admin — Owner / Staff / Admin (Phase 6)"]
            ADMIN_UI["React + Vite + TypeScript\n(TanStack Query + RHF/Zod)"]
        end
    end

    subgraph Backend["NestJS API — Modular Monolith (/api/v1)"]
        GW["Middleware / Guards / Pipes\n(CORS, Rate Limit, JWT, RBAC, Validation)"]
        subgraph Modules["Domain Modules"]
            AUTH["Auth & Users"]
            BIZ["Businesses & Branches"]
            CAT["Services & BranchServices"]
            STF["Staff & StaffServices"]
            SCH["Schedules & Availability"]
            BKG["Bookings Core"]
            NTF["Notifications"]
            ANL["Analytics (Phase 6)"]
        end
        EVT["Internal Event Emitter\n(In-Process Events)"]
        GW --> Modules
        BKG --> EVT --> NTF
    end

    subgraph Infra["Infrastructure"]
        PG[("PostgreSQL 16\n(Prisma ORM + Exclusion Constraint)")]
        OBJ[("Object Storage\n(S3 / MinIO - khi cần ảnh)")]
        REDIS[("Redis\n(Bổ sung sau nếu cần cache/queue)")]
    end

    API_CLIENT -- "HTTPS REST / JSON" --> GW
    ADMIN_UI -- "HTTPS REST / JSON" --> GW
    Modules --> PG
    BIZ -. "Phase sau" .-> OBJ
    GW -. "Khi cần mở rộng" .-> REDIS
```

### Tại sao chọn Modular Monolith thay vì Microservices?

| Tiêu chí | Modular Monolith (Đề xuất) | Microservices |
| :--- | :--- | :--- |
| **Độ phức tạp vận hành** | Thấp: 1 codebase API, 1 container, 1 DB | Rất cao: service discovery, distributed tracing, message broker, nhiều DB |
| **Tính toàn vẹn dữ liệu (ACID)** | Rất cao: 1 PostgreSQL transaction kiểm tra Branch + Staff + Schedule + Booking cùng lúc | Rất khó: cần Saga pattern, eventual consistency, dễ phát sinh bug double booking |
| **Tốc độ học & phát triển** | Nhanh, dễ debug end-to-end từ Controller → Service → DB | Chậm, mất nhiều thời gian cho hạ tầng thay vì nghiệp vụ |
| **Khả năng mở rộng** | Tốt: mỗi module có ranh giới rõ; sau này vẫn tách được module độc lập nếu cần | Tốt ở quy mô tổ chức lớn (nhiều team độc lập) |

> **Góc học Backend:** Trong thực tế, phần lớn hệ thống SaaS & booking thành công đều bắt đầu bằng **Modular Monolith**. Sức mạnh của PostgreSQL nằm ở **ACID Transaction** — cho phép bạn đọc lịch làm việc, khóa nhân viên và ghi booking trong cùng một transaction nguyên tử. Nếu chia sớm thành nhiều database, bạn mất ngay lợi thế lớn nhất này.

---

## 3. Phân rã Module Backend (NestJS)

Để tránh tạo quá nhiều module nhỏ gây phụ thuộc vòng (circular dependency) nhưng vẫn giữ ranh giới nghiệp vụ rõ ràng, danh sách module ở Master Prompt được tổ chức thành **9 module MVP** + **3 module Post-MVP**:

### Các module hạ tầng dùng chung (`apps/api/src/common` & `src/core`)
- **`config`**: Đọc và validate biến môi trường ngay khi khởi động (fail-fast nếu thiếu `DATABASE_URL`, `JWT_SECRET`, ...).
- **`database`**: `PrismaService` quản lý kết nối PostgreSQL, lifecycle hook đóng kết nối an toàn khi shutdown.
- **`health`**: Endpoint `GET /api/v1/health` kiểm tra tiến trình API và kết nối DB.
- **`common`**: Global Exception Filter (chuẩn hóa lỗi HTTP + lỗi Prisma/PostgreSQL), Response Transform Interceptor, Pagination DTO, Request ID & Structured Logger (Pino).

### Các module nghiệp vụ MVP (`apps/api/src/modules`)

| Module | Bao gồm các thực thể | Trách nhiệm cốt lõi |
| :--- | :--- | :--- |
| **`auth`** | `RefreshToken` | Đăng ký, đăng nhập, cấp Access/Refresh token, Refresh Token Rotation & phát hiện reuse attack, đăng xuất, Guards (`JwtAuthGuard`, `PlatformRoleGuard`, `BusinessAccessGuard`). |
| **`users`** | `User` | Quản lý hồ sơ cá nhân, đổi mật khẩu, danh sách/quản trị user cho `SYSTEM_ADMIN`. |
| **`businesses`** | `Business`, `Branch`, `BranchImage`, `BusinessMember` | CRUD cửa hàng & chi nhánh, tìm kiếm/lọc công khai cho khách hàng, quản lý thành viên & phân quyền trong cửa hàng. |
| **`services`** | `ServiceCategory`, `Service`, `BranchService` | Quản lý danh mục dịch vụ gốc cấp Business, thời lượng/buffer và cấu hình mở bán, ghi đè giá/thời lượng theo từng chi nhánh (`branch_services`). |
| **`staff`** | `Staff`, `StaffService` | Quản lý hồ sơ nhân viên theo chi nhánh và gán kỹ năng (nhân viên làm được những dịch vụ nào, thời lượng/giá override nếu có). |
| **`schedules`** | `BranchOperatingHour`, `BranchClosure`, `StaffSchedule`, `StaffTimeOff` | Quản lý giờ mở cửa, ca làm việc định kỳ, ngày nghỉ lễ/nghỉ phép và **Availability Engine** tính toán slot trống. |
| **`bookings`** | `Booking`, `BookingItem`, `BookingStatusHistory` | Luồng đặt lịch an toàn (idempotency + transaction + lock + exclusion constraint), state machine chuyển trạng thái, hủy/đổi lịch, lịch sử thay đổi. |
| **`notifications`** | `Notification` | Lắng nghe sự kiện booking (`@nestjs/event-emitter`), tạo và truy vấn thông báo in-app, đánh dấu đã đọc. |
| **`analytics`** *(Phase 6)* | *(Truy vấn tổng hợp)* | Thống kê cơ bản cho chủ cửa hàng: số booking theo trạng thái, doanh thu hoàn thành/dự kiến, top dịch vụ, số lượt theo nhân viên. |

### Module định hướng Post-MVP (chưa triển khai ở MVP)
- **`payments`**: Giao dịch cổng thanh toán trực tuyến & quản lý hoàn tiền/đặt cọc thật.
- **`reviews`**: Đánh giá cửa hàng/nhân viên sau khi booking đạt trạng thái `COMPLETED`.
- **`promotions`**: Mã giảm giá, combo khuyến mãi theo khung giờ.

### Quy tắc phụ thuộc giữa các module (Dependency Rule)
- Mọi module chỉ gọi module khác thông qua **exported Service** (không truy cập chéo repository/internal helper).
- `bookings` gọi `schedules` (Availability/Validation) và phát event cho `notifications`; `notifications` **không** import `bookings` để tránh vòng lặp phụ thuộc.

---

## 4. Kiến trúc bảo mật & Phân quyền (Authentication & RBAC)

### 4.1. Luồng Request đi qua các lớp bảo vệ (NestJS Pipeline)

```mermaid
flowchart LR
    REQ["HTTP Request"] --> MW["1. Middleware\n(Request ID, Helmet, CORS)"]
    MW --> RL["2. ThrottlerGuard\n(Rate Limiting)"]
    RL --> JWT["3. JwtAuthGuard\n(Verify Access Token)"]
    JWT --> RBAC["4. Role & Tenant Guard\n(PlatformRole / BusinessAccess)"]
    RBAC --> PIPE["5. ValidationPipe\n(DTO + class-validator)"]
    PIPE --> CTRL["6. Controller"]
    CTRL --> SVC["7. Service\n(Business Rules + AuthZ check)"]
    SVC --> DB["8. Prisma / PostgreSQL"]
    DB --> INT["9. Response Interceptor\n(Serialize & Strip Sensitive Fields)"]
    INT --> RES["HTTP Response"]
```

> **Góc học Backend:** Đây là xương sống của mọi ứng dụng NestJS. Khi debug một request bị từ chối:
> - `401 Unauthorized` → thường dừng ở bước **3 (JwtAuthGuard)** do thiếu/hết hạn token.
> - `403 Forbidden` → thường dừng ở bước **4 (RBAC/Tenant Guard)** hoặc **7 (Service ownership check)** do đúng người dùng nhưng không có quyền trên tài nguyên đó.
> - `400 Bad Request` → dừng ở bước **5 (ValidationPipe)** do dữ liệu đầu vào sai định dạng.

### 4.2. Mô hình phân quyền 2 tầng (Platform Role + Business Membership)

Thay vì nhồi mọi vai trò vào một cột `users.role` duy nhất (khiến chủ tiệm không thể tự đi đặt lịch ở tiệm khác và khó kiểm soát đa cửa hàng), Bookly tách rõ:

1. **Tầng nền tảng (`users.platform_role`):**
   - `USER`: Tài khoản người dùng thông thường (mặc định có đầy đủ quyền của **Customer** để tìm tiệm và đặt lịch).
   - `SYSTEM_ADMIN`: Quản trị nền tảng Bookly (xem/tạm khóa cửa hàng, hỗ trợ xử lý sự cố).
2. **Tầng cửa hàng (`business_members` — Tenant-scoped RBAC):**
   - `OWNER`: Toàn quyền trên `business_id` đó và tất cả các `branch` thuộc business (tạo chi nhánh, dịch vụ, nhân viên, xem thống kê, xử lý mọi booking của business).
   - `STAFF`: Quyền giới hạn trong `business_id` và `branch_id` được gán (xem lịch làm việc của mình, xem và cập nhật trạng thái các booking được gán cho mình hoặc thuộc chi nhánh theo quy tắc nghiệp vụ).
   - *(Mở rộng sau: `MANAGER` — quản lý một chi nhánh cụ thể).*

**Quy tắc kiểm tra quyền truy cập tài nguyên (Anti-IDOR / Cross-tenant Isolation):**
- Không bao giờ tin `businessId` hay `userId` do client gửi lên nếu không đối chiếu với `req.user.id` từ JWT.
- Mọi thao tác quản trị trên Branch/Service/Staff/Booking đều phải kiểm tra: `user` có phải `OWNER` của `business_id` sở hữu tài nguyên đó, hoặc `STAFF` thuộc đúng `branch_id`/`staff_id` hay không.
- Khách hàng (`Customer`) chỉ xem/hủy được booking có `booking.customer_id === req.user.id`.

### 4.3. Chi tiết bảo mật Auth
- **Password hashing:** Dùng **Argon2id** (`argon2` package) — thuật toán hiện đại chống brute-force GPU tốt hơn bcrypt (nếu gặp vấn đề native build trên môi trường cụ thể sẽ fallback sang `bcrypt` cost 12, đã ghi rõ trong tiêu chuẩn).
- **Token lifecycle:**
  - `Access Token` (JWT, ký bằng secret riêng): thời hạn ngắn (**15 phút**), chứa payload tối giản `{ sub: userId, role: platformRole }`.
  - `Refresh Token` (chuỗi ngẫu nhiên bảo mật cao hoặc signed token, thời hạn **30 ngày**): lưu **SHA-256 hash** trong bảng `refresh_tokens` kèm `family_id`.
- **Refresh Token Rotation & Reuse Detection:**
  - Mỗi lần client gọi `POST /api/v1/auth/refresh`, token cũ bị đánh dấu `revoked_at` và cấp cặp token mới trong cùng `family_id`.
  - Nếu một refresh token **đã bị thu hồi** lại bị gửi lên lần nữa (dấu hiệu bị đánh cắp), hệ thống **thu hồi toàn bộ token trong cùng `family_id`** và trả `401 Unauthorized`, buộc người dùng đăng nhập lại an toàn.
- **Rate Limiting:**
  - Áp dụng chặt hơn cho các endpoint nhạy cảm: `POST /auth/login`, `POST /auth/register`, `POST /auth/refresh`, `POST /bookings`.
  - MVP sử dụng in-memory throttler của `@nestjs/throttler`; khi chạy nhiều instance API sẽ chuyển storage sang Redis.
- **Data Exposure:** Dùng Response DTO / explicit `select` trong Prisma; tuyệt đối không trả `password_hash`, `refresh_tokens`, hoặc dữ liệu nội bộ (`internal_note`) ra cho khách hàng.

---

## 5. Kiến trúc Mobile (Bare React Native + TypeScript)

Tuân thủ Master Prompt: sử dụng **React Native CLI / Bare React Native** (không dùng Expo).

```text
apps/mobile/src/
├── app/                   # App entry, Providers (QueryClient, Navigation, SafeArea)
├── navigation/            # RootNavigator, AuthStack, CustomerTabs, BookingFlowStack
├── features/              # Tổ chức theo tính năng (feature-based)
│   ├── auth/              # Login, Register, token storage (Keychain/EncryptedStorage)
│   ├── businesses/        # Home, Search, Business Listing, Business Detail
│   ├── booking/           # Service Selection, Staff Selection, Slot Picker, Confirm, Success
│   ├── appointments/      # My Appointments, Booking Detail, Cancel modal
│   ├── notifications/     # Notification list & unread badge
│   └── profile/           # User profile & settings
├── shared/
│   ├── api/               # Axios/Fetch instance, auth refresh interceptor, error parser
│   ├── components/        # Reusable UI primitives (Button, Card, Input, EmptyState)
│   ├── hooks/             # Custom hooks
│   ├── theme/             # Design tokens (colors, typography, spacing)
│   └── utils/             # Format tiền VND, format giờ theo branch timezone
```

### Phân tách State trên Mobile
- **Server State (TanStack Query):** Danh sách cửa hàng, chi tiết chi nhánh, dịch vụ, slot trống (không cache quá lâu — `staleTime` ngắn / refetch khi focus), danh sách lịch hẹn, thông báo.
- **Client State (Zustand):** Trạng thái đăng nhập (`authStore`), draft dữ liệu đang chọn trong wizard đặt lịch (`bookingDraftStore`: branchId, selectedServiceIds, selectedStaffId, selectedSlot).
- **Form State (React Hook Form + Zod):** Form đăng nhập, đăng ký, cập nhật hồ sơ, nhập ghi chú/lý do hủy.
### Lưu token an toàn trên Mobile
- Lưu Refresh Token trong secure storage (`react-native-keychain` — Keychain trên iOS, Keystore trên Android), không lưu token nhạy cảm bằng `AsyncStorage` thuần.

### 5.2. Kiến trúc Web Admin (`apps/admin` — Phase 6)
Để tách biệt rõ trải nghiệm đặt lịch của Khách hàng (Mobile) với công cụ vận hành cửa hàng nhiều bảng biểu/lịch trình của Chủ tiệm & Nhân viên, màn hình quản trị được tách thành một ứng dụng web riêng:
- **Công nghệ đề xuất:** **React + Vite + TypeScript** (SPA nội bộ sau đăng nhập, không cần SSR của Next.js giúp cấu hình gọn nhẹ và build cực nhanh).
- **Dùng chung hệ sinh thái với Mobile:** **TanStack Query**, **Zustand**, **React Hook Form + Zod**, và tái sử dụng types/enums trực tiếp từ `packages/shared-types`.
- **Phạm vi chức năng (Phase 6):** Đăng nhập Owner/Staff/Admin, quản lý Business/Branch, cấu hình menu `branch_services`, nhân viên & lịch làm việc, quản lý bảng lịch hẹn (xác nhận/từ chối/hoàn thành/thu tiền tại cửa hàng), thông báo và thống kê cơ bản.

---

## 6. Cấu trúc Monorepo & Lựa chọn công cụ

### Công cụ quản lý Monorepo (Đã chốt)
- **Package Manager:** **`pnpm` workspaces** kết hợp `.npmrc` cấu hình **`node-linker=hoisted`** để tránh xung đột symlink với Metro bundler / CocoaPods / Gradle của Bare React Native, đồng thời tận dụng tốc độ cài đặt và giao thức `workspace:*`.
- **Build Orchestration:** Chưa dùng Turborepo/Nx ở MVP (chỉ có 2–3 apps và 1–2 packages nên scripts pnpm gốc đã đủ sạch và dễ hiểu; có thể thêm sau nếu cần).

### Cấu trúc thư mục mục tiêu (`bookly/`)

```text
/Users/thannguyenthuthao/Workspace/apps/bookly/   # Monorepo Root
├── .npmrc                       # node-linker=hoisted (tương thích Bare React Native)
├── pnpm-workspace.yaml          # apps/*, packages/*
├── package.json                 # Root workspace scripts
├── apps/
│   ├── api/                     # NestJS + Prisma + PostgreSQL
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   ├── migrations/      # Bao gồm custom SQL cho Exclusion Constraint
│   │   │   └── seed.ts
│   │   ├── src/
│   │   │   ├── config/
│   │   │   ├── common/
│   │   │   ├── database/
│   │   │   ├── health/
│   │   │   └── modules/
│   │   └── test/                # Integration & E2E tests (bao gồm concurrency test)
│   ├── mobile/                  # Bare React Native + TypeScript (Customer App)
│   └── admin/                   # React + Vite + TypeScript (Shop Management Web — Phase 6)
├── packages/
│   ├── shared-types/            # Enum, API response types, Zod schemas dùng chung API, Mobile & Web Admin
│   └── shared-config/           # ESLint, Prettier, TypeScript base config (tạo khi cần ở Phase 1)
├── infrastructure/
│   └── docker/                  # Init scripts cho PostgreSQL (enable btree_gist, v.v.)
├── docs/
│   ├── architecture/
│   │   └── system-design.md
│   ├── database/
│   │   └── schema.md
│   ├── api/
│   │   └── api-specification.md
│   ├── business-rules/
│   │   └── booking.md
│   └── development/
│       └── roadmap.md
├── docker-compose.yml           # PostgreSQL 16 (local dev + test DB)
├── AGENTS.md
├── PROJECT_STATUS.md
├── LEARNING_GUIDE.md
└── README.md
```

---

## 7. Chiến lược Hạ tầng, Observability & Testing

### Hạ tầng Local & Deployment
- **Local Development:** `docker-compose.yml` chạy PostgreSQL 16 (có thể thêm dịch vụ `postgres_test` riêng trên port khác để chạy integration/E2E test không ảnh hưởng dữ liệu dev).
- **CI (GitHub Actions — Phase 7):** Chạy tự động `lint`, `typecheck`, `unit tests`, và `integration/concurrency tests` với PostgreSQL service container trên mỗi Pull Request.
- **Production Deployment (định hướng):** Nginx reverse proxy (HTTPS/TLS) → NestJS API container → Managed PostgreSQL + Object Storage cho ảnh cửa hàng/avatar.

### Observability cơ bản ngay từ đầu
- **Structured Logging (Pino):** Log dạng JSON có `requestId`, `userId`, `method`, `path`, `statusCode`, `durationMs`; redact hoàn toàn trường `password`, `authorization`, `refreshToken`.
- **Health Check:** `GET /api/v1/health` kiểm tra kết nối PostgreSQL (`SELECT 1`).

### Chiến lược kiểm thử (Testing Pyramid)
1. **Unit Tests (Jest):** Logic tính toán availability (trừ giờ nghỉ, break, booking hiện có, buffer, timezone), chuyển đổi trạng thái booking state machine, kiểm tra chính sách hủy lịch.
2. **Integration Tests (Jest + PostgreSQL thật):** Repository/Service tương tác Prisma + DB thật; **bắt buộc có concurrency test** bắn đồng thời `Promise.all` nhiều request đặt cùng 1 slot cho cùng 1 nhân viên và khẳng định chính xác **1 thành công (`201`)**, các request còn lại bị từ chối (`409 Conflict`).
3. **E2E API Tests (Supertest + PostgreSQL thật):** Luồng đầy đủ Auth (register → login → refresh rotation → reuse attack blocked), RBAC & cross-tenant isolation (Owner A không sửa được Branch/Booking của Owner B), luồng đặt lịch & hủy lịch end-to-end.

---

## 8. Các quyết định kiến trúc đã chốt (Approved Decisions)

1. **Multi-tenant RBAC 2 tầng:** `users.platform_role` + `business_members.role` (`OWNER` | `STAFF`, gắn `business_id` / `branch_id`).
2. **Modular Monolith:** NestJS + PostgreSQL + Prisma; không dùng Redis ở Phase 1–5.
3. **Monorepo & Thư mục gốc:** Đặt tại thư mục con `bookly/` (`/Users/thannguyenthuthao/Workspace/apps/bookly`), quản lý bằng **`pnpm` workspaces** với `.npmrc` (`node-linker=hoisted`).
4. **Dịch vụ theo chi nhánh ngay từ MVP:** Bổ sung bảng `branch_services` cho phép từng chi nhánh bật/tắt dịch vụ và ghi đè giá/thời lượng riêng.
5. **Tách riêng Web Admin cho cửa hàng:** `apps/mobile` tập trung vào Customer; `apps/admin` (Web — React + Vite + TypeScript) phục vụ Business Owner / Staff / System Admin ở Phase 6.
6. **Tài nguyên ảnh (Upload):** Ở Phase 1–5 dùng URL ảnh (seed dữ liệu mẫu); tích hợp Object Storage (MinIO/S3) khi cần upload trực tiếp ở Phase 6.
