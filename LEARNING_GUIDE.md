# LEARNING_GUIDE.md — Lộ trình học Backend cùng dự án Bookly

Tài liệu này được viết riêng cho bạn (nền tảng **React Native + TypeScript**) để vừa xây dựng **Bookly**, vừa nắm vững tư duy và kỹ năng **Backend Engineering** thực chiến.

---

## 1. Cách học hiệu quả khi đi từ Mobile/Frontend sang Backend

Khi làm React Native, bạn đã rất quen với:
- Quản lý state, bất đồng bộ (`async/await`), TypeScript types, gọi API và hiển thị dữ liệu.

Khi bước sang Backend, **3 thay đổi tư duy quan trọng nhất** là:
1. **Concurrency (Đồng thời):** Trên app mobile chỉ có 1 người dùng đang bấm màn hình của họ. Trên Backend, **100 người có thể bấm cùng 1 nút tại cùng 1 mili-giây** và cùng đọc/ghi vào 1 database.
2. **Data Integrity (Toàn vẹn dữ liệu là sống còn):** Giao diện sai có thể sửa và reload là hết. Dữ liệu sai trong database (trùng lịch hẹn, mất doanh thu lịch sử do đổi giá, xóa nhầm chi nhánh làm mồ côi booking) sẽ gây hậu quả kéo dài.
3. **Zero Trust (Không bao giờ tin Client):** Mọi request gửi lên API đều có thể bị giả mạo qua curl/Postman. Validation, tính tiền, kiểm tra quyền sở hữu và kiểm tra khung giờ trống **bắt buộc phải thực hiện ở Backend**.

---

## 2. Kiến thức cốt lõi đã tiếp cận ở Phase 0

Dưới đây là những khái niệm nền tảng bạn nên đọc và nắm ý chính ngay sau Phase 0 (chưa cần nhớ cú pháp, chỉ cần hiểu *vấn đề* và *tại sao*):

### 2.1. Modular Monolith vs Microservices
- **Vấn đề:** Nên chia hệ thống thành 1 server hay nhiều server?
- **Hiểu nhanh:** Hãy tưởng tượng Modular Monolith như một ứng dụng React Native được chia folder `features/` gọn gàng, chỉ có 1 app duy nhất. Nhờ dùng chung 1 PostgreSQL database, các nghiệp vụ phức tạp như Booking có thể chạy trong **1 ACID transaction** an toàn. Microservices chỉ nên dùng khi công ty có nhiều team độc lập cần deploy riêng.

### 2.2. Luồng sống của một Request trong NestJS
Khác với React component render từ trên xuống, NestJS xử lý HTTP request theo dạng "đường ống" (Request Lifecycle):
```text
HTTP Request
  → Middleware (gắn requestId, CORS, Helmet)
  → Guards (AuthN: bạn là ai? AuthZ: bạn có quyền vào cửa hàng này không?)
  → Pipes (ValidationPipe: body/query có đúng kiểu DTO không?)
  → Controller (nhận request, gọi Service — KHÔNG viết business logic ở đây)
  → Service (xử lý nghiệp vụ, transaction, gọi Prisma)
  → Database (PostgreSQL thực thi SQL & kiểm tra ràng buộc)
  → Interceptors (đóng gói response theo format chuẩn, ẩn trường nhạy cảm)
  → Exception Filter (nếu có lỗi ở bất kỳ bước nào, biến thành JSON error sạch sẽ)
```

### 2.3. Authentication (AuthN) vs Authorization (AuthZ) & Multi-tenancy
- **Authentication (`401 Unauthorized`):** Xác minh danh tính ("Bạn là user `u-123` nhờ JWT hợp lệ").
- **Authorization (`403 Forbidden`):** Xác minh quyền hạn ("User `u-123` có phải `OWNER` của `business-A` không?").
- **Lỗi IDOR kinh điển:** Nhiều lập trình viên mới chỉ check "user đã đăng nhập chưa" mà quên check "`booking` này có thuộc `user` đó hoặc `business` của user đó không". Nếu bỏ sót, Owner A chỉ cần đổi UUID trên URL là sửa được lịch của Owner B!

### 2.4. PostgreSQL Relational Modeling, Override Precedence & Snapshot Pattern
- **Tại sao tách `businesses` và `branches`?** Để hỗ trợ 1 thương hiệu có nhiều chi nhánh mà không trùng lặp thông tin thương hiệu/menu gốc.
- **Mô hình ghi đè 3 tầng (`staff_services` → `branch_services` → `services`):** Một mẫu thiết kế SaaS rất phổ biến trong thực tế: bảng gốc (`services`) giữ giá/thời lượng mặc định, bảng chi nhánh (`branch_services`) ghi đè nếu chi nhánh có giá riêng (hoặc tắt dịch vụ), và bảng nhân viên (`staff_services`) ghi đè cho thợ cấp cao. Khi tính giá thực tế ta dùng chuỗi fallback `staffOverride ?? branchOverride ?? baseService` (trong SQL là `COALESCE`).
- **Tại sao `booking_items` lưu `unit_price_snapshot`?** Nếu tháng 11 cắt tóc 100k, tháng 12 tiệm tăng lên 120k, lịch sử hóa đơn tháng 11 **vẫn phải là 100k**.
- **Soft Delete (`deleted_at`) vs Hard Delete (`DELETE FROM`):** Dữ liệu giao dịch/lịch hẹn gần như không bao giờ xóa cứng để bảo toàn lịch sử đối soát.

