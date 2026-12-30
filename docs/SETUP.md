# Hướng Dẫn Khởi Tạo & Triển Khai Miễn Phí — MyvT

Hướng dẫn từng bước để chạy **MyvT** trên máy cá nhân, triển khai **0 đồng trọn đời** lên **Cloudflare Pages + D1**, cài lên **iPhone (iOS PWA)** và build file **`.apk` cho Android**.

---

## 1. Yêu cầu môi trường trên máy Windows

Kiểm tra nhanh trong PowerShell:

```powershell
node -v   # Khuyên dùng Node.js 20+ (máy hiện tại: v24.18.0)
npm -v    # npm 10+ (máy hiện tại: 11.16.0)
git --version
```

> **Lưu ý khi build file `.apk` Android (Phase 5):**
> Cần **JDK 17** (hoặc JDK 21) và **Android SDK**. Trên máy hiện tại đã cài sẵn:
> - `ANDROID_HOME`: `C:\Users\Trant\AppData\Local\Android\Sdk`
> - `JDK 17`: `C:\Program Files\Eclipse Adoptium\jdk-17.0.19.10-hotspot`

---

## 2. Clone & Cấu hình biến môi trường Local

```powershell
git clone https://github.com/Trantoan12022004/MyvT.git
cd MyvT
```

Tạo file cấu hình bí mật dùng ở local (file này đã nằm trong `.gitignore`, **không bao giờ bị đẩy lên GitHub Public**):

```powershell
Copy-Item .env.example .dev.vars
Copy-Item wrangler.example.toml wrangler.toml
```

Mở `.dev.vars` và đặt mã phòng bí mật riêng của 2 bạn:

```ini
MYVT_ROOM_KEY=ma-bi-mat-cua-2-ban-2026
```

---

## 3. Tạo tài khoản & Database Cloudflare Miễn phí (0 đồng, không cần thẻ tín dụng)

1. Truy cập https://dash.cloudflare.com/sign-up và đăng ký tài khoản miễn phí (không cần nhập thẻ Visa).
2. Đăng nhập Wrangler trên máy (sau khi hoàn thành Phase 2 & `npm install`):
   ```powershell
   npx wrangler login
   ```
3. Tạo cơ sở dữ liệu **Cloudflare D1 (SQLite miễn phí 500MB)**:
   ```powershell
   npx wrangler d1 create myvt-db
   ```
4. Copy giá trị `database_id` vừa được in ra và dán vào file `wrangler.toml` của bạn (tại dòng `database_id = "..."`).
5. Khởi tạo bảng dữ liệu (sau khi Phase 3 tạo xong `schema.sql`):
   ```powershell
   # Khởi tạo cho môi trường local
   npx wrangler d1 execute myvt-db --local --file=./schema.sql

   # Khởi tạo cho môi trường cloud (Production)
   npx wrangler d1 execute myvt-db --remote --file=./schema.sql
   ```

---

## 4. Triển khai tự động lên Cloudflare Pages (Cho iOS & Web)

1. Vào **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
2. Chọn repository **`Trantoan12022004/MyvT`**, nhánh **`main`**.
3. Điền cấu hình build:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Vào mục **Settings → Functions → D1 database bindings** → bấm **Add binding**:
   - **Variable name:** `DB`
   - **D1 database:** chọn `myvt-db`
5. Vào mục **Settings → Variables and Secrets** → thêm biến bí mật:
   - **Variable name:** `MYVT_ROOM_KEY`
   - **Value:** mã phòng bí mật của 2 bạn (bật nút **Encrypt**)
6. Bấm **Save and Deploy** → Bạn sẽ nhận được đường link dạng `https://myvt.pages.dev` (miễn phí HTTPS trọn đời, mỗi lần push GitHub tự động cập nhật!).

---

## 5. Cách cài đặt lên 2 điện thoại

### Trên iPhone (iOS — Miễn phí 100%, không hết hạn 7 ngày)
1. Mở trình duyệt **Safari** trên iPhone và truy cập link `https://myvt.pages.dev` của bạn.
2. Bấm nút **Chia sẻ (Share)** ở thanh dưới cùng.
3. Chọn **Thêm vào màn hình chính (Add to Home Screen)** → bấm **Thêm**.
4. Mở icon **MyvT (Doraemon)** ngoài màn hình chính → nhập **Mã phòng bí mật** và **tự gõ tên hiển thị của bạn** → xong!

### Trên Android (Cài trực tiếp file `.apk` — Phase 5)
1. Build web & đồng bộ sang Android Capacitor:
   ```powershell
   npm run build
   npx cap sync android
   ```
2. Build file `.apk` bằng JDK 17 sẵn có trên máy:
   ```powershell
   $env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-17.0.19.10-hotspot"
   Set-Location android
   .\gradlew assembleDebug
   ```
3. File `.apk` xuất ra tại: `android\app\build\outputs\apk\debug\app-debug.apk`.
4. Copy file `.apk` sang điện thoại Android để cài đặt (hoặc cắm cáp USB chạy `adb install -r android\app\build\outputs\apk\debug\app-debug.apk`).

---

## 6. Mẹo bảo mật cho Repo Public

- Tuyệt đối **không** đưa `MYVT_ROOM_KEY` hoặc `wrangler.toml` (có chứa `database_id` thật) lên GitHub.
- Luôn kiểm tra `git status` trước khi commit để đảm bảo `.dev.vars`, `.env`, và `wrangler.toml` đang được `.gitignore` ẩn đi.
