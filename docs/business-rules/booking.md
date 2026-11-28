# Bookly — Booking Domain Rules, Availability & Concurrency Control

> **Trạng thái:** Phase 0 — Đã xác nhận (Approved)
> **Cập nhật lần cuối:** 2026-11-27

Tài liệu này mô tả chi tiết nghiệp vụ quan trọng nhất của Bookly: **tính toán khung giờ trống (Availability), vòng đời lịch hẹn (State Machine), quy tắc hủy/đổi lịch, và cơ chế chống Double Booking trong môi trường đồng thời (Concurrency Control).**

---

## 1. Các quyết định nghiệp vụ cốt lõi cho MVP

Để giải đáp các câu hỏi mở trong Master Prompt mà vẫn đảm bảo schema **không bị bế tắc khi mở rộng**, dưới đây là phương án đề xuất cho MVP:

| # | Câu hỏi nghiệp vụ | Đề xuất cho MVP | Lý do & Khả năng mở rộng |
| :-: | :--- | :--- | :--- |
| 1 | **1 booking gồm 1 hay nhiều dịch vụ?** | **1 hoặc nhiều dịch vụ** (qua bảng `booking_items`, tối thiểu 1, tối đa 5 dịch vụ/booking để hợp lý về thời lượng). | Khách barber/salon thường đặt combo (Cắt + Gội + Cạo mặt). Thiết kế `booking_items` ngay từ đầu tránh phải đập lại DB và API sau này. |
| 2 | **1 booking có 1 hay nhiều nhân viên?** | **1 nhân viên duy nhất** phụ trách toàn bộ booking (`bookings.staff_id`). | Giải bài toán slot trống và PostgreSQL Exclusion Constraint rõ ràng, an toàn tuyệt đối. Sau này nếu cần nhiều thợ (thợ chính cắt + thợ phụ gội), chỉ cần thêm `staff_id` vào `booking_items`. |
| 3 | **Khách có thể chọn thợ cụ thể hoặc "Bất kỳ"?** | **Hỗ trợ cả hai.** Nếu khách chọn "Bất kỳ" (`staffId = null`), backend gán tự động 1 nhân viên phù hợp còn trống bên trong transaction và đánh dấu `is_any_staff_requested = true`. | Vừa đáp ứng UX thực tế, vừa đảm bảo mọi booking đã lưu đều có `staff_id` cụ thể để DB constraint bảo vệ. |
| 4 | **Tính thời lượng & giá khi chọn nhiều dịch vụ?** | **Cộng dồn tuần tự theo thứ tự ưu tiên 3 tầng:** `staff_services` override → `branch_services` override → `services` mặc định của Business. | Phản ánh chính xác thực tế: mỗi chi nhánh có thể có bảng giá riêng (VD: chi nhánh trung tâm cao hơn), và thợ cấp Master có thể có giá/thời lượng riêng. |
| 5 | **Buffer time thuộc cấp nào?** | Mặc định ở **Branch** (`branches.default_buffer_minutes`, mặc định `0` phút), có thể override ở **Service** (`services.buffer_after_minutes`). Với booking nhiều dịch vụ, áp dụng **1 lần buffer sau cùng** (`MAX` của các dịch vụ đã chọn, hoặc lấy mặc định chi nhánh). | Khách ngồi cùng 1 ghế làm liên tiếp nên chỉ cần thời gian dọn ghế/vệ sinh dụng cụ sau khi kết thúc toàn bộ lượt. `occupied_end_at = end_at + buffer_after_minutes`. |
| 6 | **Trạng thái nào chiếm giữ slot?** | `PENDING`, `CONFIRMED`, `IN_PROGRESS`. Các trạng thái `COMPLETED`, `CANCELLED`, `REJECTED`, `NO_SHOW` **không** chặn slot tương lai. | Khi hủy hoặc từ chối, khung giờ tự động mở lại ngay lập tức mà không cần xóa dữ liệu. |
| 7 | **Có cơ chế giữ chỗ tạm thời (Hold 5–10 phút) không?** | **Không dùng trong MVP.** | MVP thanh toán tại cửa hàng, đặt lịch hoàn tất trong 1 request. Không dùng hold giúp tránh lỗi slot hoarding và cron job dọn rác; xung đột đồng thời được xử lý sạch bằng DB constraint + `409 Conflict`. Khi thêm thanh toán online (post-MVP) sẽ thêm `PENDING_PAYMENT` có TTL. |
| 8 | **Auto-confirm hay chờ duyệt?** | Cấu hình theo từng chi nhánh: `branches.auto_confirm_bookings` (mặc định `true` → tạo ra `CONFIRMED`; nếu `false` → tạo ra `PENDING` chờ Owner/Staff duyệt). | Linh hoạt cho cả barber shop muốn tự động nhận khách lẫn salon cao cấp muốn duyệt tay. |