### 2.5. Race Condition, Transaction, Lock & Exclusion Constraint
- **Vấn đề cốt lõi nhất của Bookly:** 2 người cùng đọc thấy slot 10:00 trống và cùng `INSERT` → Double Booking!
- **3 thuật ngữ bạn sẽ thực hành trực tiếp ở Phase 4:**
  1. **Idempotency:** Gửi cùng 1 request nhiều lần (do mạng lag/retry) vẫn chỉ tạo ra đúng 1 kết quả.
  2. **Transaction & Advisory Lock:** Gom nhiều câu lệnh SQL thành 1 khối "hoặc thành công hết, hoặc rollback hết", và khóa nhẹ theo `staff_id` để các request trùng thợ xếp hàng lần lượt.
  3. **Exclusion Constraint (`EXCLUDE USING gist`):** Giao cho chính PostgreSQL đứng ra canh gác ở tầng thấp nhất — về mặt toán học không bao giờ có 2 khoảng `[start_at, occupied_end_at)` trùng nhau cho cùng 1 thợ.

### 2.6. Timezone (`TIMESTAMPTZ`) & Money (`INTEGER`)
- Luôn lưu mốc thời gian thực tế bằng **UTC (`TIMESTAMPTZ`)**; chỉ chuyển đổi sang giờ địa phương (`branch.timezone`) khi tính khung giờ mở cửa hoặc hiển thị cho người dùng.
- Không bao giờ dùng kiểu `Float`/`Double` để lưu tiền tệ vì lỗi làm tròn nhị phân.

---

## 3. Kiến thức Backend đã thực hành trong Phase 1

Trong Phase 1, bạn vừa hoàn thiện bộ khung vận hành của một Backend NestJS + PostgreSQL thực chiến. Dưới đây là 5 điểm cốt lõi bạn nên đọc trực tiếp trong code để hiểu sâu:

### 3.1. Fail-fast Environment Validation (`apps/api/src/config/env.validation.ts`)
- **Vấn đề:** Nếu thiếu `DATABASE_URL` hoặc nhập sai `PORT`, app không nên chạy lên rồi đến nửa tiếng sau mới crash khi có request đầu tiên.
- **Cách làm:** `ConfigModule.forRoot({ validate: validateEnv })` chạy **Zod** ngay lúc khởi động server; nếu thiếu biến môi trường, app dừng ngay và in rõ tên biến bị sai.

### 3.2. Đường ống xử lý Request trong NestJS (`apps/api/src/main.ts` & `app.module.ts`)
Hãy thử mở từng file theo đúng thứ tự một request `GET /api/v1/health` đi qua:
1. `RequestIdMiddleware` (`src/common/middleware/request-id.middleware.ts`): Gắn `req.requestId` và header `X-Request-Id` để truy vết log.
2. `ValidationPipe` (`src/main.ts`): Tự động kiểm tra DTO, loại bỏ field thừa (`whitelist: true`, `forbidNonWhitelisted: true`) và trả lỗi chuẩn `VALIDATION_ERROR`.
3. `HealthController` (`src/health/health.controller.ts`): Chỉ nhận request, gọi `PrismaService.ping()` — không viết raw SQL trực tiếp trong controller.
4. `PrismaService` (`src/database/prisma.service.ts`): Mở/đóng kết nối PostgreSQL qua `OnModuleInit` / `OnModuleDestroy`, thực thi `SELECT 1` để đo độ trễ DB.
5. `ResponseTransformInterceptor` (`src/common/interceptors/response-transform.interceptor.ts`): Tự động bọc mọi dữ liệu trả về thành `{ data, meta: { timestamp, requestId } }`.
6. `AllExceptionsFilter` (`src/common/filters/all-exceptions.filter.ts`): Mạng lưới an toàn bắt mọi lỗi — từ `HttpException`, lỗi Prisma (`P2002` → `409`, `P2025` → `404`), đến lỗi PostgreSQL Exclusion Constraint (`23P01` → `409 BOOKING_SLOT_UNAVAILABLE`) — và chuẩn hóa JSON lỗi mà không lộ stack trace.

### 3.3. Prisma Migration vs Custom SQL Migration (`apps/api/prisma/migrations/`)
- `20261127150346_init_schema`: Prisma tự sinh DDL tạo 19 bảng, enums, foreign keys và indexes từ `schema.prisma`.
- `20261127150400_add_custom_constraints_and_booking_exclusion`: Migration SQL viết tay cho những tính năng mạnh của PostgreSQL mà Prisma DSL chưa hỗ trợ trực tiếp (`btree_gist`, `EXCLUDE USING gist`, Partial Unique Index `WHERE deleted_at IS NULL`, `CHECK` constraints).
- **Bài học quan trọng:** Mọi thay đổi DB đều nằm trong `prisma/migrations/` và được quản lý bằng Git để máy dev, máy test và production luôn có cấu trúc giống hệt nhau.

