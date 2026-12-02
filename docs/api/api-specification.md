# Bookly — REST API Specification (`/api/v1`)

> **Trạng thái:** Phase 0 — Đã xác nhận (Approved)
> **Base URL (Local):** `http://localhost:3000/api/v1`
> **Swagger UI (Local):** `http://localhost:3000/api/docs`
> **Cập nhật lần cuối:** 2026-11-27

---

## 1. Quy ước chung (API Conventions)

### 1.1. Authentication & Headers
- **Access Token:** `Authorization: Bearer <jwt_access_token>`
- **Idempotency (cho tạo booking):** `Idempotency-Key: <uuid-v4>` (khuyến nghị bắt buộc từ mobile client ở `POST /api/v1/bookings`)
- **Content-Type:** `application/json`

### 1.2. Response Envelope thống nhất

**Single Resource (`200 OK` / `201 Created`):**
```json
{
  "data": {
    "id": "b6d9f1b2-...",
    "bookingCode": "BK-261205-7F3A"
  },
  "meta": {
    "timestamp": "2026-11-27T14:30:00.000Z",
    "requestId": "req_01J..."
  }
}
```

**Paginated Collection (`200 OK`):**
```json
{
  "data": [
    { "id": "...", "name": "Classic Barber House" }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "totalPages": 3,
    "timestamp": "2026-11-27T14:30:00.000Z",
    "requestId": "req_01J..."
  }
}
```

**Error Response (`4xx` / `5xx`):**
```json
{
  "error": {
    "code": "BOOKING_SLOT_UNAVAILABLE",
    "message": "Khung giờ bạn chọn vừa có người đặt. Vui lòng chọn khung giờ khác.",
    "details": []
  },
  "meta": {
    "timestamp": "2026-11-27T14:30:00.000Z",
    "requestId": "req_01J...",
    "path": "/api/v1/bookings"
  }
}
```

### 1.3. HTTP Status Codes & Mã lỗi tiêu chuẩn

| HTTP Status | Error Code tiêu biểu | Ý nghĩa |
| :-: | :--- | :--- |
| `200` | — | Thành công (GET, PATCH, PUT, action endpoint) |
| `201` | — | Tạo mới tài nguyên thành công (POST) |
| `204` | — | Xóa / đăng xuất thành công, không có body |
| `400` | `VALIDATION_ERROR`, `INVALID_TIME_RANGE` | Dữ liệu đầu vào sai kiểu/định dạng (kèm `details` theo từng field) |
| `401` | `UNAUTHORIZED`, `TOKEN_EXPIRED`, `TOKEN_REUSE_DETECTED` | Thiếu token, token hết hạn hoặc bị thu hồi |
| `403` | `FORBIDDEN`, `TENANT_ACCESS_DENIED` | Đã đăng nhập nhưng không có quyền trên tài nguyên/chi nhánh này |
| `404` | `RESOURCE_NOT_FOUND` | Không tìm thấy tài nguyên (hoặc đã bị soft delete) |
| `409` | `EMAIL_ALREADY_EXISTS`, `BOOKING_SLOT_UNAVAILABLE`, `INVALID_BOOKING_TRANSITION` | Xung đột dữ liệu, trùng slot đồng thời, hoặc chuyển trạng thái không hợp lệ |
| `422` | `CANCELLATION_DEADLINE_PASSED`, `SERVICE_UNAVAILABLE_AT_BRANCH`, `STAFF_SERVICE_MISMATCH`, `OUTSIDE_WORKING_HOURS` | Dữ liệu đúng định dạng nhưng vi phạm quy tắc nghiệp vụ |
| `429` | `RATE_LIMIT_EXCEEDED` | Gửi quá nhiều request trong thời gian ngắn |
| `500` | `INTERNAL_SERVER_ERROR` | Lỗi hệ thống không mong muốn (không bao giờ lộ stack trace ở production) |

### 1.4. Quy ước Pagination, Filtering & Sorting
- Query chuẩn: `?page=1&limit=20&search=...&sortBy=createdAt&sortOrder=desc`
- Giới hạn `limit` tối đa ở backend (`max = 50`, mặc định `20`) để tránh client query toàn bộ bảng gây nghẽn DB.

