# Bookly — Brand Guidelines

> **Định vị thương hiệu:** *Refined Everyday Grooming & Beauty Booking*

---

## 1. Tính cách thương hiệu (Brand Personality)

Bookly khởi đầu với **Barber Shop** và **Hair Salon**, đồng thời kiến trúc nhận diện phải sẵn sàng mở rộng tự nhiên sang **Nail Salon, Spa, Massage và Skincare** mà không cần rebrand.

| Trục tính cách | Bookly hướng tới | Tránh rơi vào |
| :--- | :--- | :--- |
| **Tông cảm xúc** | Ấm áp, chỉn chu, hiện đại, đáng tin cậy | Quá nam tính (đen-vàng đặc thù barber) hoặc quá nữ tính (hồng-tím pastel rập khuôn) |
| **Độ sang trọng** | Tinh tế, có gu (như Aesop / Airbnb / Stripe) | Phô trương, rườm rà, nặng tính trang trí |
| **Giọng văn (Tone of Voice)** | Ngắn gọn, trực diện, lịch sự, minh bạch | Dài dòng, sáo rỗng, quá suồng sã hoặc cứng nhắc hành chính |

---

## 2. Nhận diện thị giác (Visual Identity)

### 2.1 Wordmark & App Emblem (Chuẩn Apple HIG)
- **Wordmark:** `Bookly` — đặt bằng **Be Vietnam Pro Bold (`700`)**, tracking `-0.03em`, viết thường có chữ hoa đầu (Title Case), không kéo giãn hay thêm hiệu ứng bóng chữ.
- **App Emblem (`bookly-logo.svg` — Precision Crest):** Tuân thủ Apple Human Interface Guidelines (không đặt chữ cái đơn điệu hay biểu tượng ngôi sao AI bên trong app icon). Biểu tượng sử dụng khung Apple squircle đa lớp trên nền **Obsidian (`#181614`)** kết hợp ánh xạ đồng ấm, gồm:
  1. **Vòng cung gương/đồng hồ hở (`Warm Ivory`):** gợi nhắc chiếc gương salon, mặt đồng hồ thời gian và khung giờ trống sẵn sàng đặt lịch.
  2. **Hai cánh cắt vát góc 90° (10:15 & 1:30 — `Pearl Ivory` + `Terracotta Copper Glass`):** vừa mang hình thái lưỡi kéo tinh xảo, vừa là kim đồng hồ hẹn giờ, đồng thời tạo thành dấu xác nhận (`✓`) vươn qua khe hở vòng cung.
  3. **Trục xoay tâm (`Machined Pivot Jewel`):** điểm chốt tinh cơ khí lấy cảm hứng từ đồng hồ Thụy Sĩ và trục kéo thợ tóc chuyên nghiệp.

### 2.2 Hướng nhiếp ảnh & Tài sản hình ảnh (Imagery Direction)
- **Ánh sáng:** Tự nhiên hoặc ánh sáng studio ấm, độ tương phản trung bình, tránh ảnh lọc màu quá đà hoặc ảnh stock gượng gạo.
- **Chủ đề:**
  - *Barber Shop:* Không gian ghế cắt, ánh gỗ/da, chi tiết đường kéo & kiểu fade sắc nét.
  - *Hair Salon:* Không gian gương thoáng sáng, quy trình tạo kiểu/chăm sóc tóc tự nhiên.
  - *Tương lai (Nail / Spa / Skincare):* Bề mặt gốm, vải lanh, tông đất và ánh sáng dịu — hài hòa tuyệt đối với cặp màu **Warm Stone + Terracotta + Mineral Sage**.
- **Tỷ lệ khung hình chuẩn hóa:**
  - Thẻ khám phá ngang (Discovery Card): `16:10` (`aspectRatio: 1.6`)
  - Hero chi tiết cửa hàng (Detail Cover): `16:9` hoặc chiều cao cố định `220–248px` có scrim mờ nhẹ phía dưới khi có nút điều hướng
  - Ảnh đại diện nhân viên (Staff Avatar): `1:1` hình tròn (`full`) hoặc bo nhẹ (`12px`), ưu tiên ảnh thật; fallback bằng chữ cái đầu trên nền `bgSubtle` với chữ `textPrimary`
- **Quy tắc kỹ thuật ảnh:** Không dùng URL ảnh bên thứ ba thiếu ổn định cho production; các asset cốt lõi phải được quản lý qua media/CDN của hệ thống hoặc bundle nội bộ cho môi trường dev.

---

## 3. Quy chuẩn giọng văn giao diện (UX Writing — Tiếng Việt)

- **Nút hành động (CTA):** Dùng động từ rõ kết quả (`Đặt lịch ngay`, `Xác nhận lịch hẹn`, `Lưu thay đổi`) thay vì nhãn chung chung (`OK`, `Gửi`, `Tiếp`).
- **Thông báo lỗi:** Luôn nêu rõ **chuyện gì vừa xảy ra + người dùng nên làm gì tiếp theo** (VD: *"Khung giờ 10:00 vừa có người đặt. Chọn khung giờ trống khác bên dưới."*).
- **Trạng thái rỗng (Empty State):** Ngắn gọn, khích lệ hành động thực tế (VD: *"Chưa có lịch hẹn sắp tới — Khám phá tiệm gần bạn để đặt chỗ."*).
- **Hiển thị tiền tệ & thời gian:**
  - Tiền VND: `150.000đ` (dấu chấm phân cách hàng nghìn, không khoảng trắng thừa trước `đ`, dùng `tabular-nums`).
  - Thời lượng: `30 phút`, `1 giờ 15 phút`.
  - Giờ hẹn: định dạng 24h `09:30 – 10:15`.