### 3.4. Monorepo + Bare React Native (Bài học Full-stack rất hay gặp lỗi!)
- Khi dùng `pnpm` monorepo với Bare React Native, dependencies được nâng (hoist) lên `bookly/node_modules`.
- Do đó 3 công cụ native phải biết cách tìm gói ở root:
  - **Metro (`metro.config.js`):** Thêm `watchFolders` và `nodeModulesPaths` tới monorepo root.
  - **Android Gradle (`android/settings.gradle`, `android/app/build.gradle`):** Dùng `node --print require.resolve(...)` thay vì đường dẫn cứng `../node_modules/...`.
  - **iOS CocoaPods (`ios/Podfile`):** Luôn chạy `pod install` với working directory bên trong `apps/mobile/ios` để Node tự tìm lên `bookly/node_modules/@react-native-community/cli`.

### 3.5. Bài tập nhỏ bạn nên tự thử trước khi vào Phase 2 (~15 phút)
1. Mở terminal chạy `pnpm dev:api`, truy cập `http://localhost:3000/api/docs` để xem Swagger UI tự sinh từ code.
2. Thử tắt Docker PostgreSQL (`pnpm db:down`) rồi gọi `curl http://localhost:3000/api/v1/health` để quan sát `AllExceptionsFilter` trả về `503 Service Unavailable` kèm `DATABASE_UNAVAILABLE` như thế nào, sau đó bật lại bằng `pnpm db:up`.
3. Mở `pnpm db:studio` (Prisma Studio) để xem trực quan 19 bảng đã tạo trong PostgreSQL.

---

## 4. Kiến thức Backend đã thực hành trong Phase 2

Phase 2 là nền móng bảo mật cho toàn bộ ứng dụng. Hãy mở đọc các file dưới đây để nắm chắc 5 kỹ thuật Backend thực tế:

### 4.1. Argon2id cho mật khẩu vs SHA-256 cho Refresh Token (`apps/api/src/modules/auth/auth.service.ts`)
- **Tại sao mật khẩu phải dùng Argon2id (chậm, tốn RAM)?** Vì mật khẩu người dùng có entropy thấp (dễ đoán); thuật toán chậm giúp chặn tấn công brute-force bằng GPU ngay cả khi DB bị lộ.
- **Tại sao Refresh Token lại dùng SHA-256 (nhanh)?** Vì `rt_<48 random bytes>` có 384 bit entropy (bất khả thi để brute-force), ta cần tra cứu nhanh `WHERE token_hash = $1` trong PostgreSQL mà vẫn không lưu raw token dưới dạng plain text!

### 4.2. Refresh Token Rotation & Reuse Attack Detection
Hãy đọc kỹ hàm `refresh()` trong `auth.service.ts` và kịch bản test trong `apps/api/test/auth-users.e2e-spec.ts`:
- Mỗi lần gọi `POST /auth/refresh`, token cũ bị đánh dấu `revoked_at` và sinh token mới trong **cùng `family_id`**.
- Nếu kẻ tấn công đánh cắp token cũ và dùng lại sau khi người dùng hợp pháp đã xoay vòng → DB thấy `revoked_at !== null` → hệ thống lập tức **thu hồi TOÀN BỘ token cùng `family_id`** và trả `401 TOKEN_REUSE_DETECTED`. Người dùng thật chỉ cần đăng nhập lại là an toàn tuyệt đối.

### 4.3. Secure-by-Default với Global Guards (`apps/api/src/app.module.ts`)
Thay vì phải nhớ gắn `@UseGuards(JwtAuthGuard)` lên hàng chục controller (chỉ cần quên 1 route là lộ dữ liệu!), ta đăng ký 4 Guard toàn cục theo thứ tự:
```text
ThrottlerGuard → JwtAuthGuard → PlatformRolesGuard → BusinessAccessGuard
```
Mọi endpoint mặc định **yêu cầu đăng nhập**, chỉ những route gắn tường minh `@Public()` (như `/health`, `/auth/login`, `/auth/register`, `/auth/refresh`) mới mở công khai.

### 4.4. Tại sao `JwtStrategy.validate()` vẫn kiểm tra DB?
JWT vốn stateless, nhưng nếu `SYSTEM_ADMIN` khóa một tài khoản gian lận (`isActive = false`), ta muốn chặn tài khoản đó **ngay lập tức** thay vì đợi Access Token hết hạn sau 15 phút. Vì vậy `JwtStrategy.validate()` truy vấn nhanh `SELECT id, ... FROM users WHERE id = $1 AND is_active = true AND deleted_at IS NULL` bằng Primary Key index (< 1ms).

