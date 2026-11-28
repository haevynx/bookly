# Bookly — Design Principles

> **Trạng thái:** Stage 1 — Design Foundation (Source of Truth)
> **Phạm vi:** Customer Mobile App (`apps/mobile`) & Business Admin Web (`apps/admin`)

---

## 1. Triết lý cốt lõi

Bookly là một nền tảng thương mại phục vụ đồng thời **người tiêu dùng đặt lịch làm đẹp** và **chủ cửa hàng/nhân viên vận hành hàng giờ mỗi ngày**. Giao diện phải truyền tải cảm giác của một sản phẩm được đầu tư bài bản — tinh gọn, đáng tin cậy, có gu thẩm mỹ — tuyệt đối tránh cảm giác "template sinh tự động bởi AI".

### 5 Nguyên tắc không thỏa hiệp

1. **Clarity over Decoration (Rõ ràng hơn trang trí):**
   - Mọi phần tử trên màn hình phải phục vụ một mục tiêu nghiệp vụ hoặc định hướng thị giác rõ ràng.
   - Dùng **khoảng trắng (whitespace), phân cấp chữ (typography) và đường kẻ mảnh (`1px`)** thay vì đóng khung mọi thứ vào card có đổ bóng nặng.
2. **Restrained Editorial Elegance (Tiết chế nhưng có chiều sâu):**
   - Không lạm dụng gradient nền, glassmorphism ngẫu nhiên hay hình tròn trang trí vô nghĩa.
   - Khi có ảnh chụp (Barber Shop, Hair Salon, không gian tiệm), để hình ảnh là nhân vật chính; khi làm việc với bảng số liệu (Admin), ưu tiên mật độ thông tin hợp lý và khả năng quét mắt nhanh.
3. **One Coherent Visual Language, Two Native Contexts:**
   - Mobile và Web Admin dùng chung hệ thống token (`@bookly/design-tokens`), chung bảng màu, chung họ icon (**Lucide**), chung nguyên tắc trạng thái.
   - Không ép UI của Mobile và Web dùng cùng một component render: Mobile tối ưu thao tác một tay, touch target ≥ 44–48pt và ảnh khám phá; Admin Web tối ưu tốc độ thao tác bàn phím, bảng dữ liệu và lịch nhiều cột.
4. **Zero-Friction Workflows (Giảm tối đa ma sát nghiệp vụ):**
   - Khách hàng: chọn dịch vụ → chọn chuyên viên → chọn khung giờ → xác nhận trong tối thiểu số bước, luôn hiển thị rõ tổng tiền, thời lượng và chính sách hủy trước khi giữ chỗ.
   - Chủ tiệm/Lễ tân: xử lý đổi trạng thái lịch hẹn (`PENDING → CONFIRMED → IN_PROGRESS → COMPLETED`) trong 1–2 cú bấm, không dùng `window.prompt` hay dialog lồng nhau phức tạp.
5. **Honest States & Trustworthiness (Trung thực trong mọi trạng thái):**
   - Mọi màn hình bắt buộc thiết kế đủ 5 trạng thái: **Loading (Skeleton đúng tỷ lệ)**, **Empty (hướng dẫn hành động tiếp theo)**, **Error (giải thích nguyên nhân + nút thử lại)**, **Success**, và **Offline/Conflict (`409 Slot Unavailable`)**.
   - Không hiển thị số liệu giả (fake metrics) hay biểu đồ vô nghĩa trên giao diện cuối cùng.

---

## 2. Danh sách chống "AI Aesthetic" (Bắt buộc rà soát trước khi duyệt màn hình)

Mọi PR / màn hình mới phải vượt qua danh sách kiểm tra sau:

| Không làm (Anti-pattern) | Làm thay thế (Bookly Standard) |
| :--- | :--- |
| Nhét mọi mục nhỏ vào một card bo góc lớn có `shadow-lg` | Dùng layout phẳng với hairline divider `1px`, chỉ nâng cao (elevate) phần tử tương tác chính hoặc overlay |
| Dùng nhiều hơn 2 màu accent rực trên cùng một màn hình | Giữ 1 màu nhấn chính (**Burnished Terracotta `#A94624`**) + 1 màu phụ dịu (**Mineral Sage `#395C51`**) trên nền trung tính ấm |
| Rải đầy badge/pill khắp các thẻ | Chỉ dùng badge cho trạng thái nghiệp vụ thật (`BookingStatus`, `PaymentStatus`, `Xác nhận ngay`) |
| Dùng emoji (`✂`, `🔔`, `✓`) làm icon giao diện | Dùng duy nhất bộ icon vector **Lucide** với stroke nhất quán (`1.75px`) |
| Bố cục mọi màn hình lặp lại cùng 1 khuôn | Thiết kế cấu trúc theo đúng nhiệm vụ màn hình (Discovery khác Booking Wizard, Calendar khác Settings) |
| Animation nảy (bounce) hoặc trễ lâu làm chậm thao tác | Chuyển động ngắn (`120–280ms`), easing tự nhiên, luôn tôn trọng `prefers-reduced-motion` |