---

## 2. Danh mục Endpoints theo Module

> **Ký hiệu quyền truy cập:**
> - `Public`: Không cần đăng nhập
> - `Auth`: Mọi user đã đăng nhập (`USER` / `SYSTEM_ADMIN`)
> - `Owner`: `business_members.role = OWNER` của business tương ứng
> - `Owner / Staff`: `OWNER` hoặc `STAFF` thuộc đúng business/branch
> - `Admin`: `users.platform_role = SYSTEM_ADMIN`

---

### 2.1. Health Check

| Method | Endpoint | Access | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | Kiểm tra trạng thái API và kết nối PostgreSQL |

---

### 2.2. Auth (`/api/v1/auth`)

| Method | Endpoint | Access | Mô tả |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Đăng ký tài khoản mới (`email`, `password`, `fullName`, `phone?`) → trả user + accessToken + refreshToken |
| `POST` | `/api/v1/auth/login` | Public | Đăng nhập bằng `email` + `password` → cấp cặp token mới |
| `POST` | `/api/v1/auth/refresh` | Public | Đổi cặp token mới bằng `refreshToken` (áp dụng Refresh Token Rotation + Reuse Detection) |
| `POST` | `/api/v1/auth/logout` | Auth | Thu hồi `refreshToken` hiện tại |
| `POST` | `/api/v1/auth/logout-all` | Auth | Thu hồi toàn bộ `refreshToken` của user trên mọi thiết bị |

**Ví dụ `POST /api/v1/auth/login`:**
```json
// Request
{
  "email": "khach@bookly.vn",
  "password": "StrongPassword123!"
}

// Response 200 OK
{
  "data": {
    "user": {
      "id": "u-123...",
      "email": "khach@bookly.vn",
      "fullName": "Nguyễn Văn A",
      "phone": "0901234567",
      "platformRole": "USER",
      "memberships": []
    },
    "tokens": {
      "accessToken": "eyJhbGci...",
      "refreshToken": "rt_9f8a7b...",
      "accessTokenExpiresIn": 900
    }
  },
  "meta": { "timestamp": "...", "requestId": "..." }
}
```

---

### 2.3. Users & Profile (`/api/v1/users`)

| Method | Endpoint | Access | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/users/me` | Auth | Lấy thông tin hồ sơ + danh sách `memberships` (cửa hàng mà user là Owner/Staff) |
| `PATCH` | `/api/v1/users/me` | Auth | Cập nhật `fullName`, `phone`, `avatarUrl` |
| `PATCH` | `/api/v1/users/me/password` | Auth | Đổi mật khẩu (yêu cầu `currentPassword` + `newPassword`, thu hồi refresh tokens cũ) |
| `GET` | `/api/v1/admin/users` | Admin | Danh sách người dùng (có lọc, tìm kiếm, phân trang) |
| `PATCH` | `/api/v1/admin/users/:userId/status` | Admin | Khóa/mở khóa tài khoản (`isActive`) |

---

### 2.4. Businesses & Branches (Public Discovery & Owner Management)

#### A. Public Discovery (cho Customer trên Mobile)
| Method | Endpoint | Access | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/businesses` | Public | Danh sách cửa hàng `ACTIVE`. Hỗ trợ `?search=&category=BARBER_SHOP&city=&district=&page=1&limit=20` |
| `GET` | `/api/v1/businesses/:businessIdOrSlug` | Public | Chi tiết cửa hàng, danh sách chi nhánh đang hoạt động và ảnh |
| `GET` | `/api/v1/branches/:branchId` | Public | Chi tiết 1 chi nhánh: địa chỉ, ảnh, giờ mở cửa (`operatingHours`), chính sách đặt/hủy, danh mục dịch vụ và đội ngũ thợ `isBookable=true` |
| `GET` | `/api/v1/branches/:branchId/services` | Public | Danh sách dịch vụ đang mở bán (`branch_services.is_available = true`) theo danh mục tại chi nhánh, trả về `effectivePriceAmount` và `effectiveDurationMinutes` sau khi áp override chi nhánh |
| `GET` | `/api/v1/branches/:branchId/staff` | Public | Danh sách nhân viên có thể đặt lịch; hỗ trợ lọc `?serviceIds=id1,id2` (chỉ trả về thợ làm được **tất cả** dịch vụ đã chọn!) |