---

## 2. Quy ước thời gian và múi giờ (Timezone Rules)

Xử lý thời gian sai là nguồn gốc của rất nhiều lỗi tinh vi trong hệ thống đặt lịch. Bookly áp dụng 3 quy tắc cứng:

1. **Mọi mốc thời gian cụ thể lưu dạng UTC (`TIMESTAMPTZ`):**
   - `bookings.start_at`, `bookings.end_at`, `bookings.occupied_end_at`
   - `branch_closures.start_at`, `branch_closures.end_at`
   - `staff_time_offs.start_at`, `staff_time_offs.end_at`
2. **Giờ mở cửa & ca làm việc định kỳ lưu theo phút trong ngày của chi nhánh (`SMALLINT` từ `0` đến `1440`):**
   - Ví dụ: `09:00` = `540`, `12:30` = `750`, `21:00` = `1260`.
   - Tại sao không lưu kiểu `TIME` của PostgreSQL? Vì Prisma map `TIME` sang JS `Date` (`1970-01-01T...Z`), rất dễ gây lỗi lệch múi giờ khi xử lý ở Node.js. Lưu `SMALLINT` giúp tính toán giao/trừ khoảng thời gian cực kỳ trong sáng, an toàn và không phụ thuộc múi giờ server.
   - API input/output vẫn nhận và trả chuỗi `"HH:mm"` thân thiện (VD: `"09:00"`), backend chuyển đổi ở lớp DTO/Service.
3. **Mọi phép tính Availability neo theo `branch.timezone` (chuẩn IANA, VD: `Asia/Ho_Chi_Minh`):**
   - Khi khách hỏi lịch trống cho ngày `"2026-12-05"` tại một chi nhánh, backend lấy ngày `2026-12-05` theo `branch.timezone` (từ `00:00` đến `24:00` giờ địa phương chi nhánh), chuyển sang khoảng UTC tương ứng để truy vấn DB, rồi tính slot.
   - API trả về mỗi slot dưới dạng **ISO-8601 có offset hoặc UTC** (VD: `"2026-12-05T02:00:00.000Z"`) kèm `branchTimezone: "Asia/Ho_Chi_Minh"` để mobile hiển thị chính xác giờ của chi nhánh (ngay cả khi khách đang đi du lịch ở múi giờ khác).

---

## 3. Thuật toán tính toán khung giờ trống (Availability Engine)

### Đầu vào (Input)
- `branchId`: UUID chi nhánh
- `date`: Ngày theo lịch địa phương chi nhánh (`YYYY-MM-DD`)
- `serviceIds`: Mảng UUID dịch vụ khách chọn (không rỗng, không trùng)
- `staffId` *(optional)*: UUID nhân viên cụ thể, hoặc bỏ trống nếu chọn "Bất kỳ nhân viên nào"

### Các bước tính toán ở Backend (`AvailabilityService`)

```mermaid
flowchart TD
    A["1. Validate Branch active, Services active thuộc Business\nvà TẤT CẢ serviceIds có branch_services.is_available = true tại branchId"] --> B["2. Xác định tập Candidate Staff:\n- Nếu có staffId: kiểm tra thuộc branch, is_bookable, làm được TẤT CẢ serviceIds\n- Nếu không có staffId: lấy mọi staff thuộc branch làm được TẤT CẢ serviceIds"]
    B --> C["3. Tính khoảng thời gian ngày date theo branch.timezone\nvà kiểm tra BranchOperatingHour cho day_of_week"]
    C --> D{"Chi nhánh đóng cửa\nhoặc ngày ngoài\n[minAdvance, maxAdvance]?"}
    D -- "Có" --> EMPTY["Trả về slots = []"]
    D -- "Không" --> E["4. Với mỗi Candidate Staff, lấy lịch cơ sở:\nBaseInterval = BranchOperatingHour ∩ StaffSchedule(day_of_week)"]
    E --> F["5. Trừ (Subtract) tất cả khoảng không khả dụng:\n- Staff Break (giờ nghỉ trưa/giữa ca)\n- BranchClosures giao ngày date\n- StaffTimeOffs giao ngày date\n- Existing Bookings (status ∈ PENDING, CONFIRMED, IN_PROGRESS)\n  dùng khoảng [start_at, occupied_end_at)\n- Thời gian quá khứ (< now + min_advance_booking_minutes)"]
    F --> G["6. Với mỗi khoảng trống còn lại [freeStart, freeEnd):\nSinh các ứng viên slot theo bước nhảy branch.slot_interval_minutes (VD: 15p)\nĐiều kiện hợp lệ: slotStart + totalDuration + bufferAfter <= freeEnd\n(Và slotStart + totalDuration <= branchCloseTime)"]
    G --> H["7. Gộp kết quả:\n- Nếu chọn 1 staff: trả danh sách slot của staff đó\n- Nếu chọn 'Bất kỳ': hợp nhất (Union) các mốc startAt,\nkèm danh sách/số lượng staff khả dụng tại mốc đó"]
```

