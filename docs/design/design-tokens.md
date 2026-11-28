# Bookly — Design Tokens Architecture

> **Package chia sẻ:** `packages/design-tokens` (`@bookly/design-tokens`)
> **Mục tiêu:** Một nguồn sự thật duy nhất (Single Source of Truth) cho toàn bộ quyết định thị giác giữa Mobile (`apps/mobile`) và Web Admin (`apps/admin`).

---

## 1. Kiến trúc 3 tầng Token

1. **Primitive Tokens (Giá trị gốc):** Bảng màu thô (`neutral.900`, `terracotta.600`, `sage.600`), thang khoảng cách (`4..64`), thang bo góc (`0..9999`), duration (`120..300ms`). Không dùng trực tiếp trên màn hình trừ trường hợp đặc biệt.
2. **Semantic Tokens (Ngữ nghĩa theo ngữ cảnh & Theme):** Ánh xạ vai trò (`bgCanvas`, `surface`, `textPrimary`, `textSecondary`, `borderDefault`, `accent`, `success`, `error`) tách biệt cho `lightColors` và `darkColors`.
3. **Platform Bindings (Chuyển đổi theo nền tảng):**
   - **Web (`apps/admin`):** Import `@bookly/design-tokens/css` (`css-variables.css`) và ánh xạ trực tiếp vào `@theme` của Tailwind CSS v4.
   - **Mobile (`apps/mobile`):** Import trực tiếp object TypeScript từ `@bookly/design-tokens` (`lightColors`, `spacing`, `radii`, `typography`, `shadows.native`, `motionDuration`).

> **Nguyên tắc quan trọng:** Chia sẻ **tokens & quyết định thiết kế**, **KHÔNG** ép chia sẻ component render giữa React Native và Web DOM.

---

## 2. Danh mục Token trong `packages/design-tokens/`

| File | Nội dung chính |
| :--- | :--- |
| [colors.ts](file:///Users/thannguyenthuthao/Workspace/apps/bookly/packages/design-tokens/src/colors.ts) | `primitiveColors`, `lightColors`, `darkColors`, interface `SemanticColorTheme` |
| [typography.ts](file:///Users/thannguyenthuthao/Workspace/apps/bookly/packages/design-tokens/src/typography.ts) | `fontFamilies` (web & native), `fontWeights` (4 mức), `typography` (13 bậc chữ có `tabularNums`) |
| [spacing.ts](file:///Users/thannguyenthuthao/Workspace/apps/bookly/packages/design-tokens/src/spacing.ts) | `spacing` (`4/8/12/16/20/24/32/40/48/64`), `componentDimensions`, `breakpoints` |
| [elevation.ts](file:///Users/thannguyenthuthao/Workspace/apps/bookly/packages/design-tokens/src/elevation.ts) | `radii`, `borderWidths`, `opacity`, `zIndex`, `shadows.web`, `shadows.native` |
| [motion.ts](file:///Users/thannguyenthuthao/Workspace/apps/bookly/packages/design-tokens/src/motion.ts) | `motionDuration`, `motionEasing` (cubic-bezier & restrained springs) |
| [css-variables.css](file:///Users/thannguyenthuthao/Workspace/apps/bookly/packages/design-tokens/src/css-variables.css) | CSS custom properties `:root` & `.dark` khớp 1:1 với `colors.ts` |

---

## 3. Thang khoảng cách & Bo góc chuẩn

### Spacing Rhythm (px / pt)
`0` · `4` · `8` · `12` · `16` · `20` · `24` · `32` · `40` · `48` · `64`

- Khoảng cách nội bộ micro (icon ↔ label): `4` hoặc `8`
- Padding input / button / chip: `8–12` dọc, `12–16` ngang
- Padding card / panel: `16` (Mobile), `20–24` (Admin Web)
- Khoảng cách giữa các section trên trang: `24` hoặc `32`
- Lề ngang màn hình Mobile: `16` (phone), `24` (tablet)

### Border Radius (Tiết chế, hiện đại)
| Token | Giá trị | Ứng dụng |
| :--- | :---: | :--- |
| `xs` | `4px` | Kbd shortcut, tag siêu nhỏ |
| `sm` | `6px` | Checkbox, tooltip, menu item nhỏ |
| `md` | `8px` | Button, Input, Select, Segmented tab, Time slot |
| `lg` | `12px` | Card, Panel, Table container, Modal nhỏ |
| `xl` | `16px` | Dialog lớn, Bottom sheet top corners, Featured card |
| `full` | `9999px` | Avatar tròn, Status dot, Pill filter |
