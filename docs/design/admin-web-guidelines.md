# Bookly — Admin Web Guidelines

> **Đối tượng sử dụng:** Business Owner, Branch Manager (tương lai), Staff Members & System Admin.
> **Ưu tiên hàng đầu:** Tốc độ vận hành, phân cấp thông tin sắc nét, giảm tải nhận thức khi làm việc nhiều giờ mỗi ngày.

---

## 1. Kiến trúc Tech Stack — Ghi chú kiểm tra tương thích (ADR cần xác nhận)

| Thành phần | Stack đã chốt cho `apps/admin` | Lý do |
| :--- | :--- | :--- |
| **Framework** | **React 19.3.0 + Vite 6** (SPA) | Admin là cổng vận hành nội bộ sau đăng nhập, không cần SSR/SEO; đồng bộ chính xác `react@19.3.0` với `apps/mobile` trong monorepo. |
| **Styling & Tokens** | **Tailwind CSS v4** + `@bookly/design-tokens/css` | Đồng bộ 100% Light/Dark token từ `packages/design-tokens`. |
| **UI Primitives** | **shadcn/ui** (`@radix-ui/react-dialog`, `react-switch`, `react-tabs`, `react-tooltip`, `react-dropdown-menu`) + `cva` | Accessible, keyboard-first, dễ mở rộng. |
| **Icons** | **Iconsax (`iconsax-reactjs`)** | Đồng bộ tuyệt đối với `iconsax-react-nativejs` trên Mobile. |
| **Motion / Charts / Toast** | `framer-motion` (`motion`), `recharts`, `sonner`, `cmdk` | Tương tác mượt tiết chế, biểu đồ thật, toast sạch & Command Palette `⌘K`. |

---

## 2. Cấu trúc Layout & Điều hướng theo Quyền (RBAC)

### 2.1 Application Shell (Cảm hứng Linear & Stripe)
- **Sidebar bên trái (`248px`, có thể thu gọn `68px`):** Nền sạch phân tách bằng hairline border `1px` (Light: `bgSubtle`, Dark: `surface`), trình chuyển đổi Business ở đầu, các nhóm điều hướng rõ ràng theo role:
  - *Vận hành:* Tổng quan (Dashboard), Lịch hẹn (Appointments & Staff Calendar View), Dịch vụ & Bảng giá (`branch_services`), Đội ngũ & Lịch làm việc (Staff & Schedules).
  - *Quản trị:* Chi nhánh & Giờ mở cửa (Branches), Thông báo (Notifications), Cài đặt (Settings).
  - *System Admin:* Quản trị Người dùng & Cửa hàng nền tảng.
- **Top Bar (`56px`):** Breadcrumb trang hiện tại, nút gọi **Command Palette (`⌘K`)**, nút đổi Light/Dark mode và chuông thông báo.
- **Main Content:** Độ rộng tối đa `1320px`, căn lề gọn, tiêu đề trang (`H1`) và nút hành động ngữ cảnh nằm cùng một hàng (`Page Header`).

### 2.2 Quy chuẩn Responsive theo Breakpoint

| Breakpoint | Kích thước | Sidebar | Grid / Bảng dữ liệu | Modal / Drawer |
| :--- | :---: | :--- | :--- | :--- |
| **Large Desktop** | `≥ 1440px` | Mở rộng `248px` | KPI 4 cột; Staff Calendar 3–4 cột; Table đầy đủ cột | Dialog max `480px`; Detail Sheet `460px` |
| **Laptop / Desktop** | `1024–1439px` | Mở rộng hoặc thu gọn `68px` | KPI 4 cột; Charts 7/5; Table cuộn ngang an toàn nếu hẹp | Giữ nguyên |
| **Tablet** | `768–1023px` | Slide-over drawer (mở qua Top Bar) | KPI 2 cột; Staff Calendar 2 cột; ẩn cột phụ ít quan trọng | Sheet rộng `420px` |
| **Mobile Browser** | `< 768px` | Slide-over drawer toàn chiều cao | KPI 1–2 cột; Bảng tự chuyển hoặc cuộn ngang có sticky cột mã lịch | Full-width bottom/side modal |

---

## 3. Quy chuẩn Bảng dữ liệu, Lịch & Form vận hành

- **Table Density:** Chiều cao dòng chuẩn `48–52px`; cột chữ căn trái, cột số tiền/số lượng căn phải kèm `tabular-nums`; tiêu đề cột viết gọn, dễ quét mắt.
- **State Machine Action Safety:** Mọi hành động mang tính phá hủy (`Từ chối`, `Hủy lịch`, `Khóa tài khoản`) bắt buộc mở **Confirmation Dialog** kèm trường lý do rõ ràng — tuyệt đối không dùng `window.alert` / `window.prompt`.
- **Biểu đồ trung thực (Recharts):** Chỉ vẽ biểu đồ từ dữ liệu thật do API `/analytics/overview` trả về; khi chưa có dữ liệu, hiển thị Empty State trung thực thay vì dữ liệu giả.
- **Khả năng dùng bàn phím:** Hỗ trợ `⌘K` mở tìm kiếm nhanh, `ESC` đóng Modal/Drawer, và focus ring rõ ràng trên mọi nút và ô nhập.