### 4.5. Bài học debugging thực tế trong Phase 2 (ESM vs CommonJS)
Khi cài `@nestjs/jwt` và `@nestjs/passport` mà không pin major version, npm kéo v12 (đã chuyển sang `"type": "module"` cho NestJS 12), làm Jest CommonJS lỗi `SyntaxError: Cannot use import statement outside a module`. Cách xử lý đúng là tìm nguyên nhân gốc trong `node_modules/*/package.json` và pin đồng bộ `@nestjs/jwt@^11` & `@nestjs/passport@^11` khớp với `@nestjs/core@^11` — tuyệt đối không chắp vá cấu hình Jest bừa bãi.

### 4.6. Bài tập nhỏ bạn có thể tự thử sau Phase 2 (~15 phút)
1. Mở Swagger `http://localhost:3000/api/docs`, thử gọi `POST /api/v1/auth/register`, bấm nút **Authorize** ở góc trên phải để dán `accessToken`, rồi thử gọi `GET /api/v1/users/me` và `GET /api/v1/admin/users` (sẽ thấy `403 FORBIDDEN`).
2. Chạy `pnpm test:api:e2e` và đọc file `apps/api/test/auth-users.e2e-spec.ts` để xem cách viết test gọi API thật trên PostgreSQL thật bằng Supertest.

---

## 5. Kiến thức Backend đã thực hành trong Phase 3

Phase 3 là bài học cốt lõi về **SaaS Multi-tenancy** và **Relational Querying** với Prisma + PostgreSQL:

### 5.1. Bảo vệ Multi-tenant ở cả 2 lớp: Guard + Service Validation
- **Lớp Guard (`BusinessAccessGuard`):** Đọc `:businessId` (và `:branchId` nếu có) trên URL, đối chiếu với bảng `business_members` trong DB trước khi vào Controller. Nhờ đó Owner B không bao giờ đụng được vào route `/businesses/:bizA/...`.
- **Lớp Service (Chống Cross-Tenant ID Injection trong Request Body):** Điều gì xảy ra nếu Owner B gọi đúng route của mình (`PUT /businesses/:bizB/branches/:branchB/services`) — Guard cho qua — nhưng trong JSON body lại nhét `serviceId` thuộc **Business A**?
  - Trong `ServicesService.syncBranchServices()` và `StaffService.assignStaffServices()`, ta luôn truy vấn `WHERE id IN (serviceIds) AND business_id = $businessId AND deleted_at IS NULL` rồi kiểm tra `validServices.length === serviceIds.length`. Nếu thiếu dù chỉ 1 dịch vụ thuộc tenant khác → từ chối ngay lập tức!

### 5.2. Lọc "Nhân viên làm được TẤT CẢ dịch vụ đã chọn" (Relational Division)
Hãy xem `BusinessesService.listPublicBranchStaff()` khi khách chọn combo `[svcFade, svcShave]`:
- Nếu chỉ viết `staffServices: { some: { serviceId: { in: [svcFade, svcShave] } } }`, Prisma sẽ trả về cả thợ chỉ biết làm **1 trong 2** dịch vụ (sai nghiệp vụ!).
- Cách đúng là dùng `AND: serviceIds.map((serviceId) => ({ staffServices: { some: { serviceId } } }))` — ép PostgreSQL kiểm tra nhân viên phải có **đủ mọi dịch vụ** trong combo.

### 5.3. Quy tắc ghi đè 3 tầng (`service-pricing.helper.ts`)
Thay vì viết lặp lại phép `??` ở nhiều nơi, ta gom về 1 pure function `resolveEffectiveServicePricing`:
```text
staff_services override ?? branch_services override ?? services base default
```
Dùng toán tử `??` (nullish coalescing) thay vì `||` là cực kỳ quan trọng: nếu chi nhánh/nhân viên đặt giá khuyến mãi `0` đồng (`priceOverrideAmount = 0`), `??` giữ đúng `0`, còn `||` sẽ hiểu nhầm `0` là falsy và nhảy về giá gốc!

### 5.4. Viết Seed Script Idempotent (`apps/api/prisma/seed.ts`)
Một seed script tốt có thể chạy lặp lại nhiều lần (`pnpm db:seed && pnpm db:seed`) mà không crash lỗi duplicate key nhờ sử dụng `upsert` hoặc `findFirst → create`.

### 5.5. Bài tập nhỏ bạn nên tự thử sau Phase 3 (~15 phút)
1. Chạy `pnpm dev:api`, mở Swagger `http://localhost:3000/api/docs` và thử gọi không cần đăng nhập:
   - `GET /api/v1/businesses` (thấy 2 tiệm vừa seed: *Classic Saigon Barber* và *Lumi Hair Studio*)
   - Lấy `branchId` của chi nhánh Quận 1 vs Quận 7 rồi gọi `GET /api/v1/branches/:branchId/services` để thấy cùng dịch vụ *Cắt tóc Skin Fade* nhưng Q1 là `150.000đ` còn Q7 là `120.000đ`, và Q7 ẩn *Cạo mặt khăn nóng*.
2. Đăng nhập bằng tài khoản `owner.barber@bookly.vn` / `Owner1234!` và thử `PATCH` vào `Lumi Hair Studio` → quan sát `403 TENANT_ACCESS_DENIED`.

---

## 6. Kiến thức Backend đã thực hành trong Phase 4 *(Trọng tâm Portfolio!)*