#### B. Business & Branch Management (cho Business Owner / Admin)
| Method | Endpoint | Access | Mô tả |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/businesses` | Auth | Tạo cửa hàng mới → user hiện tại tự động trở thành `OWNER` trong `business_members` |
| `GET` | `/api/v1/my/businesses` | Auth | Danh sách cửa hàng mà user hiện tại là `OWNER` hoặc `STAFF` |
| `PATCH` | `/api/v1/businesses/:businessId` | Owner | Cập nhật thông tin cửa hàng |
| `POST` | `/api/v1/businesses/:businessId/branches` | Owner | Tạo chi nhánh mới (kèm giờ mở cửa mặc định nếu cần) |
| `PATCH` | `/api/v1/businesses/:businessId/branches/:branchId` | Owner | Cập nhật thông tin & chính sách đặt/hủy lịch chi nhánh |
| `DELETE` | `/api/v1/businesses/:businessId/branches/:branchId` | Owner | Soft delete chi nhánh (chặn nếu còn booking tương lai đang active) |
| `POST` | `/api/v1/businesses/:businessId/branches/:branchId/images` | Owner | Thêm URL ảnh chi nhánh |
| `DELETE` | `/api/v1/businesses/:businessId/branches/:branchId/images/:imageId` | Owner | Xóa ảnh chi nhánh |
| `GET` | `/api/v1/businesses/:businessId/members` | Owner | Danh sách thành viên quản trị/nhân viên có quyền truy cập SaaS |
| `POST` | `/api/v1/businesses/:businessId/members` | Owner | Thêm thành viên `STAFF`/`OWNER` theo `email` |
| `DELETE` | `/api/v1/businesses/:businessId/members/:memberId` | Owner | Thu hồi quyền truy cập của thành viên (không cho tự xóa `OWNER` cuối cùng) |
| `PATCH` | `/api/v1/admin/businesses/:businessId/status` | Admin | Duyệt/tạm khóa cửa hàng (`ACTIVE` / `SUSPENDED`) |

---

### 2.5. Services, Categories & Branch Services (`/api/v1/businesses/:businessId/...`)

| Method | Endpoint | Access | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/businesses/:businessId/service-categories` | Owner / Staff | Danh sách danh mục dịch vụ |
| `POST` | `/api/v1/businesses/:businessId/service-categories` | Owner | Tạo danh mục dịch vụ |
| `PATCH` | `/api/v1/businesses/:businessId/service-categories/:categoryId` | Owner | Sửa danh mục |
| `DELETE` | `/api/v1/businesses/:businessId/service-categories/:categoryId` | Owner | Soft delete danh mục |
| `GET` | `/api/v1/businesses/:businessId/services` | Owner / Staff | Danh sách tất cả dịch vụ gốc của Business (gồm cả inactive) |
| `POST` | `/api/v1/businesses/:businessId/services` | Owner | Tạo dịch vụ gốc (`name`, `categoryId?`, `durationMinutes`, `bufferAfterMinutes?`, `priceAmount`, tùy chọn `enableForAllBranches?: boolean`) |
| `PATCH` | `/api/v1/businesses/:businessId/services/:serviceId` | Owner | Cập nhật dịch vụ gốc |
| `DELETE` | `/api/v1/businesses/:businessId/services/:serviceId` | Owner | Soft delete dịch vụ gốc |
| `GET` | `/api/v1/businesses/:businessId/branches/:branchId/services` | Owner / Staff | Xem cấu hình menu `branch_services` của 1 chi nhánh (gồm cả dịch vụ đang tắt và giá/thời lượng override) |
| `PUT` | `/api/v1/businesses/:businessId/branches/:branchId/services` | Owner | Cấu hình đồng bộ danh sách dịch vụ mở bán tại chi nhánh (`[{ serviceId, isAvailable, priceOverrideAmount?, durationOverrideMinutes? }]`) |
| `PATCH` | `/api/v1/businesses/:businessId/branches/:branchId/services/:serviceId` | Owner | Bật/tắt nhanh hoặc cập nhật `priceOverrideAmount` / `durationOverrideMinutes` của 1 dịch vụ tại chi nhánh |

