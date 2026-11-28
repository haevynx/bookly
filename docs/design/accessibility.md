# Bookly — Accessibility Guidelines

> **Tiêu chuẩn áp dụng:** Thực tiễn WCAG 2.1 Level AA cho cả Web Admin và Customer Mobile App. Không bao giờ đánh đổi khả năng sử dụng lấy vẻ bề ngoài.

---

## 1. Tương phản màu sắc & Nhận diện trạng thái

- **Văn bản thường (< 18px):** Tỷ lệ tương phản tối thiểu **4.5:1** trên cả Light Mode và Dark Mode (đã kiểm tra khi xây dựng `lightColors` và `darkColors` trong `@bookly/design-tokens`).
- **Thành phần giao diện & Icon mang nghĩa (viền input, icon nút, trạng thái active):** Tỷ lệ tương phản tối thiểu **3:1** so với nền liền kề.
- **Không dùng màu làm dấu hiệu duy nhất:** Mọi trạng thái lịch hẹn (`PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED`...), lỗi form và mục đang chọn đều có nhãn chữ hoặc icon đi kèm.

---

## 2. Kích thước vùng chạm & Khả năng điều hướng

### Mobile App (iOS & Android)
- Vùng chạm tối thiểu **`44×44pt`** (iOS) và **`48×48dp`** (Android). Nếu biểu tượng hiển thị nhỏ (`18–20px`), mở rộng vùng chạm bằng padding hoặc `hitSlop`.
- Gắn `accessibilityRole` (`button`, `tab`, `checkbox`, `alert`, `progressbar`), `accessibilityLabel` tiếng Việt rõ nghĩa và `accessibilityState` (`selected`, `disabled`, `checked`, `busy`) cho mọi điều khiển tương tác.
- Hỗ trợ giãn cỡ chữ hệ thống (Dynamic Type / Font Scaling): không khóa `height` cứng trên thẻ chứa chữ nhiều dòng; dùng `minHeight` và `flexWrap`.

### Admin Web (Keyboard & Screen Reader)
- Toàn bộ chức năng chính điều hướng được bằng bàn phím (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape`, `⌘K`).
- Focus ring luôn rõ ràng (`focus-visible:ring-2`) và không bị header cố định che khuất.
- Mọi Modal, Drawer và Command Menu dùng **Radix UI** để tự động có `role="dialog"`, `aria-modal="true"`, quản lý focus trap và trả focus về nút kích hoạt khi đóng.
- Nút chỉ có icon (đóng modal, đổi theme, mở menu) bắt buộc có `aria-label`.

---

## 3. Biểu mẫu & Trạng thái lỗi (Forms & Validation)

- Mọi trường nhập đều có `<label>` rõ ràng hiển thị thường trực (không chỉ dùng `placeholder` thay cho label).
- Thông báo lỗi hiển thị sát ngay bên dưới ô nhập kèm màu lỗi và mô tả cách sửa cụ thể.
- Cho phép trình quản lý mật khẩu (Password Manager) và thao tác dán (paste) trên màn hình Đăng nhập / Đăng ký (`autoComplete="email"`, `autoComplete="current-password"`).
- Thông báo trạng thái động (Toast, Error Banner) dùng `role="alert"` hoặc `aria-live="polite"`.