Đây là phần kiến thức Backend giá trị nhất của Bookly — nếu đi phỏng vấn Backend Engineer, bạn hoàn toàn có thể mở trực tiếp 3 file `interval.helper.ts`, `bookings.service.ts` và `bookings-concurrency.e2e-spec.ts` để trình bày:

### 6.1. Toán học khoảng nửa mở `[start, end)` (`interval.helper.ts`)
- Mọi khoảng thời gian trong Availability Engine đều là **half-open interval `[startMs, endMs)`** (bao gồm đầu, không bao gồm cuối).
- Hai khoảng `[A1, A2)` và `[B1, B2)` giao nhau khi và chỉ khi `A1 < B2 && B1 < A2`. Nhờ đó lịch `[10:00, 10:30)` và lịch `[10:30, 11:00)` **KHÔNG** bị coi là trùng!
- **Lõi thuật toán Availability:** `Free = (BranchOperatingHour ∩ StaffSchedule) \ (Break ∪ Closures ∪ TimeOffs ∪ PastCutoff ∪ ActiveBookings[start, occupiedEnd))`.

### 6.2. Tại sao dùng `pg_advisory_xact_lock` + `EXCLUDE USING gist`? (`bookings.service.ts`)
1. **Tại sao `SELECT ... FROM bookings FOR UPDATE` không đủ?** Khi chưa có lịch nào lúc `10:00`, câu `SELECT` trả về 0 dòng nên không có dòng nào để khóa — 2 request cùng thấy trống và cùng `INSERT`!
2. **`pg_advisory_xact_lock(hashtext('booking:staff:' + staffId))`:** Lấy một khóa nhẹ theo khóa logic `staffId` ngay trong transaction. Transaction thứ 2 đặt cho cùng thợ Minh sẽ đợi vài mili-giây cho Transaction 1 commit xong rồi mới kiểm tra → thấy ngay lịch đã bị chiếm và trả `409`. Khóa tự động nhả khi `COMMIT` hoặc `ROLLBACK`, không bao giờ bị treo lock!
3. **Ngăn Deadlock khi Reschedule đổi nhân viên:** Khi đổi lịch từ thợ A sang thợ B, nếu Tx1 khóa A→B và Tx2 khóa B→A sẽ xảy ra **Deadlock**. Trong `rescheduleBooking()`, ta luôn `.sort()` danh sách `[oldStaffId, newStaffId]` theo thứ tự từ điển trước khi khóa → triệt tiêu hoàn toàn deadlock!
4. **PostgreSQL Exclusion Constraint (`bookings_no_overlapping_staff_slot`):** Ngay cả khi có code bỏ qua lock và ghi thẳng vào bảng `bookings` (đã chứng minh trong test `CONCURRENCY #3`!), PostgreSQL dùng GiST index chặn ở tầng thấp nhất với mã `23P01`.

### 6.3. Bài học thực tế từ lỗi E2E vừa gặp trong Phase 4
1. **Rate Limit khi chạy E2E:** Khi test tạo 21 user trong 1.5 giây, `@Throttle(limit: 20)` chặn request thứ 21 bằng `429` — chứng tỏ rate limit hoạt động thật! Cách xử lý chuẩn là `skipIf: () => nodeEnv === 'test'` trong `ThrottlerModule` thay vì tắt hay nới lỏng rate limit ở production.
2. **Nested Write trong Prisma:** Nếu gọi `tx.booking.update({ include: { statusHistories: true } })` rồi mới gọi `tx.bookingStatusHistory.create()`, object trả về sẽ thiếu bản ghi history vừa tạo. Dùng nested write `statusHistories: { create: { ... } }` bên trong `booking.update()` vừa gọn 1 query vừa trả về đủ lịch sử ngay lập tức!

### 6.4. Bài tập nhỏ bạn nên tự thử sau Phase 4 (~15 phút)
1. Đọc test `CONCURRENCY #1` và `CONCURRENCY #3` trong `apps/api/test/bookings-concurrency.e2e-spec.ts` và chạy `pnpm test:api:e2e`.
2. Mở Swagger `http://localhost:3000/api/docs` (sau khi chạy `pnpm dev:api`), thử gọi `GET /api/v1/branches/:branchId/availability` cho ngày mai trên dữ liệu đã seed, rồi đăng nhập `customer@bookly.vn` / `Customer1234!` để thử gọi `POST /api/v1/bookings` kèm header `Idempotency-Key` 2 lần giống nhau!

---

## 7. Kiến thức Full-Stack đã thực hành trong Phase 5

Khi kết nối Mobile với một Backend bảo mật cao (Refresh Token Rotation + Anti-Double-Booking), bạn sẽ thấy rõ **tại sao kiến trúc Backend quyết định cách viết Client**:

### 7.1. Single-Flight Refresh Token trên Client (`apps/mobile/src/shared/api/httpClient.ts`)
- **Tình huống thực tế rất hay gây bug:** Access Token hết hạn sau 15 phút. Người dùng mở app, màn hình gọi song song 2 API (`GET /users/me` và `GET /bookings/my`). Cả 2 cùng trả `401`.
- Nếu mỗi request tự gọi `POST /auth/refresh` với cùng một `refreshToken` cũ: Request 1 xoay vòng thành công, Request 2 đến sau 5ms bị Backend coi là **tấn công dùng lại token (`TOKEN_REUSE_DETECTED`)** và lập tức đá người dùng đăng xuất!
- **Cách xử lý chuẩn (`inflightRefreshPromise`):** Giữ một promise dùng chung cấp module. Request 2 thấy đang có một lần refresh đang chạy nên `await` chính promise đó, lấy Access Token mới và retry — chỉ gửi đúng **1** request `/auth/refresh` lên Backend!

### 7.2. Sinh `Idempotency-Key` theo ý định đặt lịch (`useBookingDraftStore.ts`)
- `idempotencyKey` được sinh 1 lần khi khách chọn xong dịch vụ/thợ/slot và chỉ sinh mới khi khách đổi lựa chọn.
- Nếu khách bấm nút "Xác nhận đặt lịch" khi mạng chập chờn và bấm thử lại, app gửi đúng `Idempotency-Key` đó → Backend trả lại lịch hẹn cũ thay vì tạo 2 lịch hẹn.

### 7.3. Xử lý `409 Conflict` mượt mà thay vì báo lỗi chung chung (`BookingConfirmScreen.tsx`)
- Vì Mobile không giữ chỗ tạm thời (no temporary hold), vẫn có xác suất 2 người cùng chọn 10:00.
- Khi nhận `409 BOOKING_SLOT_UNAVAILABLE`, app không chỉ in lỗi đỏ mà chủ động `invalidateQueries(['availability'])`, xóa `selectedSlot` cũ và đưa khách về màn hình chọn giờ đã cập nhật slot mới nhất.

---

## 8. Kiến thức Backend & Monorepo đã thực hành trong Phase 6

### 8.1. Event-Driven Decoupling trong Modular Monolith (`EventEmitter2`)
- **Vấn đề:** Nếu `BookingsService` gọi trực tiếp `NotificationsService.create(...)` bên trong transaction tạo lịch hẹn, hai module sẽ bị **tightly coupled** (ràng buộc chặt), và nếu gửi thông báo lỗi thì có nguy cơ làm hỏng/rollback cả giao dịch đặt lịch!
- **Giải pháp chuẩn:**
  - `BookingsService` chỉ phát ra **Domain Event** (`booking.created`, `booking.confirmed`, `booking.rejected`, `booking.cancelled`, `booking.rescheduled`) **SAU KHI** `prisma.$transaction()` đã commit thành công, và bỏ qua nếu request là idempotent replay.
  - `NotificationsListener` (`@OnEvent(...)`) lắng nghe độc lập và bọc `try/catch` + log lỗi.
  - Ta dùng `await this.eventEmitter.emitAsync(...)` bên ngoài transaction (có `try/catch`) để vừa không bao giờ làm lỗi nghiệp vụ booking, vừa đảm bảo không có dangling promise sau khi HTTP response kết thúc (tránh flaky E2E test và lỗi đóng connection).
  - Sau này khi cần gửi Push Notification (FCM/APNs) hoặc Email/SMS bất đồng bộ, chỉ cần gắn thêm listener hoặc chuyển event sang **BullMQ / Redis** mà không sửa một dòng code nào trong `BookingsService`!

### 8.2. SQL Aggregation cho Analytics không bị N+1 (`analytics.service.ts`)
- **Sai lầm phổ biến của người mới học Backend:** Lấy toàn bộ `prisma.booking.findMany(...)` về RAM của Node.js rồi dùng `.filter()` / `.reduce()` tính tổng doanh thu. Khi tiệm có 50.000 lịch hẹn, server sẽ tràn RAM (OOM) và cực chậm!
- **Cách làm chuẩn:** Đẩy toàn bộ việc đếm và cộng tổng xuống PostgreSQL bằng `groupBy` và `aggregate`, đồng thời chạy song song 5 truy vấn độc lập bằng `Promise.all(...)`:
  1. `booking.groupBy({ by: ['status'], _count, _sum })` → vừa có phân bổ trạng thái vừa có doanh thu `COMPLETED` và dự kiến (`CONFIRMED + IN_PROGRESS`).
  2. `booking.aggregate({ where: { paymentStatus: 'PAID' }, _sum })` → doanh thu đã thu tiền thực tế.
  3. `bookingItem.groupBy({ by: ['serviceId', 'serviceNameSnapshot'], orderBy: { _count }, take: 5 })` → Top 5 dịch vụ đặt nhiều nhất từ dữ liệu **snapshot** (nên dù đổi giá dịch vụ sau này, báo cáo lịch sử vẫn chính xác tuyệt đối!).
  4. `booking.groupBy({ by: ['staffId', 'status'], _count, _sum })` → hiệu suất từng nhân viên.