---

### 2.6. Staff & Staff Services (`/api/v1/businesses/:businessId/staff`)

| Method | Endpoint | Access | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/businesses/:businessId/staff` | Owner / Staff | Danh sách nhân viên (lọc theo `?branchId=`) |
| `POST` | `/api/v1/businesses/:businessId/staff` | Owner | Tạo hồ sơ nhân viên cho 1 chi nhánh (`branchId`, `displayName`, `title?`, `userId?`, `isBookable`) |
| `PATCH` | `/api/v1/businesses/:businessId/staff/:staffId` | Owner | Cập nhật thông tin nhân viên |
| `DELETE` | `/api/v1/businesses/:businessId/staff/:staffId` | Owner | Soft delete nhân viên (chặn nếu còn booking tương lai đang active) |
| `PUT` | `/api/v1/businesses/:businessId/staff/:staffId/services` | Owner | Gán danh sách dịch vụ nhân viên làm được (atomic replace danh sách `[{ serviceId, durationOverrideMinutes?, priceOverrideAmount? }]`) |

---

### 2.7. Schedules, Closures, Time-Offs & Availability

#### A. Quản lý lịch (Owner / Staff)
| Method | Endpoint | Access | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/branches/:branchId/operating-hours` | Public | Xem giờ mở cửa 7 ngày trong tuần |
| `PUT` | `/api/v1/businesses/:businessId/branches/:branchId/operating-hours` | Owner | Cập nhật trọn bộ 7 ngày giờ mở cửa (`[{ dayOfWeek, openTime: "09:00", closeTime: "21:00", isClosed }]`) |
| `GET` | `/api/v1/businesses/:businessId/branches/:branchId/closures` | Owner / Staff | Danh sách ngày đóng cửa đặc biệt / lễ |
| `POST` | `/api/v1/businesses/:businessId/branches/:branchId/closures` | Owner | Thêm lịch đóng cửa chi nhánh (`startAt`, `endAt`, `reason?`) |
| `DELETE` | `/api/v1/businesses/:businessId/branches/:branchId/closures/:closureId` | Owner | Xóa lịch đóng cửa |
| `GET` | `/api/v1/businesses/:businessId/staff/:staffId/schedules` | Owner / Staff | Xem lịch làm việc 7 ngày trong tuần của nhân viên |
| `PUT` | `/api/v1/businesses/:businessId/staff/:staffId/schedules` | Owner | Cập nhật trọn bộ 7 ngày làm việc (`startTime`, `endTime`, `breakStartTime?`, `breakEndTime?`, `isWorking`) |
| `GET` | `/api/v1/businesses/:businessId/staff/:staffId/time-offs` | Owner / Staff | Danh sách lịch nghỉ riêng của nhân viên |
| `POST` | `/api/v1/businesses/:businessId/staff/:staffId/time-offs` | Owner / Staff (self) | Tạo lịch nghỉ riêng (`startAt`, `endAt`, `reason?`) — cảnh báo/chặn nếu đè lên booking đã confirm |
| `DELETE` | `/api/v1/businesses/:businessId/staff/:staffId/time-offs/:timeOffId` | Owner / Staff (self) | Xóa lịch nghỉ riêng |

