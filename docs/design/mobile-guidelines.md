# Bookly — Mobile App Guidelines (React Native CLI)

> **Nền tảng:** Bare React Native `0.88.1` + React `19.3.0` + TypeScript + New Architecture (Fabric/TurboModules) — **KHÔNG dùng Expo**.

---

## 1. Cấu trúc điều hướng & Giao diện nền tảng (iOS 26+ Liquid Glass & Android)

### Bottom Tab Bar — Quyết định đã duyệt
- **Trên iOS:** Dùng **Native Bottom Tab Bar mặc định của iOS** (`react-native-bottom-tabs` + `@bottom-tabs/react-navigation`) kết hợp **SF Symbols gốc** (`sparkles`, `magnifyingglass`, `calendar`, `bell.fill`, `person.crop.circle`). Trên **iOS 26 trở đi**, thanh tab tự động kích hoạt hiệu ứng **Liquid Glass** nguyên bản của Apple.
- **Trên Android:** Dùng custom Bottom Tab Bar (`@react-navigation/bottom-tabs`) thiết kế đồng điệu về tỷ lệ, cảm giác nổi và 5 mục tương ứng bằng bộ icon **Iconsax (`iconsax-react-nativejs`)**.
- **5 Tab chuẩn Customer App:**
  1. **Khám phá (Home):** Địa điểm hiện tại, thanh tìm kiếm nhanh, gợi ý dịch vụ, cửa hàng nổi bật & gần bạn.
  2. **Tìm kiếm (Explore):** Bộ lọc nâng cao theo từ khóa, quận/huyện, danh mục (Barber / Hair Salon / tương lai Nail & Spa).
  3. **Lịch hẹn (Appointments):** Phân tách rõ "Sắp tới" và "Lịch sử", truy cập nhanh chi tiết, đổi giờ và hủy lịch.
  4. **Thông báo (Notifications):** Hiển thị trực tiếp trên Tab Bar kèm badge `unreadCount` giúp khách theo dõi xác nhận/nhắc lịch tức thì.
  5. **Tài khoản (Profile):** Hồ sơ cá nhân, đổi mật khẩu, quản lý thiết bị đăng nhập và trợ giúp.

### iOS 26+ Liquid Glass UI Surfaces (`@callstack/liquid-glass`)
- Mọi bề mặt nổi trên nội dung (floating back button, thanh tìm kiếm nổi, sticky bottom bar, glass pill trên ảnh bìa) đi qua component thống nhất `<GlassSurface>`:
  - Khi `isLiquidGlassSupported === true` (iOS 26+): render `LiquidGlassView` gốc của Apple (`effect="regular" | "clear"`, `interactive`).
  - Khi chạy trên Android hoặc iOS < 26: fallback sạch sang bề mặt bán trong suốt tinh tế từ `@bookly/design-tokens`, tuyệt đối không vỡ giao diện.

### Quy chuẩn màn hình & Luồng người dùng (Stage 3 Order)
1. **Authentication:** Splash (session bootstrap từ Keychain) → Login / Register (đặt lịch được ở chế độ Guest và chỉ yêu cầu đăng nhập ở bước xác nhận cuối cùng!).
2. **Home & Discovery:** Ảnh bìa tỷ lệ `16:10`, ít chữ, rõ giá/chi nhánh/xác nhận tức thì.
3. **Business & Branch Detail:** Ảnh bìa đầu trang, chính sách hủy minh bạch, danh sách dịch vụ theo `branch_services`, dải chuyên viên, giờ mở cửa và **thanh CTA cố định đáy màn hình** ("Đặt lịch ngay").
4. **Booking Flow (3 bước rõ ràng):** Thanh tiến trình `1. Dịch vụ → 2. Chuyên viên → 3. Ngày & Giờ` → Màn hình tóm tắt xác nhận (`Idempotency-Key` + xử lý mượt `409 BOOKING_SLOT_UNAVAILABLE`) → Màn hình đặt lịch thành công.
5. **Appointment Management:** Chi tiết lịch hẹn (giá snapshot), lịch sử trạng thái, đổi lịch nguyên tử, hủy lịch có kiểm tra hạn chót.
6. **Profile & Settings:** Sửa hồ sơ, đổi mật khẩu, đăng xuất 1/mọi thiết bị.

---

## 2. Kiểm tra tương thích Thư viện với React Native `0.88.1` (New Architecture)

Kết quả kiểm tra kỹ thuật thực tế (Mục 14 Master Prompt):

| Nhu cầu | Thư viện đã chốt (Stage 2) | Tương thích RN 0.88.1 + Fabric | Quyết định & Lý do |
| :--- | :--- | :---: | :--- |
| **Icons** | `iconsax-react-nativejs` (in-app & Android) + **SF Symbols** (iOS Native Tab Bar) | **100% tương thích** | Đồng bộ họ Iconsax với Web Admin; giữ trải nghiệm chuẩn Apple trên iOS Tab Bar. |
| **Native Tab Bar & Liquid Glass** | `react-native-bottom-tabs` + `@bottom-tabs/react-navigation` + `@callstack/liquid-glass` | **Native New Arch (Xcode 26+)** | Mang lại `UITabBarController` + Liquid Glass thật trên iOS 26+ với fallback an toàn cho iOS < 26 & Android. |
| **Styling & Tokens** | Typed `StyleSheet` + `@bookly/design-tokens` | **100% ổn định** | Chia sẻ 100% token từ `packages/design-tokens`, zero runtime overhead. |
| **Motion & Gestures** | `react-native-reanimated` (4.x) + `react-native-worklets` + `react-native-gesture-handler` | **New Architecture Native** | Chạy toàn bộ spring/gesture 60–120fps trên UI thread qua worklets; kiểm chứng trực tiếp bằng build iOS & Android ở Stage 2. |
| **Fonts (Be Vietnam Pro)** | Bundle `.ttf` (`Regular/Medium/SemiBold/Bold`) vào `apps/mobile/assets/fonts` + `react-native.config.js` | **100% tương thích** | Hiển thị dấu tiếng Việt đồng nhất trên cả iOS và Android, không phụ thuộc mạng. |

---

## 3. Chi tiết UX thực tế trên thiết bị di động

- **Safe Areas:** Mọi header, tab bar và sticky footer CTA phải dùng `SafeAreaView` / `useSafeAreaInsets()` để không bị che bởi notch, Dynamic Island hoặc thanh gesture đáy.
- **Touch Target:** Tối thiểu `44×44pt` trên iOS và `48×48dp` trên Android; dùng `hitSlop={8}` cho nút đóng/icon nhỏ.
- **Keyboard Handling:** Dùng `KeyboardAvoidingView` (`padding` trên iOS) + `keyboardShouldPersistTaps="handled"` trên mọi form Login/Register/Profile/BookingNote.
- **Pull-to-Refresh & Error Recovery:** Mọi danh sách (`Home`, `Search`, `Appointments`, `Notifications`) hỗ trợ `RefreshControl` và `ErrorBanner` có nút thử lại.
- **Khác biệt iOS / Android:** Tách rõ độ cao Tab Bar (`84pt` iOS vs `64dp` Android), sử dụng `elevation` trên Android thay vì shadow iOS và kiểm tra mật độ chữ trên màn hình nhỏ `375px`.
