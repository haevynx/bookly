# Bookly — Motion Guidelines

> **Triết lý chuyển động:** Chuyển động tồn tại để phản hồi thao tác, định hướng không gian và tạo cảm giác mượt mà tự nhiên — **không bao giờ để khoe kỹ thuật hay làm chậm người dùng**.

---

## 1. Thang thời gian & Đường cong (Motion Tokens)

Định nghĩa tập trung tại [packages/design-tokens/src/motion.ts](file:///Users/thannguyenthuthao/Workspace/apps/bookly/packages/design-tokens/src/motion.ts):

| Token | Thời lượng | Easing / Physics | Ứng dụng chuẩn |
| :--- | :---: | :--- | :--- |
| `micro` | `120ms` | `cubic-bezier(0.22, 1, 0.36, 1)` | Button press/hover, checkbox/switch toggle, focus ring |
| `standard` | `200ms` | `cubic-bezier(0.22, 1, 0.36, 1)` | Dropdown, tooltip, tab indicator, modal entrance, toast |
| `transition` | `280ms` | `cubic-bezier(0.22, 1, 0.36, 1)` | Chuyển trang nhẹ, mở Slide-Over Sheet, Bottom Sheet |
| `exit` | `150ms` | `cubic-bezier(0.4, 0, 1, 1)` | Đóng dialog/sheet/toast (thoát luôn nhanh hơn vào) |

---

## 2. Quy chuẩn theo Nền tảng

### Web Admin (`framer-motion` / CSS Transitions)
- Bọc root bằng `<MotionConfig reducedMotion="user">`.
- **Chỉ animate các thuộc tính GPU-composited** (`transform`, `opacity`) — tránh animate `width`, `height`, `top`, `left` gây reflow.
- Danh mục hiệu ứng được phép dùng:
  - Active indicator trên sidebar / filter tabs (`layoutId` với `springTight`, không nảy).
  - Dialog fade + scale nhẹ (`0.97 → 1`) và Slide-Over Sheet trượt ngang (`x: 100% → 0`).
  - Page transition mờ nhẹ (`opacity: 0 → 1`, `y: 6px → 0`, `180ms`).
  - Toast slide-in (`sonner`) và chart bar/donut entrance ngắn khi tải lần đầu.

### Customer Mobile (React Native)
- Chạy chuyển động trên UI thread (`useNativeDriver: true` với RN `Animated`, hoặc worklets nếu dùng Reanimated v4 sau khi xác minh tương thích RN 0.88.1).
- Phản hồi chạm nút & thẻ (`scale: 0.98`, `100–120ms`) không làm xê dịch các phần tử xung quanh.
- Chuyển màn hình tuân thủ cảm giác native (`slide_from_right` cho luồng đi sâu, `slide_from_bottom` cho Auth modal).
- Skeleton shimmer dùng vòng lặp opacity nhẹ (`0.45 ↔ 0.85`), không nhấp nháy gắt.

---

## 3. Những điều bị cấm (Motion Anti-Patterns)

- Không dùng bounce/overshoot mạnh trên bảng dữ liệu, form hoặc nút hành động.
- Không dùng parallax kéo dài hay chuyển động lặp liên tục trên màn hình chính.
- Không chặn tương tác người dùng trong lúc chạy entrance animation.
- **Reduced Motion:** Khi OS bật `prefers-reduced-motion` (Web) hoặc `AccessibilityInfo.isReduceMotionEnabled()` (Mobile), lập tức bỏ qua dịch chuyển `translateY/scale` và chỉ giữ chuyển đổi tức thì hoặc fade tối giản.
