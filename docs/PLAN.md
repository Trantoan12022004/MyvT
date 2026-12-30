# Kế Hoạch Phát Triển Chi Tiết — MyvT (Doraemon Food Diary)

Tài liệu này mô tả đầy đủ kiến trúc kỹ thuật, mô hình dữ liệu và lộ trình 5 giai đoạn để xây dựng ứng dụng **MyvT** dành cho **2 người dùng**, vận hành **100% miễn phí trọn đời**, siêu mượt và tải tức thì.

---

## 1. Mục tiêu sản phẩm & Nguyên tắc thiết kế

1. **Chạy đa nền tảng không tốn phí:**
   - **iOS:** Cài dạng **PWA** qua Safari (*Thêm vào màn hình chính*) — full-screen, có icon Doraemon, không cần Apple Developer (\$99/năm), không hết hạn 7 ngày.
   - **Android:** Đóng gói bằng **Capacitor** ra file `.apk` cài trực tiếp, hỗ trợ GPS & Share trực tiếp từ app TikTok.
2. **Vận hành 0 đồng trọn đời — Không ngủ đông:**
   - Sử dụng **All-in-One Cloudflare (Pages + Pages Functions + D1 SQLite)** — không yêu cầu thẻ tín dụng, không tự khóa (pause) khi ít truy cập, máy chủ Edge gần Việt Nam (HN, TP.HCM, Singapore).
3. **Mượt như Native & Load 0ms:**
   - **Local-First (IndexedDB / Dexie.js):** Mở app hiển thị ngay dữ liệu từ bộ nhớ máy (`0–5ms`), đồng bộ ngầm với Cloudflare D1 theo mô hình *Stale-While-Revalidate*.
   - **Optimistic UI:** Thao tác thêm quán, đổi trạng thái *Muốn đi → Đã ăn*, chấm điểm *Dorayaki* phản hồi ngay lập tức rồi đẩy lên server ngầm.
   - **Nén ảnh WebP ~40KB ở phía máy:** Ảnh chụp món ăn được nén về tối đa `640px` định dạng WebP trước khi lưu, giúp tải dưới `50ms` và 500MB D1 chứa được ~8.000 ảnh.
4. **Quy chuẩn mã nguồn sạch:**
   - **Không hardcode text:** 100% chuỗi hiển thị đưa vào `src/values/strings.ts`.
   - **Tái sử dụng component:** Xây dựng bộ base dùng chung trong `src/base/`.
   - **Bảo mật repo Public:** Không commit mã phòng (`MYVT_ROOM_KEY`) hay Database ID thật lên GitHub; cấu hình hoàn toàn qua biến môi trường Cloudflare Pages.

---

## 2. Cơ chế nghiệp vụ cốt lõi

### A. Xác thực 2 người dùng gọn nhẹ
- Lần đầu mở app, người dùng nhập **Mã phòng bí mật dùng chung** của 2 bạn và **tự gõ tên hiển thị của mình** (có thể chọn thêm avatar Doraemon / Nobita / Shizuka).
- Thông tin được lưu vào `localStorage` để các lần mở sau vào thẳng màn hình *Túi thần kỳ* mà không cần đăng nhập lại.
- Mọi request gọi `/api/spots` gửi kèm header `X-Room-Key` để Cloudflare Pages Function đối chiếu với `env.MYVT_ROOM_KEY`.

### B. Luồng Lưu siêu nhanh từ Link TikTok
1. Tự nhận diện link TikTok (`tiktok.com` / `vt.tiktok.com`) vừa copy trong clipboard khi mở app *(hoặc nhận từ Share Intent trên Android APK)*.
2. Gọi `/api/tiktok?url=...` trên Cloudflare Pages Function để giải mã redirect link rút gọn và gọi API công khai `tiktok.com/oembed`.
3. Tự động điền ảnh bìa (`thumbnail_url`), caption, kênh review (`author_name`), gợi ý tên quán/món và đoán nhóm món.
4. Gọi `/api/geocode?q=...` (OpenStreetMap Photon/Nominatim miễn phí) lấy tọa độ `(lat, lng)` — hoặc lấy GPS hiện tại / tách tọa độ từ link Google Maps.

### C. Cơ chế chọn ảnh 3 tầng (Image Fallback Cascade)
Đảm bảo mọi món ăn mới thêm không bao giờ bị trống ảnh:
1. **Tầng 1 (Ưu tiên cao nhất):** Ảnh thật do người dùng tự chụp/chọn từ máy (đã nén WebP).
2. **Tầng 2:** Ảnh bìa (`thumbnail_url`) trích xuất tự động từ video TikTok.
3. **Tầng 3 (Offline 100%):** Bộ 6 ảnh anime 2D theo nhóm món lưu trong `public/assets/doraemon/`:
   - `noodle` (Món nước) → `bun-bo-hue.png`
   - `drink` (Trà sữa / Cà phê) → `tra-sua.png`
   - `rice` (Cơm / Bánh mì / Đồ mặn) → `banh-mi-chao.png`
   - `hotpot` (Lẩu / Nướng) → `lau-ga-la-e.png`
   - `snack` (Ăn vặt / Chè / Tráng miệng) → `an-vat-che.png`
   - `other` (Món khác / Mặc định) → `default-doraemon.png`

