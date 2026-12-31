# MyvT — Doraemon Food Diary 🐱🔔🍩

Ứng dụng lưu quán ăn & món ngon dành riêng cho **2 người dùng**, tối ưu cho thói quen **lưu quán siêu nhanh từ link TikTok** và **Random món ăn theo bán kính**, mang phong cách hoạt hình **Doraemon 2D**.

Chạy mượt dạng **Web App / PWA full-screen** trên cả **Android (Chrome → Cài đặt ứng dụng)** và **iOS (Safari → Thêm vào màn hình chính)** với chi phí **0 đồng trọn đời** (không cần thẻ tín dụng, không bị ngủ đông).

---

## Liên kết nhanh

- 🎨 **Thiết kế UI trên Figma (6 màn hình + 13 tài nguyên Anime 2D):** [Mở Figma MyvT](https://www.figma.com/design/Sunzv0N6MF3wa4HryynkTo)
- 🗺️ **Kế hoạch phát triển chi tiết (5 Phase & Kiến trúc):** [docs/PLAN.md](./docs/PLAN.md)
- 🚀 **Hướng dẫn khởi tạo & triển khai miễn phí từ A–Z:** [docs/SETUP.md](./docs/SETUP.md)

---

## Tính năng cốt lõi

| Tính năng | Chủ đề Doraemon | Điểm tối ưu |
| :--- | :--- | :--- |
| **Kho quán & món ăn** | **Túi thần kỳ (4D Pocket)** | Mở app load **0ms** từ bộ nhớ máy (IndexedDB), tự đồng bộ 2 điện thoại, chia tab *Muốn đi* & *Đã ăn*. |
| **Lưu nhanh từ TikTok** | **Rút Túi thần kỳ** | Dán hoặc chia sẻ link `vt.tiktok.com` → tự động lấy ảnh bìa video, caption, kênh review & định vị tọa độ. |
| **Random theo bán kính** | **Cánh cửa thần kỳ** | Chọn `Random Món ăn` hoặc `Random Quán ăn` trong bán kính `1–10 km`, lọc trạng thái/giá, tránh trùng món mới ăn 7 ngày, chỉ đường 1 chạm. |
| **Bản đồ ẩm thực** | **Chong chóng tre** | Bản đồ miễn phí (Leaflet), vẽ vòng tròn bán kính đứt nét, ghim màu *Muốn đi / Đã ăn* & avatar Doraemon ở tâm. |
| **Đánh giá chi tiết từng món** | **Bánh rán Dorayaki** | Ghi chú từng món trong quán kèm giá tiền, chấm 1–5 bánh rán Dorayaki & mở lại video TikTok gốc ngay tại quán. |
| **Xác thực 2 người** | **Mã phòng bí mật** | Không cần đăng ký tài khoản rườm rà — nhập 1 mã phòng dùng chung & tự gõ tên hiển thị lần đầu tiên. |

---

## Kiến trúc 0 đồng trọn đời (All-in-One Cloudflare)

```mermaid
flowchart LR
    Android["Android (.apk - Capacitor)"] --> Web["React + TS + Vite + PWA"]
    iOS["iOS (Safari PWA)"] --> Web
    Web --> IDB["IndexedDB (Load 0ms)"]
    Web <--> API["Cloudflare Pages Functions (/api/*)"]
    API <--> D1["Cloudflare D1 SQLite (500MB Free)"]
    API --> TikTok["TikTok oEmbed API"]
    API --> Geo["OpenStreetMap Geocoding"]
```

---

## Bộ tài nguyên Anime 2D (`public/assets/doraemon/`)

Toàn bộ 13 hình ảnh anime 2D đã được lưu cố định trong dự án và cache offline qua Service Worker:
- **7 biểu tượng & bảo bối:** `doraemon-mascot.png`, `anywhere-door.png`, `pocket-4d.png`, `take-copter.png`, `golden-bell.png`, `dorayaki.png`, `nobita-diary.png`
- **6 ảnh fallback theo nhóm món:** `bun-bo-hue.png` (Món nước), `tra-sua.png` (Đồ uống), `banh-mi-chao.png` (Cơm/Bánh mì), `lau-ga-la-e.png` (Lẩu/Nướng), `an-vat-che.png` (Ăn vặt/Chè), `default-doraemon.png` (Món khác)

---

## Trạng thái các giai đoạn

- [x] **Thiết kế Figma:** Hoàn tất 6 màn hình + Design System + 13 tài nguyên Anime 2D
- [x] **Phase 1:** Đẩy kế hoạch chi tiết, hướng dẫn khởi tạo & 13 ảnh Anime 2D lên GitHub
- [x] **Phase 2:** Khởi tạo Core Frontend (Vite + React + TS + Tailwind + PWA + `values/strings` + `base/`)
- [x] **Phase 3:** Triển khai Cloudflare Functions, D1 SQLite Schema & Local-First Sync Engine
- [x] **Phase 4:** Xây dựng hoàn chỉnh 6 màn hình theo thiết kế Figma
- [x] **Phase 5:** Đóng gói Android `.apk` (Capacitor) & sẵn sàng deploy Cloudflare Pages
