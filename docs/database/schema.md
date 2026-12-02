# Bookly — PostgreSQL Database Schema Design

> **Trạng thái:** Phase 0 — Đã xác nhận (Approved)
> **Database Engine:** PostgreSQL 16 + Prisma ORM
> **Cập nhật lần cuối:** 2026-11-27

---

## 1. Quy ước thiết kế Schema (Database Conventions)

1. **Naming Convention:**
   - Trong PostgreSQL: `snake_case` số nhiều cho bảng (`bookings`, `booking_items`, `staff_services`) và `snake_case` cho cột (`start_at`, `price_amount`).
   - Trong Prisma (`schema.prisma`): `PascalCase` số ít cho model (`Booking`, `BookingItem`) và `camelCase` cho trường (`startAt`, `priceAmount`), ánh xạ bằng `@map` và `@@map`.
2. **Primary Keys:**
   - Dùng `UUID` (`@id @default(uuid())`) cho các thực thể chính để không lộ số lượng bản ghi/doanh thu qua URL (`/bookings/1`, `/bookings/2`) và an toàn khi sinh ID phân tán.
   - Bảng liên kết n–n thuần (`branch_services`, `staff_services`) dùng Composite Primary Key lần lượt là `(branch_id, service_id)` và `(staff_id, service_id)`.
3. **Timestamps & Thời gian:**
   - Mọi bảng chính có `created_at TIMESTAMPTZ NOT NULL DEFAULT now()` và `updated_at TIMESTAMPTZ NOT NULL`.
   - Mọi mốc thời gian sự kiện lưu `TIMESTAMPTZ` (UTC).
   - Giờ mở cửa/ca làm việc định kỳ theo thứ trong tuần lưu `SMALLINT` (`0..1440` phút tính từ `00:00` giờ địa phương chi nhánh) để tránh bug múi giờ của kiểu `TIME` trong Prisma.
4. **Biểu diễn tiền tệ (Money):**
   - Dùng **`INTEGER`** lưu đơn vị nhỏ nhất (minor unit, với `VND` là đồng nguyên, VD: `150000` = 150.000đ) kèm `currency VARCHAR(3) DEFAULT 'VND'`.
   - **Tại sao không dùng `FLOAT`?** Số dấu phẩy động gây sai số nhị phân (`0.1 + 0.2 = 0.30000000000000004`).
   - **Tại sao chọn `INTEGER` thay vì `DECIMAL` / `BIGINT` cho từng dịch vụ/booking?** `INTEGER` chứa tới ~2,14 tỷ VND cho một hóa đơn (dư sức cho dịch vụ salon/barber), tính toán nhanh, map thẳng sang `number` trong TypeScript/JSON mà không cần thư viện `Decimal.js` hay serialize `BigInt` phức tạp. Với tổng doanh thu báo cáo (`SUM`), PostgreSQL tự trả `BIGINT`, backend ép sang số an toàn (`Number` trong giới hạn `2^53 - 1` ≈ 9 triệu tỷ VND).
5. **Quy tắc xóa dữ liệu (Deletion Policy):**
   - **Soft Delete (`deleted_at TIMESTAMPTZ NULL`):** Áp dụng cho thực thể nghiệp vụ có lịch sử/liên kết (`users`, `businesses`, `branches`, `service_categories`, `services`, `staff`, `bookings`) để không làm mất lịch sử doanh thu và hóa đơn cũ.
   - **Foreign Key `ON DELETE RESTRICT`:** Mặc định trên các quan hệ tham chiếu lịch sử (`bookings -> branches`, `bookings -> staff`, `bookings -> users`, `booking_items -> services`) để ngăn chặn xóa cứng làm mồ côi dữ liệu tài chính/lịch hẹn.
   - **Foreign Key `ON DELETE CASCADE`:** Chỉ dùng cho dữ liệu phụ thuộc hoàn toàn vào bản ghi cha và không cần tồn tại độc lập (`refresh_tokens -> users`, `branch_images -> branches`, `branch_operating_hours -> branches`, `branch_services -> branches/services`, `staff_services -> staff/services`, `booking_items -> bookings`, `booking_status_histories -> bookings`).
   - **Foreign Key `ON DELETE SET NULL`:** Dùng cho liên kết tùy chọn (`services.category_id`, `staff.user_id`, `business_members.branch_id`, `bookings.cancelled_by`).

---