### D. Thuật toán Random Món/Quán theo Bán kính (*Cánh cửa thần kỳ*)
- Tính khoảng cách đường chim bay (`km`) giữa tâm tìm kiếm (GPS hiện tại hoặc vị trí tự chọn) và từng quán bằng công thức **Haversine**.
- Lọc theo thứ tự: Bán kính (`1 / 2 / 3 / 5 / 10 km / Tất cả`) → Chế độ (`Món ăn` / `Quán ăn`) → Trạng thái (`Muốn đi` / `Đã ăn`) → Nhóm món → Tầm giá → Công tắc **Tránh lặp món đã ăn trong 7 ngày**.
- Hiển thị trước số lượng ứng viên khớp lọc (*"Tìm thấy 14 món trong bán kính 3 km"*); nếu `0`, gợi ý mở rộng bán kính 1 chạm.

---

## 3. Thiết kế Cơ sở dữ liệu (Cloudflare D1 — SQLite)

```sql
-- Bảng lưu danh sách quán ăn / địa điểm
CREATE TABLE IF NOT EXISTS spots (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT DEFAULT '',
  lat REAL,
  lng REAL,
  category TEXT NOT NULL DEFAULT 'other',
  status TEXT NOT NULL DEFAULT 'wishlist', -- 'wishlist' | 'visited'
  price_range TEXT DEFAULT '',
  tiktok_url TEXT DEFAULT '',
  tiktok_author TEXT DEFAULT '',
  tiktok_caption TEXT DEFAULT '',
  tiktok_thumbnail TEXT DEFAULT '',
  custom_photo TEXT DEFAULT '',
  overall_rating REAL DEFAULT 0,
  tags_json TEXT DEFAULT '[]',
  added_by TEXT DEFAULT '',
  last_eaten_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Bảng lưu chi tiết từng món ăn thuộc mỗi quán
CREATE TABLE IF NOT EXISTS dishes (
  id TEXT PRIMARY KEY,
  spot_id TEXT NOT NULL,
  name TEXT NOT NULL,
  price_vnd INTEGER,
  note TEXT DEFAULT '',
  rating REAL DEFAULT 0,
  tried INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (spot_id) REFERENCES spots(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_spots_updated ON spots(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_dishes_spot ON dishes(spot_id);
```

---

## 4. Lộ trình triển khai 5 Giai đoạn

### Phase 1 — Khởi tạo tài liệu & Tài nguyên *(Đã hoàn thành)*
- Cập nhật `README.md`, tạo `docs/PLAN.md`, `docs/SETUP.md`, `.gitignore`, `.env.example`, `wrangler.example.toml`.
- Tải và lưu cố định toàn bộ **13 ảnh anime 2D** từ Figma về `public/assets/doraemon/`.
- Đẩy lên repo GitHub `Trantoan12022004/MyvT`.

### Phase 2 — Core Frontend, `values/` & `base/`
- Khởi tạo Vite + React + TypeScript + TailwindCSS + `vite-plugin-pwa`.
- Tạo `src/values/strings.ts`, `src/values/categories.ts`, `src/values/theme.ts`.
- Xây dựng hệ thống base UI trong `src/base/` (`BaseScreenLayout`, `BaseCard`, `BaseButton`, `BaseChip`, `BaseModal`, `BottomTabBar`, `DorayakiRating`, `TikTokBadge`).
- Màn hình nhập **Mã phòng bí mật & tự gõ tên hiển thị** lần đầu.

### Phase 3 — Cloudflare API, D1 Schema & Local-First Sync
- Tạo `schema.sql` và các Cloudflare Pages Functions (`_middleware.ts`, `tiktok.ts`, `geocode.ts`, `spots.ts`, `spots/[id].ts`).
- Xây dựng `db.ts` (Dexie IndexedDB), `syncEngine.ts`, `imageFallback.ts`, `imageCompressor.ts`, `radiusRandomizer.ts`.
- Viết Unit Tests (Vitest) kiểm chứng Haversine, bộ lọc bán kính, chống lặp 7 ngày và cơ chế Fallback ảnh 3 tầng.

### Phase 4 — Xây dựng hoàn chỉnh 6 màn hình theo Figma
1. `HomeScreen` (*01 · Túi thần kỳ* — Clipboard TikTok banner, filter, khoảng cách `km`).
2. `AddTikTokModal` (*02 · Rút Túi thần kỳ* — dán link TikTok, auto-extract, gắn tọa độ, thêm nhiều món).
3. `RandomizerScreen` & `RandomResultModal` (*03 & 03b · Cánh cửa thần kỳ* — slider chuông vàng, mở cửa chúc mừng, chỉ đường 1 chạm).
4. `MapScreen` (*04 · Bản đồ Chong chóng tre* — Leaflet pastel, vòng tròn bán kính, avatar Doraemon).
5. `SpotDetailScreen` (*05 · Chi tiết quán & từng món ăn* — mở TikTok, check-in *Đã ăn*, chấm Dorayaki).
6. `DiaryScreen` (*Nhật ký Nobita* — thống kê 2 người, đổi tên/mã phòng, Backup/Restore JSON).

### Phase 5 — Đóng gói Android `.apk` & Deploy miễn phí
- Cấu hình Capacitor Android (`com.myvt.doraemonfood`), quyền GPS, icon Doraemon & Android Share Intent nhận link trực tiếp từ TikTok.
- Build file `.apk` bằng JDK 17 sẵn trên máy.
- Kiểm thử thực tế trên cả Android `.apk` và iOS Safari PWA.
