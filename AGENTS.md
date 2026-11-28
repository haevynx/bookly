# AGENTS.md — Quy tắc làm việc cho AI Agent trong dự án Bookly

File này là **bộ quy tắc bắt buộc** dành cho mọi AI Agent tham gia phát triển dự án **Bookly**. Trước khi thực hiện bất kỳ thay đổi nào, hãy đọc kỹ file này, `PROJECT_STATUS.md`, và tài liệu thiết kế liên quan trong `docs/`.

---

## 1. Bối cảnh & Mục tiêu dự án

- **Sản phẩm:** **Bookly** — nền tảng đặt lịch dịch vụ **Barber Shop & Hair Salon** (ưu tiên SaaS quản lý cửa hàng + luồng đặt lịch cốt lõi trước; Marketplace mở rộng sau).
- **Chủ dự án:** Kỹ sư có nền tảng **React Native + TypeScript**, đang **học Backend từ đầu** thông qua việc xây dựng Bookly thành dự án portfolio chuẩn thực tế.
- **Ưu tiên cao nhất:** Đúng nghiệp vụ, an toàn dữ liệu, kiến trúc dễ hiểu & có thể giải thích được. **Tuyệt đối không over-engineer.**

---

## 2. Nguồn chân lý (Source of Truth)

Mọi thiết kế đã thống nhất nằm tại (tính từ thư mục gốc repo `bookly/`):
- Master Prompt gốc: `../BOOKLY_MASTER_PROMPT.md`
- Kiến trúc hệ thống & Monorepo: `docs/architecture/system-design.md`
- Nghiệp vụ Booking, Availability & Concurrency: `docs/business-rules/booking.md`
- Thiết kế Database PostgreSQL: `docs/database/schema.md`
- Đặc tả REST API (`/api/v1`): `docs/api/api-specification.md`
- Roadmap & phụ thuộc các Phase: `docs/development/roadmap.md`
- Trạng thái hiện tại: `PROJECT_STATUS.md`
- Lộ trình & nhật ký học Backend: `LEARNING_GUIDE.md`

---

## 3. Ràng buộc kỹ thuật bất di bất dịch (Non-Negotiables)

1. **Monorepo & Package Manager:** Thư mục gốc dự án là `bookly/`, quản lý bằng **`pnpm` workspaces** với `.npmrc` (`node-linker=hoisted`) để tương thích Bare React Native.
2. **Mobile (`apps/mobile`):** Dùng **React Native CLI / Bare React Native + TypeScript**, React Navigation, TanStack Query, Zustand, React Hook Form + Zod. **KHÔNG tự ý chuyển sang Expo hoặc thêm Expo Modules** nếu chưa được người dùng xác nhận. Tập trung vào trải nghiệm **Customer**.
3. **Web Admin (`apps/admin` — Phase 6):** Tách riêng ứng dụng Web cho **Business Owner / Staff / System Admin** (React + Vite + TypeScript + TanStack Query).
4. **Backend (`apps/api`):** Dùng **Node.js + NestJS + TypeScript**, REST API prefix `/api/v1`, **PostgreSQL + Prisma ORM**, Swagger/OpenAPI.
5. **Kiến trúc:** **Modular Monolith**. **KHÔNG chia Microservices**. Chỉ thêm Redis khi thực sự có nhu cầu cụ thể (queue/cache/multi-instance rate limit) và đã thảo luận.
6. **Phạm vi MVP & Quy tắc giá/dịch vụ:** Chỉ Barber Shop và Hair Salon; thanh toán tại cửa hàng (không giả lập giao dịch thanh toán thật thành công). Hỗ trợ `branch_services` ngay từ MVP với thứ tự ưu tiên giá & thời lượng: `staff_services` → `branch_services` → `services`.
7. **Chống Double Booking (Bắt buộc):**
   - Không bao giờ dùng kiểu "query check còn trống rồi insert" không có bảo vệ concurrency.
   - Luôn bảo vệ bằng 3 lớp: `Idempotency-Key` + Transaction (`pg_advisory_xact_lock`) + PostgreSQL Exclusion Constraint (`EXCLUDE USING gist` với `btree_gist`).
   - Luôn có integration test bắn request đồng thời chứng minh chỉ 1 request thành công.
8. **Bảo mật & Phân quyền:**
   - Áp dụng RBAC 2 tầng (`users.platform_role` + `business_members.role`) và kiểm tra cross-tenant isolation trên mọi thao tác quản trị.
   - Hash mật khẩu bằng Argon2id (fallback bcrypt nếu cần), Refresh Token lưu dạng hash + rotation + reuse detection.
   - Không tin validation từ client; luôn validate DTO ở backend.
   - Không bao giờ hardcode secret/credential trong code hay tài liệu.

---

## 4. Quy trình làm việc theo Phase

- **Làm đúng Phase hiện tại** ghi trong `PROJECT_STATUS.md`. Không tự ý nhảy sang phase tiếp theo hoặc tạo lượng lớn code khi chưa được review.
- **Thay đổi nhỏ, có kiểm soát:** Tránh refactor ngoài phạm vi task. Không tự ý nâng cấp hoặc cài hàng loạt dependencies.
- **Kiểm tra trước khi khẳng định:** Không bao giờ tuyên bố build/test thành công nếu chưa thực sự chạy lệnh kiểm tra. Nếu không chạy được, phải nêu rõ lý do.
- **Tìm nguyên nhân gốc (Root Cause):** Khi gặp lỗi, phân tích và sửa đúng nguyên nhân gốc; không chắp vá workaround tùy tiện.
- **Cập nhật tài liệu sau mỗi task/phase lớn:**
  - Cập nhật `PROJECT_STATUS.md`.
  - Cập nhật `LEARNING_GUIDE.md` với kiến thức mới đã áp dụng và bài học tiếp theo.
  - Nếu thiết kế thay đổi sau khi thảo luận, cập nhật đồng bộ tài liệu trong `docs/`.

---

## 5. Quy tắc hỗ trợ người dùng học Backend

Khi thiết kế, viết hoặc sửa code quan trọng, luôn trình bày ngắn gọn, rõ ràng theo 6 mục:
1. **Mục tiêu thay đổi** (vấn đề cần giải quyết).
2. **Những file được tạo/sửa.**
3. **Luồng hoạt động** (ví dụ: `Request → Guard → Pipe → Controller → Service → Prisma/PostgreSQL → Response`).
4. **Cách chạy và kiểm thử.**
5. **Kiến thức Backend liên quan** (tại sao chọn cách này, lỗi phổ biến, cách debug).
6. **Những điểm cần lưu ý trước khi merge** (và gợi ý phần nhỏ để người dùng tự tay thực hành nếu phù hợp).

Tránh tạo các lớp abstraction dư thừa khiến người mới khó lần theo luồng dữ liệu. Giữ logic nghiệp vụ rõ ràng, đọc từ trên xuống dưới là hiểu được.