## 2. Sơ đồ quan hệ thực thể (Entity Relationship Diagram)

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "has"
    users ||--o{ businesses : "owns"
    users ||--o{ business_members : "member_of"
    users ||--o| staff : "linked_account"
    users ||--o{ bookings : "books_as_customer"
    users ||--o{ notifications : "receives"

    businesses ||--o{ business_members : "has_members"
    businesses ||--o{ branches : "has_branches"
    businesses ||--o{ service_categories : "has_categories"
    businesses ||--o{ services : "offers"
    businesses ||--o{ staff : "employs"

    branches ||--o{ branch_images : "has_images"
    branches ||--o{ branch_services : "offers_at_branch"
    branches ||--o{ branch_operating_hours : "opens"
    branches ||--o{ branch_closures : "closes_on"
    branches ||--o{ staff : "assigned_to"
    branches ||--o{ bookings : "hosts"

    service_categories ||--o{ services : "groups"

    services ||--o{ branch_services : "configured_in"
    staff ||--o{ staff_services : "can_perform"
    services ||--o{ staff_services : "performed_by"

    staff ||--o{ staff_schedules : "works_weekly"
    staff ||--o{ staff_time_offs : "takes_off"
    staff ||--o{ bookings : "serves"

    bookings ||--|{ booking_items : "contains"
    services ||--o{ booking_items : "referenced_by"
    bookings ||--o{ booking_status_histories : "tracks"
```

### Làm rõ quan hệ cốt lõi Business ↔ Branch ↔ Service ↔ Staff ↔ Schedule ↔ Booking

- **Business `1 — N` Branch:** Không gộp Business và Branch! Một thương hiệu (VD: *30Shine* hoặc *Tiệm Tóc Nam Minh*) có thể bắt đầu với 1 chi nhánh, sau này mở chi nhánh 2, 3 mà không phải sửa schema.
- **Business `1 — N` Service:** Danh mục dịch vụ chuẩn định nghĩa ở cấp Business (tên, mô tả, giá gốc, thời lượng gốc, buffer).
- **Branch `N — N` Service (qua `branch_services`):** Xác định từng chi nhánh có mở bán dịch vụ đó hay không (`is_available`), đồng thời cho phép ghi đè giá (`price_override_amount`) và thời lượng (`duration_override_minutes`) riêng theo chi nhánh.
- **Branch `1 — N` Staff:** Trong MVP, mỗi nhân viên gắn với 1 chi nhánh cố định (`staff.branch_id`), có `user_id` **nullable** (chủ tiệm có thể tạo hồ sơ thợ nhận lịch trước khi thợ lập tài khoản đăng nhập). Chủ tiệm trực tiếp cắt tóc chỉ cần có thêm 1 dòng `staff` gắn `user_id` của chính mình.
- **Staff `N — N` Service (qua `staff_services`):** Xác định chính xác thợ nào làm được dịch vụ nào, kèm tùy chọn `duration_override_minutes` và `price_override_amount`. Độ ưu tiên tính giá & thời lượng hiệu lực: **`staff_services` → `branch_services` → `services`**.
- **Booking `1 — N` BookingItem:** Một lịch hẹn thuộc 1 `branch`, 1 `customer`, 1 `staff` (trong MVP), và chứa từ 1 đến nhiều `booking_items` (lưu **snapshot** tên, giá, thời lượng tại thời điểm đặt).

---

## 3. Enums (PostgreSQL Enum Types)

| Enum Name | Values | Mục đích |
| :--- | :--- | :--- |
| `PlatformRole` | `USER`, `SYSTEM_ADMIN` | Phân quyền cấp hệ thống trên `users` |
| `BusinessCategory` | `BARBER_SHOP`, `HAIR_SALON`, `BOTH` | Phân loại cửa hàng MVP (mở rộng sau: `NAIL`, `SPA`, ...) |
| `BusinessStatus` | `DRAFT`, `ACTIVE`, `SUSPENDED` | Trạng thái duyệt/hoạt động của cửa hàng |
| `BusinessMemberRole` | `OWNER`, `STAFF` | Phân quyền cấp cửa hàng (mở rộng sau: `MANAGER`) |
| `BookingStatus` | `PENDING`, `CONFIRMED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`, `REJECTED`, `NO_SHOW` | Trạng thái vòng đời booking |
| `PaymentMethod` | `PAY_AT_STORE` | Phương thức thanh toán (mở rộng sau: `VNPAY`, `MOMO`, `CARD`) |
| `PaymentStatus` | `UNPAID`, `DEPOSIT_RECORDED`, `PAID`, `REFUNDED` | Trạng thái thanh toán nội bộ |
| `NotificationType` | `BOOKING_CREATED`, `BOOKING_CONFIRMED`, `BOOKING_REJECTED`, `BOOKING_CANCELLED`, `BOOKING_RESCHEDULED`, `BOOKING_REMINDER` | Phân loại thông báo in-app |

---

## 4. Chi tiết từng bảng (MVP Core — 19 bảng)

### Nhóm A: Authentication & Users

#### 4.1. `users`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | PK |
| `email` | `VARCHAR(255)` | NO | — | Partial Unique Index `WHERE deleted_at IS NULL` (lưu lowercase) |
| `phone` | `VARCHAR(20)` | YES | `NULL` | Partial Unique Index `WHERE phone IS NOT NULL AND deleted_at IS NULL` |
| `password_hash` | `VARCHAR(255)` | NO | — | Argon2id hash |
| `full_name` | `VARCHAR(120)` | NO | — | |
| `avatar_url` | `TEXT` | YES | `NULL` | |
| `platform_role` | `PlatformRole` | NO | `'USER'` | |
| `is_active` | `BOOLEAN` | NO | `true` | Admin có thể khóa tài khoản |
| `email_verified_at` | `TIMESTAMPTZ` | YES | `NULL` | Dành cho luồng xác thực email sau |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | |
| `deleted_at` | `TIMESTAMPTZ` | YES | `NULL` | Soft delete |

#### 4.2. `refresh_tokens`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | PK |
| `user_id` | `UUID` | NO | — | FK → `users(id)` ON DELETE CASCADE |
| `token_hash` | `VARCHAR(64)` | NO | — | UNIQUE, SHA-256 hex của refresh token |
| `family_id` | `UUID` | NO | — | Nhóm các token cùng 1 phiên đăng nhập để phát hiện reuse attack |
| `device_info` | `VARCHAR(255)` | YES | `NULL` | User-Agent / tên thiết bị mobile |
| `ip_address` | `VARCHAR(45)` | YES | `NULL` | IPv4/IPv6 |
| `expires_at` | `TIMESTAMPTZ` | NO | — | |
| `revoked_at` | `TIMESTAMPTZ` | YES | `NULL` | Đánh dấu khi đã xoay vòng hoặc logout |
| `replaced_by_token_id` | `UUID` | YES | `NULL` | Self-reference audit |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | |

- **Indexes:** `(user_id)`, `(family_id)`, `(expires_at)`.

---

### Nhóm B: Businesses, Branches & Tenant RBAC

#### 4.3. `businesses`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | PK |
| `owner_id` | `UUID` | NO | — | FK → `users(id)` ON DELETE RESTRICT |
| `name` | `VARCHAR(150)` | NO | — | |
| `slug` | `VARCHAR(160)` | NO | — | Partial Unique `WHERE deleted_at IS NULL` |
| `category` | `BusinessCategory` | NO | `'BARBER_SHOP'` | |
| `description` | `TEXT` | YES | `NULL` | |
| `logo_url` | `TEXT` | YES | `NULL` | |
| `cover_url` | `TEXT` | YES | `NULL` | |
| `phone` | `VARCHAR(20)` | YES | `NULL` | |
| `email` | `VARCHAR(255)` | YES | `NULL` | |
| `status` | `BusinessStatus` | NO | `'ACTIVE'` | MVP cho tạo mới ở `ACTIVE` hoặc `DRAFT` |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | |
| `deleted_at` | `TIMESTAMPTZ` | YES | `NULL` | Soft delete |

- **Indexes:** `(owner_id)`, `(status, category)` WHERE `deleted_at IS NULL`.

#### 4.4. `business_members`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | PK |
| `business_id` | `UUID` | NO | — | FK → `businesses(id)` ON DELETE CASCADE |
| `user_id` | `UUID` | NO | — | FK → `users(id)` ON DELETE CASCADE |
| `role` | `BusinessMemberRole` | NO | — | `OWNER` \| `STAFF` |
| `branch_id` | `UUID` | YES | `NULL` | FK → `branches(id)` ON DELETE SET NULL (`NULL` với `OWNER`, có giá trị với `STAFF` giới hạn chi nhánh) |
| `is_active` | `BOOLEAN` | NO | `true` | |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | |

- **Unique:** `(business_id, user_id)`.
- **Indexes:** `(user_id, is_active)`, `(business_id, role)`.

#### 4.5. `branches`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | PK |
| `business_id` | `UUID` | NO | — | FK → `businesses(id)` ON DELETE RESTRICT |
| `name` | `VARCHAR(150)` | NO | — | VD: "Chi nhánh Quận 1" |
| `slug` | `VARCHAR(160)` | NO | — | Partial Unique `(business_id, slug) WHERE deleted_at IS NULL` |
| `phone` | `VARCHAR(20)` | YES | `NULL` | |
| `address_line` | `VARCHAR(255)` | NO | — | Số nhà, tên đường |
| `ward` | `VARCHAR(100)` | YES | `NULL` | Phường/Xã |
| `district` | `VARCHAR(100)` | NO | — | Quận/Huyện (phục vụ lọc khu vực) |
| `city` | `VARCHAR(100)` | NO | — | Tỉnh/Thành phố (phục vụ lọc khu vực) |
| `latitude` | `DECIMAL(9,6)` | YES | `NULL` | Sẵn sàng cho tìm kiếm gần đây |
| `longitude` | `DECIMAL(9,6)` | YES | `NULL` | |
| `timezone` | `VARCHAR(64)` | NO | `'Asia/Ho_Chi_Minh'` | Chuẩn IANA |
| `currency` | `VARCHAR(3)` | NO | `'VND'` | ISO 4217 |
| `slot_interval_minutes` | `SMALLINT` | NO | `15` | Check `IN (5, 10, 15, 30, 60)` |
| `default_buffer_minutes` | `SMALLINT` | NO | `0` | Check `>= 0 AND <= 120` |
| `min_advance_booking_minutes` | `INTEGER` | NO | `30` | Check `>= 0` |
| `max_advance_booking_days` | `SMALLINT` | NO | `30` | Check `>= 1 AND <= 365` |
| `cancellation_deadline_minutes` | `INTEGER` | NO | `120` | Check `>= 0` |
| `auto_confirm_bookings` | `BOOLEAN` | NO | `true` | |
| `is_active` | `BOOLEAN` | NO | `true` | |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | |
| `deleted_at` | `TIMESTAMPTZ` | YES | `NULL` | Soft delete |

- **Indexes:** `(business_id)`, `(city, district, is_active)` WHERE `deleted_at IS NULL`.

#### 4.6. `branch_images`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | PK |
| `branch_id` | `UUID` | NO | — | FK → `branches(id)` ON DELETE CASCADE |
| `url` | `TEXT` | NO | — | |
| `alt_text` | `VARCHAR(200)` | YES | `NULL` | |
| `sort_order` | `SMALLINT` | NO | `0` | |
| `is_cover` | `BOOLEAN` | NO | `false` | |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | |

- **Indexes:** `(branch_id, sort_order)`.

---

### Nhóm C: Services & Staff

#### 4.7. `service_categories`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | PK |
| `business_id` | `UUID` | NO | — | FK → `businesses(id)` ON DELETE CASCADE |
| `name` | `VARCHAR(100)` | NO | — | VD: "Cắt tóc", "Uốn & Nhuộm", "Combo" |
| `sort_order` | `SMALLINT` | NO | `0` | |
| `is_active` | `BOOLEAN` | NO | `true` | |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | |
| `deleted_at` | `TIMESTAMPTZ` | YES | `NULL` | Soft delete |

- **Indexes:** `(business_id, sort_order)`.

#### 4.8. `services`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | PK |
| `business_id` | `UUID` | NO | — | FK → `businesses(id)` ON DELETE RESTRICT |
| `category_id` | `UUID` | YES | `NULL` | FK → `service_categories(id)` ON DELETE SET NULL |
| `name` | `VARCHAR(150)` | NO | — | VD: "Cắt tóc nam Skin Fade" |
| `description` | `TEXT` | YES | `NULL` | |
| `duration_minutes` | `SMALLINT` | NO | — | Check `> 0 AND <= 480` |
| `buffer_after_minutes` | `SMALLINT` | YES | `NULL` | Check `IS NULL OR (>= 0 AND <= 120)` — `NULL` sẽ dùng `branch.default_buffer_minutes` |
| `price_amount` | `INTEGER` | NO | — | Check `>= 0` (đơn vị minor unit, VD: `120000`) |
| `currency` | `VARCHAR(3)` | NO | `'VND'` | |
| `is_active` | `BOOLEAN` | NO | `true` | |
| `sort_order` | `SMALLINT` | NO | `0` | |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | |
| `deleted_at` | `TIMESTAMPTZ` | YES | `NULL` | Soft delete |

- **Indexes:** `(business_id, is_active, sort_order)`, `(category_id)`.

#### 4.9. `branch_services`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `branch_id` | `UUID` | NO | — | PK, FK → `branches(id)` ON DELETE CASCADE |
| `service_id` | `UUID` | NO | — | PK, FK → `services(id)` ON DELETE CASCADE |
| `price_override_amount` | `INTEGER` | YES | `NULL` | Check `IS NULL OR >= 0` (`NULL` dùng `services.price_amount`) |
| `duration_override_minutes` | `SMALLINT` | YES | `NULL` | Check `IS NULL OR (> 0 AND <= 480)` (`NULL` dùng `services.duration_minutes`) |
| `is_available` | `BOOLEAN` | NO | `true` | Bật/tắt dịch vụ riêng tại chi nhánh này |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | |

- **Indexes:** `(branch_id, is_available)` (load menu đang mở bán của chi nhánh), `(service_id)`.
- **Quy tắc toàn vẹn (Service Layer):** `branch.business_id` phải trùng `service.business_id` trước khi lưu.

#### 4.10. `staff`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | PK |
| `business_id` | `UUID` | NO | — | FK → `businesses(id)` ON DELETE RESTRICT |
| `branch_id` | `UUID` | NO | — | FK → `branches(id)` ON DELETE RESTRICT |
| `user_id` | `UUID` | YES | `NULL` | FK → `users(id)` ON DELETE SET NULL (nullable để tạo hồ sơ thợ không cần login ngay) |
| `display_name` | `VARCHAR(120)` | NO | — | Tên hiển thị cho khách (VD: "Anh Tuấn Barber") |
| `title` | `VARCHAR(100)` | YES | `NULL` | VD: "Master Barber", "Senior Stylist" |
| `bio` | `TEXT` | YES | `NULL` | |
| `avatar_url` | `TEXT` | YES | `NULL` | |
| `phone` | `VARCHAR(20)` | YES | `NULL` | |
| `is_bookable` | `BOOLEAN` | NO | `true` | `false` với lễ tân/quản lý không trực tiếp nhận lịch |
| `is_active` | `BOOLEAN` | NO | `true` | |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | |
| `deleted_at` | `TIMESTAMPTZ` | YES | `NULL` | Soft delete |

- **Unique:** Partial unique `(business_id, user_id) WHERE user_id IS NOT NULL AND deleted_at IS NULL`.
- **Indexes:** `(branch_id, is_active, is_bookable)`, `(business_id)`, `(user_id)`.

#### 4.11. `staff_services`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `staff_id` | `UUID` | NO | — | PK, FK → `staff(id)` ON DELETE CASCADE |
| `service_id` | `UUID` | NO | — | PK, FK → `services(id)` ON DELETE CASCADE |
| `duration_override_minutes` | `SMALLINT` | YES | `NULL` | Check `IS NULL OR (> 0 AND <= 480)` |
| `price_override_amount` | `INTEGER` | YES | `NULL` | Check `IS NULL OR >= 0` |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | |

- **Indexes:** `(service_id)` (PK đã index `(staff_id, service_id)`, thêm index ngược theo `service_id` để tìm nhanh mọi staff làm được 1 dịch vụ).

---

### Nhóm D: Schedules, Operating Hours & Time Off

#### 4.12. `branch_operating_hours`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | PK |
| `branch_id` | `UUID` | NO | — | FK → `branches(id)` ON DELETE CASCADE |
| `day_of_week` | `SMALLINT` | NO | — | `0` = Chủ nhật, `1` = Thứ 2 ... `6` = Thứ 7 (`CHECK 0..6`) |
| `open_minute` | `SMALLINT` | YES | `NULL` | `0..1440` (VD: `540` = 09:00) |
| `close_minute` | `SMALLINT` | YES | `NULL` | `0..1440` (VD: `1260` = 21:00) |
| `is_closed` | `BOOLEAN` | NO | `false` | |

- **Unique:** `(branch_id, day_of_week)`.
- **Check:** `(is_closed = true) OR (open_minute IS NOT NULL AND close_minute IS NOT NULL AND open_minute >= 0 AND close_minute <= 1440 AND open_minute < close_minute)`.

#### 4.13. `branch_closures`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | PK |
| `branch_id` | `UUID` | NO | — | FK → `branches(id)` ON DELETE CASCADE |
| `start_at` | `TIMESTAMPTZ` | NO | — | |
| `end_at` | `TIMESTAMPTZ` | NO | — | Check `start_at < end_at` |
| `reason` | `VARCHAR(255)` | YES | `NULL` | VD: "Nghỉ Tết Nguyên Đán" |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | |

- **Indexes:** `(branch_id, start_at, end_at)`.

#### 4.14. `staff_schedules`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | PK |
| `staff_id` | `UUID` | NO | — | FK → `staff(id)` ON DELETE CASCADE |
| `day_of_week` | `SMALLINT` | NO | — | `0..6` |
| `start_minute` | `SMALLINT` | YES | `NULL` | `0..1440` |
| `end_minute` | `SMALLINT` | YES | `NULL` | `0..1440` |
| `break_start_minute` | `SMALLINT` | YES | `NULL` | Nghỉ trưa/giữa ca (tùy chọn) |
| `break_end_minute` | `SMALLINT` | YES | `NULL` | |
| `is_working` | `BOOLEAN` | NO | `true` | |

- **Unique:** `(staff_id, day_of_week)`.
- **Check:**
  - Nếu `is_working = true`: `start_minute < end_minute` trong `0..1440`.
  - Nếu có break: cả `break_start_minute` và `break_end_minute` đều khác `NULL` và `start_minute < break_start_minute < break_end_minute < end_minute`.

#### 4.15. `staff_time_offs`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | PK |
| `staff_id` | `UUID` | NO | — | FK → `staff(id)` ON DELETE CASCADE |
| `start_at` | `TIMESTAMPTZ` | NO | — | |
| `end_at` | `TIMESTAMPTZ` | NO | — | Check `start_at < end_at` |
| `reason` | `VARCHAR(255)` | YES | `NULL` | VD: "Nghỉ phép cá nhân", "Đi khám bệnh buổi sáng" |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | |

- **Indexes:** `(staff_id, start_at, end_at)`.

---

### Nhóm E: Bookings, Items & Status History

#### 4.16. `bookings`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | PK |
| `booking_code` | `VARCHAR(20)` | NO | — | UNIQUE, thân thiện cho khách/quầy (VD: `BK-261205-7F3A`) |
| `business_id` | `UUID` | NO | — | FK → `businesses(id)` ON DELETE RESTRICT (denormalized giúp tenant scoping & analytics nhanh) |
| `branch_id` | `UUID` | NO | — | FK → `branches(id)` ON DELETE RESTRICT |
| `customer_id` | `UUID` | NO | — | FK → `users(id)` ON DELETE RESTRICT |
| `staff_id` | `UUID` | NO | — | FK → `staff(id)` ON DELETE RESTRICT |
| `is_any_staff_requested` | `BOOLEAN` | NO | `false` | `true` nếu khách chọn "Bất kỳ nhân viên nào" |
| `status` | `BookingStatus` | NO | `'CONFIRMED'` | |
| `start_at` | `TIMESTAMPTZ` | NO | — | Giờ bắt đầu phục vụ (UTC) |
| `end_at` | `TIMESTAMPTZ` | NO | — | Giờ kết thúc dịch vụ hiển thị cho khách (`start_at + total_duration_minutes`) |
| `occupied_end_at` | `TIMESTAMPTZ` | NO | — | Giờ nhân viên thực sự rảnh (`end_at + buffer_after_minutes`) |
| `total_duration_minutes` | `SMALLINT` | NO | — | Snapshot tổng thời lượng dịch vụ (`CHECK > 0`) |
| `buffer_after_minutes` | `SMALLINT` | NO | `0` | Snapshot buffer (`CHECK >= 0`) |
| `total_price_amount` | `INTEGER` | NO | — | Snapshot tổng tiền (`CHECK >= 0`) |
| `currency` | `VARCHAR(3)` | NO | `'VND'` | |
| `payment_method` | `PaymentMethod` | NO | `'PAY_AT_STORE'` | |
| `payment_status` | `PaymentStatus` | NO | `'UNPAID'` | |
| `customer_note` | `TEXT` | YES | `NULL` | Ghi chú của khách |
| `internal_note` | `TEXT` | YES | `NULL` | Ghi chú nội bộ của shop (không trả cho customer) |
| `cancellation_reason` | `TEXT` | YES | `NULL` | |
| `cancelled_by` | `UUID` | YES | `NULL` | FK → `users(id)` ON DELETE SET NULL |
| `cancelled_at` | `TIMESTAMPTZ` | YES | `NULL` | |
| `idempotency_key` | `VARCHAR(128)` | YES | `NULL` | Chống tạo trùng khi client retry |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | |
| `deleted_at` | `TIMESTAMPTZ` | YES | `NULL` | Soft delete |

- **Check Constraints:**
  - `start_at < end_at`
  - `end_at <= occupied_end_at`
  - `total_duration_minutes > 0`
  - `buffer_after_minutes >= 0`
  - `total_price_amount >= 0`
- **Unique & Exclusion Constraints (Custom SQL Migration):**
  - Partial Unique Index: `CREATE UNIQUE INDEX bookings_customer_idempotency_uq ON bookings (customer_id, idempotency_key) WHERE idempotency_key IS NOT NULL;`
  - **Exclusion Constraint (Chống Double Booking tuyệt đối):**
    ```sql
    CREATE EXTENSION IF NOT EXISTS btree_gist;

    ALTER TABLE bookings
    ADD CONSTRAINT bookings_no_overlapping_staff_slot
    EXCLUDE USING gist (
      staff_id WITH =,
      tstzrange(start_at, occupied_end_at, '[)') WITH &&
    )
    WHERE (
      status IN ('PENDING', 'CONFIRMED', 'IN_PROGRESS')
      AND deleted_at IS NULL
    );
    ```
- **Query Indexes:**
  - `(branch_id, start_at, status)` — lịch hẹn theo ngày của chi nhánh & thống kê
  - `(staff_id, start_at, status)` — lịch làm việc của nhân viên & availability query
  - `(customer_id, start_at DESC)` — "Lịch hẹn của tôi" (My Appointments)
  - `(business_id, start_at, status)` — báo cáo cấp thương hiệu

#### 4.17. `booking_items`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | PK |
| `booking_id` | `UUID` | NO | — | FK → `bookings(id)` ON DELETE CASCADE |
| `service_id` | `UUID` | NO | — | FK → `services(id)` ON DELETE RESTRICT |
| `service_name_snapshot` | `VARCHAR(150)` | NO | — | Đóng băng tên dịch vụ lúc đặt |
| `duration_minutes_snapshot` | `SMALLINT` | NO | — | Đóng băng thời lượng lúc đặt (`CHECK > 0`) |
| `unit_price_snapshot` | `INTEGER` | NO | — | Đóng băng giá lúc đặt (`CHECK >= 0`) |
| `sort_order` | `SMALLINT` | NO | `0` | Thứ tự thực hiện dịch vụ |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | |

- **Indexes:** `(booking_id, sort_order)`, `(service_id)`.

#### 4.18. `booking_status_histories`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | PK |
| `booking_id` | `UUID` | NO | — | FK → `bookings(id)` ON DELETE CASCADE |
| `from_status` | `BookingStatus` | YES | `NULL` | `NULL` ở lần tạo đầu tiên |
| `to_status` | `BookingStatus` | NO | — | |
| `changed_by` | `UUID` | YES | `NULL` | FK → `users(id)` ON DELETE SET NULL (`NULL` nếu hệ thống tự đổi) |
| `reason` | `TEXT` | YES | `NULL` | |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | |

- **Indexes:** `(booking_id, created_at)`.

---

### Nhóm F: Notifications (In-App MVP)

#### 4.19. `notifications`
| Cột | Kiểu PostgreSQL | Null | Default | Ràng buộc / Ghi chú |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | PK |
| `user_id` | `UUID` | NO | — | FK → `users(id)` ON DELETE CASCADE |
| `type` | `NotificationType` | NO | — | |
| `title` | `VARCHAR(200)` | NO | — | |
| `body` | `TEXT` | NO | — | |
| `data` | `JSONB` | YES | `NULL` | VD: `{ "bookingId": "...", "bookingCode": "...", "branchId": "..." }` |
| `read_at` | `TIMESTAMPTZ` | YES | `NULL` | `NULL` = chưa đọc |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | |

- **Indexes:** `(user_id, read_at, created_at DESC)` — tối ưu đếm unread badge và tải danh sách thông báo.

---

## 5. Khả năng mở rộng Post-MVP (Chưa migrate ở MVP)

Schema MVP đã được thiết kế để các bảng sau gắn thêm tự nhiên mà **không cần thay đổi phá vỡ (breaking migration)**:

- **`payments`** *(khi tích hợp cổng thanh toán thật)*: liên kết `booking_id`, lưu `provider`, `provider_transaction_id` (unique), `amount`, `status`, `raw_webhook_payload`.
- **`reviews`** *(Marketplace)*: liên kết `booking_id` (UNIQUE — chỉ 1 review mỗi booking `COMPLETED`), `branch_id`, `staff_id`, `customer_id`, `rating` (1–5), `comment`.
- **`promotions`** *(Khuyến mãi)*: `code`, `discount_type`, `discount_value`, `valid_from`, `valid_to`, và thêm `discount_amount` trên `bookings`.
- **`device_tokens`** *(Push Notification)*: liên kết `user_id`, `fcm_token`, `platform` (`IOS` | `ANDROID`).

---

## 6. Góc học Backend — Những khái niệm database quan trọng trong thiết kế này

1. **Snapshot Pattern (`booking_items.*_snapshot`):** Không bao giờ tính tiền lịch hẹn cũ bằng cách `JOIN services` lấy `services.price_amount` hiện tại, vì khi tiệm đổi giá thì lịch sử doanh thu sẽ bị sai lệch.
2. **Partial Index & Partial Exclusion Constraint:** Dùng mệnh đề `WHERE` trong index/constraint của PostgreSQL giúp ràng buộc chỉ áp dụng lên tập dữ liệu đang hoạt động (`deleted_at IS NULL`, `status IN (...)`), vừa nhỏ gọn vừa xử lý hoàn hảo soft delete và trạng thái hủy.
3. **Tại sao `bookings` có cả `business_id` lẫn `branch_id`?** Về lý thuyết chuẩn hóa 3NF, `branch_id` đã suy ra được `business_id`. Tuy nhiên, lưu thêm `business_id` (có kiểm tra nhất quán ở service layer) giúp mọi truy vấn phân quyền tenant và báo cáo cấp cửa hàng lọc trực tiếp `WHERE business_id = $1` mà không cần `JOIN branches` liên tục.

---

## Phần mở rộng Thương mại (Waves 1–3)

### Nhóm G: Đánh giá xác thực & Tiệm yêu thích
- **`reviews`:** `booking_id` (`UNIQUE`, FK → `bookings`), `business_id`, `branch_id`, `staff_id`, `customer_id`, `branch_rating` (`SMALLINT 1..5`), `staff_rating` (`SMALLINT 1..5`), `comment`, `owner_reply`, `owner_replied_at`. Mỗi lịch `COMPLETED` chỉ được đánh giá đúng 1 lần; mỗi lần tạo review sẽ cập nhật nguyên tử cột denormalized `rating_avg` (`DECIMAL(3,2)`) và `review_count` (`INT`) trên `businesses`, `branches`, và `staff`.
- **`favorite_branches`:** Khóa chính phức hợp `(user_id, branch_id)`, index `(user_id, created_at DESC)`.

### Nhóm H: Voucher & Thẻ tích điểm thành viên (Loyalty)
- **`vouchers`:** `business_id`, `branch_id` (nullable = áp dụng toàn chuỗi), `code` (`UNIQUE(business_id, code)`), `discount_type` (`PERCENTAGE | FIXED_AMOUNT`), `discount_value`, `max_discount_amount`, `min_order_amount`, `usage_limit`, `used_count`, `starts_at`, `expires_at`, `is_active`.
- **Snapshot trên `bookings`:** Bổ sung `subtotal_price_amount`, `discount_amount`, `voucher_id`, `voucher_code_snapshot`, `checked_in_at`, `reminder_sent_at` để bảo toàn hóa đơn lịch sử, theo dõi QR check-in và chống gửi trùng nhắc lịch.
- **`loyalty_accounts` & `loyalty_transactions`:** Khóa duy nhất `(user_id, business_id)` theo dõi `stamps_count`, `lifetime_stamps`, `points_balance` và sổ cái biến động từng giao dịch (tích `+1 tem` khi `COMPLETED`, trừ `-5 tem` khi đổi voucher `50.000đ`).

### Nhóm I: Danh sách chờ (Waitlist) & Portfolio chuyên viên
- **`waitlist_entries`:** `business_id`, `branch_id`, `customer_id`, `staff_id` (nullable), `preferred_date` (`YYYY-MM-DD`), `preferred_start_time`, `service_ids` (`JSONB`), `status` (`ACTIVE | NOTIFIED | BOOKED | EXPIRED | CANCELLED`), `notified_at`.
- **`staff_portfolio_images`:** `staff_id`, `url`, `caption`, `sort_order`.
- Mở rộng enum `NotificationType` thêm `WAITLIST_SLOT_OPENED`.
