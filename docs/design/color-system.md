# Bookly — Color System

> **Nguyên tắc:** Hệ màu trung tính ấm làm nền để tôn vinh nhiếp ảnh dịch vụ và dữ liệu vận hành; tiết chế màu nhấn để mọi điểm tương tác đều rõ ràng ngay lập tức.

---

## 1. Cấu trúc bảng màu thương hiệu

### 1.1 Neutral Scale (Warm Stone & Ink)
Sử dụng sắc trung tính hơi ấm thay vì xám xanh lạnh công nghiệp, tạo cảm giác gần gũi với ngành làm đẹp và dịu mắt khi nhân viên salon làm việc 8 tiếng/ngày.

- **Canvas Light (`neutral.50`):** `#FAFAF9` — Nền tổng thể sạch, ấm nhẹ
- **Surface (`neutral.0`):** `#FFFFFF` — Bề mặt nội dung chính
- **Subtle (`neutral.100`):** `#F5F4F1` — Nền phụ cho header bảng, segmented control, input phụ
- **Border Default (`neutral.200`):** `#E5E2DC` — Đường phân tách mảnh `1px`
- **Primary Ink (`neutral.900`):** `#161514` — Văn bản chính & nút hành động chủ đạo (`Primary Button`)
- **Secondary Text (`neutral.600`):** `#57534C` — Văn bản mô tả (tương phản `7.4:1` trên trắng)
- **Muted Text (`neutral.500`):** `#767168` — Metadata, timestamp (tương phản `4.8:1` trên trắng — đạt WCAG AA!)

### 1.2 Brand Accent — Burnished Terracotta
- **Default (`terracotta.600`):** `#A94624` (Light mode — tương phản `5.4:1` trên `#FFFFFF`)
- **Hover (`terracotta.700`):** `#8D381B`
- **Soft Surface (`terracotta.50`):** `#FDF4F0`
- **Dark Mode Accent (`terracotta.400`):** `#DC724E` (tương phản `6.6:1` trên `#161514`)
- **Tại sao chọn Terracotta thay vì Vàng ánh kim hay Tím neon?** Terracotta mang hơi thở thủ công, tự nhiên và hiện đại; phù hợp cả **Barber Shop**, **Hair Salon** lẫn **Nail / Spa / Skincare** trong tương lai, không bị lỗi mốt hay gây chói mắt.

### 1.3 Secondary Accent — Mineral Sage
- **Default (`sage.600`):** `#395C51` / Soft `#F2F6F4`
- Dùng tiết chế cho các tín hiệu tích cực mang tính thư giãn / sẵn sàng phục vụ (như chỉ báo khung giờ mở rộng hoặc các hạng mục Spa/Wellness sau này).

---

## 2. Bảng màu Semantic & Ánh xạ Trạng thái Booking

| Ngữ nghĩa | Light Text | Light Surface | Dark Text | Dark Surface | Áp dụng nghiệp vụ |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Success** | `#15803D` | `#F0FDF4` | `#4ADE80` | `rgba(74,222,128,0.12)` | `COMPLETED`, `PAID`, xác nhận tự động |
| **Info** | `#1D4ED8` | `#EFF6FF` | `#60A5FA` | `rgba(96,165,250,0.12)` | `CONFIRMED`, thông tin hệ thống |
| **Brand / Active** | `#A94624` | `#FDF4F0` | `#DC724E` | `rgba(220,114,78,0.14)` | `IN_PROGRESS`, lựa chọn đang active |
| **Warning** | `#B45309` | `#FFFBEB` | `#FBBF24` | `rgba(251,191,36,0.12)` | `PENDING`, chờ duyệt, `UNPAID` |
| **Error / Danger** | `#B91C1C` | `#FEF2F2` | `#F87171` | `rgba(248,113,113,0.12)` | `CANCELLED`, `REJECTED`, lỗi validation |
| **Neutral / Muted** | `#57534C` | `#F5F4F1` | `#A39E93` | `#1D1B19` | `NO_SHOW`, đã đóng, tạm ngưng |

---

## 3. Chính sách Light & Dark Mode

- **Customer Mobile (`apps/mobile`):** Ưu tiên tối ưu hoàn hảo **Light Theme** trong MVP (nền `#FAFAF9`, surface `#FFFFFF`) để ảnh dịch vụ, bảng giá và lịch hẹn đạt độ rõ tối đa dưới ánh sáng ngoài trời; toàn bộ màu đi qua semantic theme object để bật Dark Mode sạch sẽ ở giai đoạn sau.
- **Admin Web (`apps/admin`):** Hỗ trợ đầy đủ cả **Light Theme (mặc định)** và **Dark Theme (`#0E0D0C` / `#161514`)** qua biến CSS trong `@bookly/design-tokens/css` nhằm phục vụ quầy lễ tân tiệm hoạt động trong không gian ánh sáng dịu buổi tối.
- **Quy tắc tương phản bắt buộc:** Không bao giờ dùng màu đơn lẻ để phân biệt trạng thái — luôn đi kèm nhãn chữ hoặc biểu tượng rõ nghĩa.