### 8.3. Bài học thực tế Monorepo: ESM (Vite) vs CommonJS (NestJS) với `@bookly/shared-types`
- Khi chạy `vite build` cho `apps/admin`, Rollup báo lỗi `"BookingStatus" is not exported by packages/shared-types/dist/index.js`.
- **Nguyên nhân gốc:** `packages/shared-types/dist` được biên dịch ra **CommonJS** để NestJS chạy ổn định trên Node/Jest, còn Rollup (production bundler của Vite) chỉ tự chuyển đổi CJS trong `node_modules` chứ không áp dụng cho workspace nội bộ nằm ngoài `node_modules`.
- **Cách xử lý chuẩn:** Cấu hình `resolve.alias` trong `apps/admin/vite.config.ts` trỏ `@bookly/shared-types` trực tiếp vào `packages/shared-types/src/index.ts` (giống trường `"react-native": "./src/index.ts"` của Metro). Nhờ vậy Vite vừa dùng native ESM, tree-shake sạch, vừa hỗ trợ HMR tức thì khi sửa shared types!

### 8.4. Bài tập nhỏ bạn nên tự thử sau Phase 6 (~15 phút)
1. Chạy song song `pnpm dev:api` (port `3000`) và `pnpm dev:admin` (port `5173`), mở trình duyệt vào `http://localhost:5173`.
2. Đăng nhập bằng nút điền nhanh **Owner (Barber Shop)** → xem Dashboard Analytics, thử chuyển chi nhánh Quận 1 / Quận 7 ở mục `Dịch vụ chi nhánh (branch_services)`, rồi đăng xuất và thử đăng nhập bằng **Staff Q1** để quan sát quyền `OWNER`-only ẩn tab Analytics và tự động giới hạn phạm vi chi nhánh.

---

## 8B. Kiến thức Backend nâng cao trong Commercial Waves 1–3

1. **Atomic Conditional Update (`updateMany` với điều kiện nghiệp vụ ở `WHERE`):**
   - Dùng cùng một mẫu thiết kế cho 3 bài toán concurrency thực tế: **tranh mã Voucher cuối cùng** (`usedCount < usageLimit`), **đổi tem Loyalty** (`stampsCount >= 5`), và **giành quyền gửi Reminder** (`reminderSentAt IS NULL`). Đọc kiểm chứng thực tế tại `apps/api/test/commercial-features.e2e-spec.ts` (5 khách đặt song song cùng 1 mã `usageLimit = 1` → đúng 1 thành công, 4 thất bại, `usedCount === 1`).
2. **Bẫy thực tế của Global Response Interceptor (`ResponseTransformInterceptor`):**
   - Interceptor dùng structural check (`Array.isArray(items) && typeof pagination === 'object'`) để tách `{ data: items, meta: pagination }`. Khi một endpoint cần trả thêm object `summary` đi kèm danh sách (`GET /branches/:id/reviews`), trả `{ summary, reviews, pagination }` thay vì dùng tên khóa `items` giúp giữ nguyên cấu trúc payload qua interceptor.
3. **Soft-Delete + Anonymize PII (`DELETE /api/v1/users/me`):**
   - Không `DELETE` cứng dòng `users` vì khóa ngoại `bookings` cần giữ sổ sách doanh thu cửa hàng; thay vào đó ghi `deletedAt`, `isActive = false`, ẩn danh `email`/`phone` và thu hồi toàn bộ `refresh_tokens` trong 1 transaction.
4. **Haversine Distance & Graceful Shutdown:**
   - Tính khoảng cách đường chim bay theo tọa độ WGS-84 ngay bằng pure function (`geo.helper.ts`), không cần cài PostGIS cho MVP. Bật `app.enableShutdownHooks()` và `clearInterval` trong `BookingReminderService.onModuleDestroy()` để server tắt êm không rò rỉ kết nối DB hay timer.
5. **Web Admin Commercial Operations (CRM, Waitlist, Loyalty Adjust & Walk-in Idempotency):**
   - **Tái sử dụng lõi Booking 3 lớp cho Walk-in:** Quầy lễ tân gọi cùng endpoint `POST /bookings` kèm `bookedForName`/`bookedForPhone` và header `Idempotency-Key` (`crypto.randomUUID()`), nên dù 1 lễ tân và 1 khách mobile bấm cùng 1 slot ở cùng mili-giây, `pg_advisory_xact_lock` + PostgreSQL Exclusion Constraint vẫn đảm bảo không bao giờ double booking.
   - **CRM Aggregation & Manual Loyalty Ledger:** Không tạo bảng dư thừa khi chưa cần — `GET /businesses/:businessId/customers` tổng hợp trực tiếp từ `bookings` + `loyalty_accounts` + hồ sơ tóc trên `users` theo tenant `businessId`, còn điều chỉnh tem thủ công (`POST .../loyalty-adjust`) chạy trong `$transaction` và luôn ghi `LoyaltyTransaction` kèm lý do để kiểm toán minh bạch.
   - **UTF-8 BOM cho xuất CSV tiếng Việt (`\uFEFF`):** Microsoft Excel trên Windows/macOS mặc định đoán sai encoding nếu file CSV không có tiền tố BOM UTF-8; thêm `\uFEFF` ở đầu chuỗi CSV giúp bảng lương, lịch hẹn và danh bạ khách mở ra đúng dấu tiếng Việt ngay lập tức.