#### B. Kiểm tra khung giờ trống (Availability Endpoint — Public)
| Method | Endpoint | Access | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/branches/:branchId/availability` | Public | Tính toán khung giờ trống theo `date`, `serviceIds`, và tùy chọn `staffId` |

**Ví dụ `GET /api/v1/branches/:branchId/availability?date=2026-12-05&serviceIds=svc-1,svc-2&staffId=stf-1`:**
```json
// Response 200 OK
{
  "data": {
    "branchId": "br-001",
    "date": "2026-12-05",
    "timezone": "Asia/Ho_Chi_Minh",
    "slotIntervalMinutes": 15,
    "totalDurationMinutes": 45,
    "bufferAfterMinutes": 5,
    "totalPriceAmount": 170000,
    "currency": "VND",
    "slots": [
      {
        "startAt": "2026-12-05T02:00:00.000Z",
        "endAt": "2026-12-05T02:45:00.000Z",
        "localStartTime": "09:00",
        "localEndTime": "09:45",
        "availableStaffCount": 1
      },
      {
        "startAt": "2026-12-05T02:15:00.000Z",
        "endAt": "2026-12-05T03:00:00.000Z",
        "localStartTime": "09:15",
        "localEndTime": "10:00",
        "availableStaffCount": 1
      }
    ]
  },
  "meta": { "timestamp": "...", "requestId": "..." }
}
```
> *Lưu ý:* `slots` chỉ là ảnh chụp khả dụng tại thời điểm gọi GET. Backend luôn kiểm tra lại bên trong transaction khi khách gửi `POST /api/v1/bookings`.

---

### 2.8. Bookings (`/api/v1/bookings`)

#### A. Luồng khách hàng (Customer)
| Method | Endpoint | Access | Mô tả |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/bookings` | Auth | Tạo booking mới an toàn (khuyến nghị gửi header `Idempotency-Key`) |
| `GET` | `/api/v1/bookings/my` | Auth | Lịch sử & lịch sắp tới của khách (`?scope=upcoming\|past&status=&page=1&limit=20`) |
| `GET` | `/api/v1/bookings/:bookingId` | Auth (Customer chủ lịch / Owner / Staff chi nhánh) | Chi tiết lịch hẹn (ẩn `internalNote` nếu người gọi là Customer) |
| `PATCH` | `/api/v1/bookings/:bookingId/cancel` | Auth (Customer chủ lịch / Owner / Staff) | Hủy lịch hẹn (kiểm tra chính sách `cancellationDeadlineMinutes` đối với Customer) |
| `PATCH` | `/api/v1/bookings/:bookingId/reschedule` | Auth (Customer chủ lịch / Owner / Staff) | Đổi sang khung giờ / nhân viên mới nguyên tử trong transaction |

#### B. Luồng cửa hàng (Owner / Staff)
| Method | Endpoint | Access | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/businesses/:businessId/bookings` | Owner / Staff | Danh sách/lịch đặt hẹn của cửa hàng (`?branchId=&staffId=&dateFrom=&dateTo=&status=&search=`). *Staff chỉ xem được trong phạm vi chi nhánh/cá nhân của mình.* |
| `PATCH` | `/api/v1/bookings/:bookingId/confirm` | Owner / Staff | Chuyển `PENDING → CONFIRMED` |
| `PATCH` | `/api/v1/bookings/:bookingId/reject` | Owner / Staff | Chuyển `PENDING → REJECTED` (bắt buộc `reason`) |
| `PATCH` | `/api/v1/bookings/:bookingId/start` | Owner / Staff | Chuyển `CONFIRMED → IN_PROGRESS` |
| `PATCH` | `/api/v1/bookings/:bookingId/complete` | Owner / Staff | Chuyển `CONFIRMED/IN_PROGRESS → COMPLETED` (tùy chọn `paymentStatus: "PAID"`) |
| `PATCH` | `/api/v1/bookings/:bookingId/no-show` | Owner / Staff | Chuyển `CONFIRMED → NO_SHOW` (khi `now >= startAt`) |
| `PATCH` | `/api/v1/bookings/:bookingId/payment-status` | Owner / Staff | Ghi nhận trạng thái thu tiền / đặt cọc nội bộ tại cửa hàng (`UNPAID` \| `DEPOSIT_RECORDED` \| `PAID` \| `REFUNDED`) |

**Ví dụ `POST /api/v1/bookings`:**
```http
POST /api/v1/bookings
Authorization: Bearer <accessToken>
Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000
Content-Type: application/json
```
```json
// Request
{
  "branchId": "br-001",
  "serviceIds": ["svc-1", "svc-2"],
  "staffId": "stf-1",
  "startAt": "2026-12-05T02:00:00.000Z",
  "customerNote": "Cắt ngắn hai bên, giữ đỉnh đầu dài"
}

