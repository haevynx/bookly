# Bookly — Typography System

> **Trọng tâm:** Dễ đọc tuyệt đối với dấu tiếng Việt, phân cấp mạch lạc, không dùng kiểu chữ phô trương hay quá nhiều font weights.

---

## 1. Lựa chọn bộ chữ (Typeface Strategy)

| Nền tảng / Ngữ cảnh | Font chính | Lý do chọn |
| :--- | :--- | :--- |
| **Brand Wordmark, Customer Mobile & Web Headings** | **Be Vietnam Pro** | Thiết kế chuyên biệt cho tiếng Việt; dấu thanh cân đối ở mọi kích thước; nét hiện đại, thân thiện nhưng vẫn sắc sảo chuẩn sản phẩm thương mại |
| **Admin Web Body, Bảng dữ liệu & Số liệu** | **Inter** *(fallback: Be Vietnam Pro)* | Tối ưu độ rõ quang học ở cỡ `12–14px` cho bảng nhiều cột, lịch làm việc và biểu đồ; hỗ trợ `tnum` (tabular numerals) chuẩn xác |
| **Mã lịch hẹn (`BK-...`) / Technical IDs** | **JetBrains Mono** *(system monospace)* | Phân biệt rõ `0/O` và `1/I` khi lễ tân đọc mã đặt lịch |

### Kỷ luật trọng lượng chữ (Font Weights)
Chỉ sử dụng đúng **4 mức weight**:
- `400` Regular — Nội dung văn bản, mô tả, ô bảng dữ liệu
- `500` Medium — Nhãn phụ, điều hướng không active, caption
- `600` SemiBold — Tiêu đề nhóm (`H2–H4`), nút bấm, label form, tab active
- `700` Bold — `Display`, `H1`, số liệu KPI chính (`Numeric Lg`)

*(Không dùng `300 Light` vì khó đọc trên màn hình mật độ thấp; không lạm dụng `800–900 ExtraBold/Black` gây cảm giác thô.)*

---

## 2. Thang Typography chuẩn (`@bookly/design-tokens`)

| Token | Size | Line Height | Weight | Letter Spacing | Ghi chú sử dụng |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `display` | `32px` | `40px` | `700` | `-0.02em` | Hero Auth / Splash / Điểm nhấn số liệu lớn |
| `h1` | `24px` | `32px` | `700` | `-0.02em` | Tiêu đề trang (Page Title — 1 lần/màn hình) |
| `h2` | `20px` | `28px` | `600` | `-0.015em` | Tiêu đề khu vực lớn, tên cửa hàng ở Detail |
| `h3` | `17px` | `24px` | `600` | `-0.01em` | Tiêu đề Card, Section Header, Modal Title |
| `h4` | `15px` | `22px` | `600` | `-0.006em` | Tên dịch vụ, tên nhân viên, tiêu đề mục danh sách |
| `bodyLg` | `16px` | `24px` | `400` | `0` | Văn bản đọc chính trên Mobile |
| `body` | `14px` | `21px` | `400` | `0` | Văn bản mặc định Web Admin & nội dung thẻ |
| `bodySm` | `13px` | `19px` | `400` | `0` | Mô tả phụ, địa chỉ chi nhánh, dòng bảng gọn |
| `caption` | `12px` | `16px` | `500` | `+0.008em` | Thời gian, metadata, text trợ giúp form |
| `label` | `11px` | `16px` | `600` | `+0.055em` | Nhãn cột bảng (Uppercase), eyebrow nhỏ |
| `button` | `14px` | `20px` | `600` | `0` | Nhãn nút bấm chuẩn |
| `numericLg` | `24px` | `30px` | `700` | `-0.016em` | Giá trị KPI tổng doanh thu / tổng lịch (`tabular-nums`) |
| `numeric` | `15px` | `20px` | `600` | `0` | Giá dịch vụ, giờ slot, tổng tiền (`tabular-nums`) |

---

## 3. Quy tắc hiển thị trên thực tế

1. **Không dùng chữ nhỏ hơn `11px`** (và chữ body đọc thông thường tối thiểu `13px` trên Web, `14px` trên Mobile).
2. **Độ dài dòng tối ưu (Measure):** Văn bản mô tả không trải rộng quá `65–72` ký tự trên màn hình desktop/tablet.
3. **Bắt buộc `tabular-nums`** (`font-variant-numeric: tabular-nums` trên Web; `fontVariant: ['tabular-nums']` trên React Native) cho mọi giá tiền, giờ hẹn, đồng hồ và cột số trong bảng.
4. **Dấu tiếng Việt:** Không set `line-height < 1.25` trên chữ in hoa có dấu (VD: `ĐĂNG NHẬP`, `TỔNG QUAN`) để tránh bị cắt mất dấu mũ/dấu sắc.