### Chi tiết tinh tế cần chú ý (Edge Cases)

1. **Buffer cuối ngày (End-of-day Buffer Rule):**
   - Giả sử tiệm đóng cửa lúc `21:00`, thợ làm đến `21:00`, dịch vụ mất `30p`, buffer dọn dẹp sau dịch vụ là `10p`.
   - Khách có thể đặt slot `20:30` (cắt xong lúc `21:00`, thợ dọn ghế `21:00–21:10`) hay bắt buộc `20:20`?
   - **Đề xuất MVP:** Áp dụng quy tắc chặt và đơn giản: `slotStart + totalDuration + bufferAfter <= shiftEnd` (cả thời gian phục vụ lẫn buffer phải nằm gọn trong ca làm việc) để tránh lịch bị lố sang ca/giờ nghỉ kế tiếp. Nếu cần linh hoạt buffer cuối ngày có thể cấu hình thêm ở post-MVP.
2. **Quy tắc ưu tiên giá & thời lượng 3 tầng (`staff_services` → `branch_services` → `services`):**
   - Với mỗi cặp `(branchId, staffId, serviceId)`, backend luôn tính:
     - `effectiveDuration = staffService.durationOverrideMinutes ?? branchService.durationOverrideMinutes ?? service.durationMinutes`
     - `effectivePrice = staffService.priceOverrideAmount ?? branchService.priceOverrideAmount ?? service.priceAmount`
   - Một dịch vụ chỉ được đặt tại `branchId` khi **đồng thời**: `service.isActive = true` (chưa soft-delete), tồn tại bản ghi `branch_services(branch_id, service_id)` với `is_available = true`, và nhân viên được gán trong `staff_services`.
   - Khi tính slot cho từng `Candidate Staff`, luôn dùng `effectiveDuration` riêng của chính nhân viên đó tại chi nhánh đó.
3. **Khách đặt qua nửa đêm (Overnight Shifts):**
   - Barber Shop / Hair Salon hoạt động ban ngày (VD: `08:00–22:00`), không chạy ca xuyên đêm. MVP ràng buộc `open_minute < close_minute` trong cùng một ngày dương lịch (`0..1440`).
4. **Quy tắc chọn nhân viên tự động khi `staffId = null` (Any Staff Assignment):**
   - Khi khách gửi `POST /api/v1/bookings` với `staffId = null` tại `startAt`:
   - Backend tìm tất cả `Candidate Staff` thực sự còn trống cho `[startAt, occupiedEndAt)` ngay trong transaction.
   - Chọn nhân viên theo tiêu chí **cân bằng tải công bằng**:
     1. Ít booking active nhất trong ngày hôm đó (đếm các booking có `status IN ('PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED')` trong ngày).
     2. Nếu bằng nhau, ưu tiên theo thứ tự `staff.id ASC` (xác định rõ ràng, deterministic, dễ test).

---

## 4. Vòng đời Booking (State Machine)

### Sơ đồ chuyển đổi trạng thái hợp lệ