---

## 9. Kiến thức Backend & DevOps đã thực hành trong Phase 7 *(Production Engineering)*

1. **Fail-Fast Production Env Hardening (`apps/api/src/config/env.validation.ts`):**
   - Dùng `z.superRefine()` để chặn lỗi cấu hình ngay khi container vừa khởi động: từ chối `JWT_ACCESS_SECRET` còn chữ placeholder dev khi `NODE_ENV=production`, tự động tắt Swagger (`SWAGGER_ENABLED=false`) để không lộ bản đồ API công khai, và bắt buộc đủ bộ khóa khi bật `MAIL_PROVIDER=resend` hoặc `STORAGE_PROVIDER=s3`.
2. **Adapter Pattern không thừa thãi cho Mail & Object Storage (`MailService` & `ObjectStorageService`):**
   - Thay vì cài hàng chục MB SDK nặng (`@aws-sdk/client-s3`, `nodemailer`), dự án tự ký **AWS Signature Version 4** thuần bằng `node:crypto` + native `fetch` (~160 dòng, test được hoàn toàn deterministic) và gọi thẳng Resend HTTPS API. Nhờ `@Global()` module + `@Optional()` DI, môi trường dev chạy không cần tài khoản cloud nào mà production chỉ cần đổi `.env` là chuyển sang Cloudflare R2 / AWS S3 + Resend ngay lập tức.
3. **Multi-Stage Docker Build & Non-Root Container (`infrastructure/docker/api.Dockerfile`):**
   - Tách 3 stage (`deps` → `builder` → `runner`): image cuối chỉ giữ `dist/`, Prisma client và `prod` dependencies, chạy bằng user `bookly` (không phải `root`), và chạy `npx prisma migrate deploy` tự động trước `node dist/main.js` kèm `HEALTHCHECK` gọi `/api/v1/health`.
4. **Nginx Reverse Proxy Same-Origin (`infrastructure/docker/nginx.admin.conf`):**
   - Phục vụ SPA Web Admin cùng nguồn gốc với `/api/` và `/uploads/` (kèm `client_max_body_size 55m` cho video MP4/MOV và HTTP Range streaming), giúp triệt tiêu rắc rối CORS, gắn Security Headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`) và cache bất biến 1 năm cho `/assets/`.
5. **Vite Code-Splitting (`apps/admin/vite.config.ts` & `App.tsx`):**
   - Dùng `React.lazy` cho toàn bộ 13 trang và `manualChunks` tách `recharts` (`vendor-charts`), `framer-motion` (`vendor-motion`), `@heroui/react` (`vendor-heroui`) — trình duyệt chỉ tải thư viện biểu đồ khi mở trang Tổng quan, giảm mạnh thời gian tải màn hình đăng nhập và màn vận hành hằng ngày.

---

## 10. Lộ trình kiến thức Backend & Full-Stack theo từng Phase

| Phase | Kiến thức bạn đã học & thực hành | Trạng thái |
| :---: | :--- | :---: |
| **Phase 0** | Tư duy kiến trúc Modular Monolith, ERD & chuẩn hóa dữ liệu, REST API design, bài toán Concurrency & Timezone | 🟢 Đã hoàn thành |
| **Phase 1** | Docker & Docker Compose, Environment Variables (Zod), NestJS Request Pipeline, Prisma Migrations + Custom SQL (`btree_gist`), Structured Logging (Pino) | 🟢 Đã hoàn thành |
| **Phase 2** | Password Hashing (Argon2id), JWT Access Token vs Refresh Token Rotation, Reuse Attack Detection, NestJS Guards & Custom Decorators, E2E Testing trên PostgreSQL thật | 🟢 Đã hoàn thành |
| **Phase 3** | Multi-tenant Authorization (Guard + Body ID cross-tenant validation), Relational Division (`AND some`), 3-tier Override Precedence (`??` vs `||`), Idempotent Seed, Cross-tenant E2E Testing | 🟢 Đã hoàn thành |
| **Phase 4** | Interactive Transactions (`$transaction`), PostgreSQL Advisory Locks (`pg_advisory_xact_lock`), Deadlock-safe lock ordering, Exclusion Constraint (`23P01`), Availability Engine + Timezone, State Machine, Concurrency Testing | 🟢 Đã hoàn thành |
| **Phase 5** | Full-Stack Integration: Keychain token storage, Single-Flight Refresh Token queue, `Idempotency-Key` lifecycle, `409 Conflict` UX trên Bare React Native | 🟢 Đã hoàn thành |
| **Phase 6** | Event-driven trong Monolith (`EventEmitter2` cho Notifications), SQL Aggregation (`groupBy`/`aggregate`) cho Analytics, Vite/CJS Monorepo resolution, Web Admin (`apps/admin`) | 🟢 Đã hoàn thành |
| **Phase 7** | Security Hardening, Pluggable Mail/S3 SigV4, Vite Code-Splitting, Multi-stage Docker Build, GitHub Actions CI với PostgreSQL service, Nginx Reverse Proxy & Backup | 🟢 Đã hoàn thành |