// Response 201 Created
{
  "data": {
    "id": "bk-901...",
    "bookingCode": "BK-261205-7F3A",
    "status": "CONFIRMED",
    "branch": {
      "id": "br-001",
      "name": "Classic Barber — Quận 1",
      "addressLine": "123 Lê Lợi, Quận 1, TP.HCM",
      "timezone": "Asia/Ho_Chi_Minh"
    },
    "staff": {
      "id": "stf-1",
      "displayName": "Anh Tuấn Barber",
      "avatarUrl": null
    },
    "isAnyStaffRequested": false,
    "startAt": "2026-12-05T02:00:00.000Z",
    "endAt": "2026-12-05T02:45:00.000Z",
    "totalDurationMinutes": 45,
    "totalPriceAmount": 170000,
    "currency": "VND",
    "paymentMethod": "PAY_AT_STORE",
    "paymentStatus": "UNPAID",
    "items": [
      {
        "serviceId": "svc-1",
        "serviceName": "Cắt tóc nam Skin Fade",
        "durationMinutes": 30,
        "unitPrice": 120000
      },
      {
        "serviceId": "svc-2",
        "serviceName": "Gội đầu thư giãn",
        "durationMinutes": 15,
        "unitPrice": 50000
      }
    ],
    "customerNote": "Cắt ngắn hai bên, giữ đỉnh đầu dài",
    "createdAt": "2026-11-27T14:30:00.000Z"
  },
  "meta": { "timestamp": "...", "requestId": "..." }
}
```

**Các lỗi có thể xảy ra ở `POST /api/v1/bookings`:**
- `400 VALIDATION_ERROR`: Thiếu trường, `serviceIds` rỗng hoặc > 5 dịch vụ, `startAt` sai chuẩn ISO-8601.
- `404 RESOURCE_NOT_FOUND`: `branchId`, `staffId`, hoặc một `serviceId` không tồn tại / đã ngừng hoạt động.
- `422 SERVICE_UNAVAILABLE_AT_BRANCH`: Một trong các dịch vụ đã chọn không mở bán tại chi nhánh này (`branch_services.is_available != true`).
- `422 STAFF_SERVICE_MISMATCH`: Nhân viên đã chọn không thực hiện một trong các dịch vụ yêu cầu.
- `422 OUTSIDE_WORKING_HOURS`: Thời gian đặt nằm ngoài giờ mở cửa chi nhánh, ca làm việc của thợ, hoặc trùng ngày nghỉ/giờ nghỉ.
- `422 BOOKING_WINDOW_VIOLATION`: Đặt quá gấp (`< minAdvanceBookingMinutes`) hoặc quá xa (`> maxAdvanceBookingDays`).
- `409 BOOKING_SLOT_UNAVAILABLE`: Khung giờ đã bị đặt bởi yêu cầu khác (bao gồm trường hợp 2 request đồng thời chạm Exclusion Constraint `23P01`).

---

### 2.9. Notifications (`/api/v1/notifications`)

| Method | Endpoint | Access | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/notifications` | Auth | Danh sách thông báo của user hiện tại (`?unreadOnly=true&page=1&limit=20`) kèm `unreadCount` trong `meta` |
| `PATCH` | `/api/v1/notifications/:notificationId/read` | Auth | Đánh dấu 1 thông báo đã đọc |
| `PATCH` | `/api/v1/notifications/read-all` | Auth | Đánh dấu tất cả thông báo đã đọc |

---

### 2.10. Analytics (`/api/v1/businesses/:businessId/analytics`) — *Phase 6*