```mermaid
stateDiagram-v2
    [*] --> PENDING : Khách đặt (auto_confirm = false)
    [*] --> CONFIRMED : Khách đặt (auto_confirm = true)

    PENDING --> CONFIRMED : Owner / Staff xác nhận
    PENDING --> REJECTED : Owner / Staff từ chối
    PENDING --> CANCELLED : Customer / Owner hủy

    CONFIRMED --> IN_PROGRESS : Owner / Staff bắt đầu phục vụ
    CONFIRMED --> COMPLETED : Owner / Staff hoàn thành (bỏ qua bước IN_PROGRESS nếu cần)
    CONFIRMED --> CANCELLED : Customer (trong hạn) / Owner hủy
    CONFIRMED --> NO_SHOW : Owner / Staff đánh dấu khách không đến (sau start_at)

    IN_PROGRESS --> COMPLETED : Owner / Staff hoàn thành

    REJECTED --> [*]
    CANCELLED --> [*]
    COMPLETED --> [*]
    NO_SHOW --> [*]
```

### Ma trận quyền chuyển trạng thái & Quy tắc nghiệp vụ

| Từ trạng thái | Sang trạng thái | Ai được phép thực hiện? | Điều kiện nghiệp vụ bắt buộc |
| :--- | :--- | :--- | :--- |
| `PENDING` | `CONFIRMED` | `OWNER`, `STAFF` (được gán / cùng chi nhánh) | Booking chưa quá thời điểm `end_at` |
| `PENDING` | `REJECTED` | `OWNER`, `STAFF` | Bắt buộc nhập `reason` (lý do từ chối) |
| `PENDING` | `CANCELLED` | `CUSTOMER` (chủ booking), `OWNER` | Customer hủy tự do khi còn `PENDING` (chưa cần check deadline) |
| `CONFIRMED` | `IN_PROGRESS` | `OWNER`, `STAFF` | Đã gần hoặc đến giờ hẹn (VD: không cho bấm trước `start_at - 30m` để tránh bấm nhầm) |
| `CONFIRMED` | `COMPLETED` | `OWNER`, `STAFF` | Cho phép chốt hoàn thành trực tiếp (thực tế tiệm đông thợ hay quên bấm `IN_PROGRESS`) |
| `CONFIRMED` | `CANCELLED` | `CUSTOMER` (chủ booking), `OWNER`, `STAFF` | **Customer:** chỉ được hủy khi `now <= start_at - branch.cancellation_deadline_minutes` (mặc định 120 phút). **Owner/Staff:** có thể hủy bất kỳ lúc nào nhưng phải ghi lý do. |
| `CONFIRMED` | `NO_SHOW` | `OWNER`, `STAFF` | Chỉ được đánh dấu khi `now >= start_at` |
| `IN_PROGRESS` | `COMPLETED` | `OWNER`, `STAFF` | Chốt hoàn thành dịch vụ (có thể kèm cập nhật `payment_status = PAID`) |

- Mọi trạng thái kết thúc (`COMPLETED`, `CANCELLED`, `REJECTED`, `NO_SHOW`) là **bất biến (terminal)** — không được chuyển ngược lại.
- Mọi lần chuyển trạng thái đều ghi 1 dòng vào bảng `booking_status_histories` (`from_status`, `to_status`, `changed_by`, `reason`, `created_at`).

### Chính sách Đổi lịch (Reschedule) trong MVP
- **Quyết định MVP:** Hỗ trợ đổi lịch bằng 1 endpoint chuyên dụng `PATCH /api/v1/bookings/:id/reschedule` (chỉ áp dụng khi trạng thái là `PENDING` hoặc `CONFIRMED`, và còn trong thời hạn giống chính sách hủy `cancellation_deadline_minutes` đối với Customer).
- Bên trong transaction, backend khóa slot mới (với cùng cơ chế chống double booking) và cập nhật `start_at`, `end_at`, `occupied_end_at`, `staff_id` (nếu đổi thợ) nguyên tử. Nếu slot mới bị trùng, transaction rollback hoàn toàn và **lịch cũ của khách vẫn được giữ nguyên vẹn**! (An toàn hơn nhiều so với việc hủy trước rồi đặt lại).

---

## 5. Kỹ thuật chống Double Booking & Xử lý Concurrency (Điểm cốt lõi)

### 5.1. Tại sao cách làm ngây thơ ("Check rồi Insert") sẽ THẤT BẠI?

Giả sử 2 khách hàng **A** và **B** cùng nhìn thấy thợ **Minh** trống lúc `10:00–10:30` và cùng bấm "Đặt lịch" cách nhau 2 mili-giây:

```text
Time   Transaction A (Khách A)                Transaction B (Khách B)
────   ────────────────────────────────────   ────────────────────────────────────
t1     SELECT * FROM bookings WHERE overlap   
       → Trả về 0 dòng (tưởng còn trống!)     
t2                                            SELECT * FROM bookings WHERE overlap
                                              → Cũng trả về 0 dòng (tưởng còn trống!)
t3     INSERT INTO bookings (10:00-10:30)     
       → COMMIT thành công!                   
t4                                            INSERT INTO bookings (10:00-10:30)
                                              → COMMIT thành công!  ❌ DOUBLE BOOKING!
```

Ngay cả khi bạn đặt `SELECT ... FROM bookings ... FOR UPDATE`, lỗi vẫn xảy ra! Bởi vì ở thời điểm `t1` và `t2`, **chưa có dòng booking nào tồn tại trong khung 10:00–10:30** nên PostgreSQL không có dòng nào để khóa (đây gọi là **Write Skew / Phantom Read** ở mức isolation mặc định `READ COMMITTED`).

---

### 5.2. Giải pháp Phòng thủ 3 lớp (Defense-in-Depth) trong Bookly

Bookly kết hợp **3 cơ chế bổ trợ nhau** để đảm bảo an toàn tuyệt đối mà vẫn giữ hiệu năng cao:

#### Lớp 1: Idempotency Key (Chống duplicate do client retry / bấm đúp)
- Mobile sinh một UUID v4 cho mỗi ý định đặt lịch và gửi qua header `Idempotency-Key: <uuid>`.
- Bảng `bookings` có Partial Unique Index trên `(customer_id, idempotency_key) WHERE idempotency_key IS NOT NULL`.
- Nếu request bị rớt mạng sau khi server đã tạo booking và mobile gửi lại đúng `Idempotency-Key` đó:
  - Backend phát hiện đã có booking trùng `(customer_id, idempotency_key)` → trả lại chính booking đó (`200 OK` hoặc `201 Created` idempotent) thay vì tạo lịch mới hoặc báo lỗi `409` oan.

#### Lớp 2: PostgreSQL Transaction + Advisory Transaction Lock (`pg_advisory_xact_lock`)
- Khi tạo booking cho nhân viên `staffId` vào ngày `localDate`:
  - Mở Prisma Interactive Transaction: `prisma.$transaction(async (tx) => { ... })`.
  - Câu lệnh đầu tiên bên trong transaction là lấy khóa nhẹ theo nhân viên (tự động nhả ngay khi transaction `COMMIT` hoặc `ROLLBACK`):
    ```sql
    SELECT pg_advisory_xact_lock(hashtext('booking:staff:' || $1));
    ```
    *(Với trường hợp `staffId = null` / "Bất kỳ nhân viên nào", lấy khóa theo `branchId`: `pg_advisory_xact_lock(hashtext('booking:branch:' || $1))` để tránh 2 request chọn cùng 1 thợ dự phòng).*
  - **Tác dụng:** Transaction B đặt cho cùng thợ Minh sẽ phải **đợi vài mili-giây** cho đến khi Transaction A kết thúc. Khi Transaction B chạy tiếp, câu lệnh kiểm tra availability thấy ngay booking của A và từ chối lịch sự với `409 Conflict` — không cần chờ tới lúc `INSERT` mới báo lỗi.
  - **Lưu ý quan trọng:** Lock chỉ áp theo từng `staff_id` (hoặc `branch_id` khi any-staff), nên khách đặt ở chi nhánh khác hoặc thợ khác **hoàn toàn chạy song song**, không chặn lẫn nhau!

#### Lớp 3: PostgreSQL Exclusion Constraint (`EXCLUDE USING gist`) — Bảo chứng toán học ở tầng Database
- Kích hoạt extension `btree_gist` trong PostgreSQL.
- Thêm ràng buộc loại trừ trực tiếp trên bảng `bookings` bằng **custom SQL migration của Prisma**:

```sql
-- Migration: add_booking_exclusion_constraint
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

- **Giải thích từng ký hiệu cho người mới học Backend:**
  - `EXCLUDE USING gist`: Tạo một chỉ mục GiST (Generalized Search Tree) chuyên xử lý dữ liệu khoảng (range).
  - `staff_id WITH =`: Hai dòng bị xét xung đột khi có **cùng** `staff_id`.
  - `tstzrange(start_at, occupied_end_at, '[)') WITH &&`: Chuyển thời gian chiếm dụng thành khoảng nửa mở `[start_at, occupied_end_at)` và kiểm tra toán tử `&&` (**giao nhau / overlap**). Nhờ ký hiệu `[)` (bao gồm đầu, không bao gồm cuối), hai lịch nối đuôi nhau `[10:00, 10:30)` và `[10:30, 11:00)` **KHÔNG** bị coi là trùng!
  - `WHERE (status IN (...) AND deleted_at IS NULL)`: Partial constraint — chỉ áp dụng cho các lịch đang giữ chỗ. Lịch `CANCELLED` hoặc `REJECTED` lập tức không còn bị tính vào ràng buộc, mở lại slot ngay tức thì.
- **Xử lý lỗi trong NestJS:**
  - Nếu có bất kỳ trường hợp nào lọt qua Lớp 2 (VD: reschedule, thao tác đồng thời từ 2 nguồn khác nhau, hoặc bug logic), PostgreSQL sẽ ném lỗi mã **`23P01` (`exclusion_violation`)**.
  - Exception Filter / Booking Service bắt mã `23P01` và chuyển thành phản hồi sạch:
    - HTTP Status: `409 Conflict`
    - Error Code: `BOOKING_SLOT_UNAVAILABLE`
    - Message: `"Khung giờ bạn chọn vừa có người đặt. Vui lòng chọn khung giờ khác."`

### 5.3. Luồng tuần tự (Sequence Diagram) khi 2 khách đặt đồng thời

```mermaid
sequenceDiagram
    actor C1 as Khách A
    actor C2 as Khách B
    participant API as NestJS BookingService
    participant PG as PostgreSQL (Lock + GiST Exclusion)

    par Request đồng thời (cùng thợ Minh, 10:00-10:30)
        C1->>API: POST /api/v1/bookings (Idempotency-Key: k1)
        C2->>API: POST /api/v1/bookings (Idempotency-Key: k2)
    end

    API->>PG: Tx1: BEGIN + pg_advisory_xact_lock(staff:Minh)
    PG-->>API: Tx1 nhận được Lock
    API->>PG: Tx2: BEGIN + pg_advisory_xact_lock(staff:Minh)
    Note over PG: Tx2 chờ Tx1 nhả lock...

    API->>PG: Tx1: Validate schedule, time-off, overlap
    API->>PG: Tx1: INSERT bookings + booking_items + history
    PG-->>API: Exclusion Constraint OK → COMMIT (nhả lock)
    API-->>C1: 201 Created (Booking BK-...)

    Note over PG: Tx2 nhận được Lock ngay sau khi Tx1 commit
    API->>PG: Tx2: Validate overlap → Phát hiện booking của Khách A
    API->>PG: Tx2: ROLLBACK
    API-->>C2: 409 Conflict (BOOKING_SLOT_UNAVAILABLE)
```

### 5.4. Tại sao KHÔNG dùng `SERIALIZABLE` Isolation Level cho toàn bộ transaction?
- `SERIALIZABLE` ở PostgreSQL có thể gây ra `40001 serialization_failure` ngay cả giữa các giao dịch không thực sự trùng nhau (false positive conflict) và bắt buộc tầng ứng dụng phải viết vòng lặp retry transaction phức tạp.
- Kết hợp `READ COMMITTED` + `pg_advisory_xact_lock` + `EXCLUDE USING gist` vừa **đơn giản**, vừa **nhanh**, vừa **chắc chắn 100% ở tầng DB** — đây là best practice phổ biến nhất cho hệ thống đặt lịch trên PostgreSQL.

---

## 6. Ghi chú quan trọng với Prisma Migration

Vì Prisma schema DSL hiện chưa có cú pháp native để khai báo `EXCLUDE USING gist` với `tstzrange` và `WHERE` clause:

1. Ta khai báo toàn bộ bảng, cột, foreign key và index tiêu chuẩn trong `apps/api/prisma/schema.prisma`.
2. Ta tạo một migration riêng bằng `prisma migrate dev --create-only --name add_booking_exclusion_constraint`, viết tay câu lệnh SQL `CREATE EXTENSION IF NOT EXISTS btree_gist;` và `ALTER TABLE bookings ADD CONSTRAINT ...`, rồi áp dụng bằng `prisma migrate dev`.
3. Mọi môi trường (local, test DB, CI, production) đều chạy `prisma migrate deploy` nên constraint này **luôn luôn tồn tại và được quản lý theo version control** giống mọi migration khác.
