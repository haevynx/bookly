# Bookly — Component Guidelines & Iconography

> **Mục tiêu:** Định nghĩa đầy đủ giải phẫu (anatomy), biến thể (variants), kích thước (sizes), trạng thái (states) và hành vi tương tác cho bộ Core Components trên cả Mobile & Admin Web trước khi triển khai ở Stage 2.

---

## 1. Hệ thống Icon chuẩn — Iconsax + Native SF Symbols (iOS Tab Bar)

- **Thư viện chính thức đã duyệt:**
  - **Admin Web:** `iconsax-reactjs` (các variant `Linear` / `Outline` cho trạng thái thường, `Bold` / `Bulk` cho trạng thái active).
  - **Customer Mobile (Android & in-app UI):** `iconsax-react-nativejs` (dựa trên `react-native-svg`, đồng bộ 100% với Web Admin).
  - **iOS Native Tab Bar:** Sử dụng **SF Symbols gốc của hệ điều hành iOS** thông qua `react-native-bottom-tabs` (`UITabBarController` / `TabView`), đảm bảo hiển thị chuẩn xác và hòa hợp hoàn toàn với **iOS 26+ Liquid Glass**.
- **Lưu ý React 19:** Luôn bọc qua component `<AppIcon>` truyền tường minh `size` và `color` (không dựa vào `defaultProps` đã bị gỡ ở React 19).
- **Thang kích thước:** `xs: 14`, `sm: 16`, `md: 20`, `lg: 24`.
- **Nguyên tắc sử dụng:**
  - Tuyệt đối không dùng emoji thay icon giao diện; gỡ bỏ các bộ icon cũ thừa khi hoàn tất chuyển đổi.
  - Không chèn icon nếu nhãn chữ đơn giản đã rõ ràng hơn (đặc biệt trong bảng dữ liệu dày đặc của Admin).
  - Icon trang trí đi kèm chữ bắt buộc `aria-hidden="true"` (Web) hoặc `importantForAccessibility="no"` (Mobile).

---

## 2. Đặc tả Core Components (Stage 2 Blueprint)

### 2.1 Actions & Inputs

| Component | Variants | Sizes | States bắt buộc | Ghi chú Accessibility |
| :--- | :--- | :--- | :--- | :--- |
| **Button** | `primary` (Neutral 900), `accent` (Terracotta), `secondary` (Outline), `ghost`, `destructive` | `sm` (36), `md` (42), `lg` (48) | Default, Hover, Pressed, Focus, Loading (giữ nguyên độ rộng), Disabled | `aria-busy` khi loading; Mobile chạm ≥ 44–48pt |
| **Icon Button** | `secondary`, `ghost`, `subtle` | `sm` (36), `md` (40), `lg` (44) | Default, Hover, Pressed, Focus, Disabled | Bắt buộc `aria-label` / `accessibilityLabel` |
| **Input / Search Input** | `default`, `search` (icon kính lúp + nút xóa nhanh `X`) | `sm` (36), `md` (42), `lg` (48) | Default, Focus (`borderFocus` + ring), Error (viền đỏ + thông báo bên dưới), Disabled, ReadOnly | Liên kết `htmlFor`/`id` và `aria-describedby` lỗi |
| **Select / Checkbox / Radio / Switch** | Radix UI (Web) / Native Pressable (Mobile) | `sm`, `md` | Unchecked, Checked, Indeterminate, Focus, Disabled | Công bố đúng `role` và `checked` state |

### 2.2 Surfaces, Feedback & Navigation

| Component | Quy chuẩn thiết kế | Lưu ý chống AI Aesthetic |
| :--- | :--- | :--- |
| **Card / Section Panel** | Nền `surface`, viền `1px borderDefault`, radius `lg` (`12px`), shadow `none` hoặc `xs` | Không bọc từng dòng thông tin rời rạc thành card riêng; ưu tiên chia bằng divider `1px` bên trong 1 surface gọn gàng |
| **Badge / Booking Status** | Pill mềm (`soft` bg + text đậm ≥ 4.5:1) kèm chấm tròn nhỏ `6px` cho `BookingStatus` | Tối đa 1–2 badge trên một thẻ/dòng; không dùng badge cho text bình thường |
| **Avatar & Avatar Group** | Tròn (`full`), hiển thị ảnh thật (`object-cover`) hoặc 2 chữ cái đầu trên nền `bgSubtle` | Không dùng viền neon hay bóng sặc sỡ |
| **Dialog / Bottom Sheet** | Web dùng Radix Dialog / Sheet (`ESC` đóng, focus trap, scrim `overlayLight`); Mobile dùng Bottom Sheet / Modal tôn trọng Safe Area & Keyboard | Bắt buộc có tiêu đề rõ ràng và nút hủy hành động rõ nghĩa |
| **Toast / Snackbar** | Web dùng `sonner`; Mobile dùng non-blocking top/bottom banner | Tự đóng sau `3.5s`, có nút đóng thủ công, không che CTA chính |
| **Skeleton / Empty / Error / Loading** | Skeleton mô phỏng đúng cấu trúc nội dung thật; Empty có 1 câu giải thích + 1 CTA; Error có lý do cụ thể + nút "Thử lại" | Không để màn hình trắng hoặc chỉ có spinner giữa trang |

### 2.3 Domain-Specific Components (Bookly Core)

1. **Service Selector:** Danh sách dòng sạch có tên dịch vụ, thời lượng (`30 phút`), mô tả tối đa 2 dòng, giá `tabular-nums`, và ô chọn đa dịch vụ (1–5 dịch vụ) với bộ đếm giới hạn rõ ràng.
2. **Staff Selector:** Thẻ "Bất kỳ chuyên viên nào" tách rõ ở đầu danh sách, theo sau là từng chuyên viên kèm avatar, chức danh và **giá ước tính 3 tầng** (`staff_services → branch_services → services`).
3. **Date Picker & Time Slot Selector:** Thanh ngày cuộn ngang 14 ngày + phân nhóm Sáng / Chiều / Tối + lưới slot 3–4 cột sắc nét (`tabular-nums`), hiển thị số thợ trống khi chọn "Any Staff".
4. **Price Display & Rating:** Component chuẩn hóa hiển thị VND (`150.000đ`, có hỗ trợ gạch ngang giá gốc nếu chi nhánh ghi đè thấp hơn) và điểm đánh giá sao gọn gàng.