| Method | Endpoint | Access | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/businesses/:businessId/analytics/overview` | Owner | Tổng quan theo khoảng ngày (`?branchId=&from=YYYY-MM-DD&to=YYYY-MM-DD`): tổng booking theo từng trạng thái, tỷ lệ hủy/no-show, doanh thu hoàn thành (`COMPLETED`) và doanh thu dự kiến (`CONFIRMED`), top dịch vụ, số lượt theo nhân viên |

---

## 3. Góc học Backend — Tại sao thiết kế Action Endpoints riêng cho Booking?

Thay vì dùng một endpoint chung `PATCH /api/v1/bookings/:id` cho phép client gửi tùy ý `{ "status": "COMPLETED" }`, Bookly tách rõ từng hành động nghiệp vụ (`/confirm`, `/reject`, `/cancel`, `/start`, `/complete`, `/no-show`, `/reschedule`):

1. **Rõ ràng về quyền hạn (RBAC):** Customer chỉ có quyền gọi `/cancel` và `/reschedule`, không bao giờ chạm tới `/confirm` hay `/complete`.
2. **DTO validation riêng biệt:** `/reject` bắt buộc có `reason`; `/complete` có thể nhận `paymentStatus`; `/reschedule` nhận `startAt` và `staffId?`.
3. **Dễ đọc trên Swagger và Audit Log:** Nhìn vào log hoặc Swagger là hiểu ngay toàn bộ State Machine của hệ thống mà không phải đoán trạng thái nào hợp lệ.

---

## Phần mở rộng Thương mại (Waves 1–3 & Account Deletion)

| Method & Path | Quyền | Mô tả |
| :--- | :---: | :--- |
| `DELETE /api/v1/users/me` | Authenticated | Xác minh mật khẩu hiện tại, soft-delete + ẩn danh PII, thu hồi toàn bộ Refresh Token (chặn nếu đang sở hữu `Business` hoạt động) |
| `GET /api/v1/businesses?lat=&lng=&sortBy=nearest\|rating` | Public | Tính khoảng cách Haversine (`km`) và sắp xếp gần nhất / điểm sao cao nhất |
| `POST /api/v1/bookings/:bookingId/review` | Customer | Gửi đánh giá xác thực (`COMPLETED` only, 1 lần/booking) & cập nhật đồng bộ `ratingAvg` |
| `GET /api/v1/branches/:branchId/reviews` | Public | Trả `{ summary, reviews, pagination }` (hỗ trợ `?staffId=`) |
| `GET /api/v1/businesses/:businessId/reviews` | Owner / Staff | Danh sách đánh giá toàn cửa hàng (hỗ trợ `?unansweredOnly=true`) |
| `PATCH /api/v1/businesses/:businessId/reviews/:reviewId/reply` | Owner / Staff | Lưu phản hồi chính thức của cửa hàng |
| `GET / POST / DELETE /api/v1/favorites(/:branchId)` | Customer | Quản lý chi nhánh yêu thích (idempotent) |
| `GET /api/v1/branches/:branchId/vouchers` | Public | Danh sách voucher đang hoạt động của chi nhánh |
| `POST /api/v1/vouchers/validate` | Public (Throttle) | Kiểm tra mã giảm giá & xem trước số tiền giảm |
| `GET / POST /api/v1/businesses/:businessId/vouchers` | Owner / Staff | Xem & tạo voucher (`POST` & `PATCH .../status` chỉ Owner) |
| `POST /api/v1/businesses/:businessId/bookings/check-in` | Owner / Staff | Check-in QR / mã `bookingCode` (`CONFIRMED → IN_PROGRESS`, ghi `checkedInAt`) |
| `GET /api/v1/loyalty/my` | Customer | Xem thẻ tích điểm (5 tem/cửa hàng) và lịch sử giao dịch gần đây |
| `POST /api/v1/loyalty/:businessId/redeem` | Customer | Trừ nguyên tử 5 tem để phát hành voucher cá nhân `LOYAL-XXXXXX` (`-50.000đ`) |
| `POST / GET(my) / DELETE /api/v1/waitlist` | Customer | Đăng ký/xem/hủy danh sách chờ; tự động gửi `WAITLIST_SLOT_OPENED` khi có sự kiện `booking.cancelled` |
| `POST / DELETE /api/v1/businesses/:businessId/staff/:staffId/portfolio` | Owner / Staff | Quản lý ảnh tác phẩm (Portfolio) hiển thị trên luồng chọn chuyên viên |
