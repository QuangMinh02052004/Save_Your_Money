# Sổ Tiết Kiệm

Ứng dụng quản lý chi tiêu & tiết kiệm cá nhân, giao diện tiếng Việt.
Một codebase chạy trên **web (Vercel)** và **Android (Capacitor)**.

| Lớp | Công nghệ |
|---|---|
| Frontend | Vite 8, React 18, TypeScript (strict), react-router v6, Tailwind v4, shadcn/ui (Radix), lucide-react |
| State / form | Zustand, TanStack Query, react-hook-form + zod |
| API | Hono trên Vercel Functions (Node runtime) — entry duy nhất `api/index.ts` |
| DB | Neon Postgres + Drizzle ORM (`@neondatabase/serverless` HTTP driver) |
| Auth | JWT access 15' + refresh 30 ngày xoay vòng (jose, bcryptjs) |
| Mobile | Capacitor 8 (chỉ Android) |
| Test | Vitest, Playwright |

## Yêu cầu

- Node ≥ 22, pnpm ≥ 10
- Tài khoản [Neon](https://neon.tech) và [Vercel](https://vercel.com)
- (Android) Android Studio + JDK 21 — dùng JBR đi kèm Android Studio, **không** dùng JDK 25

## Cài đặt local

```bash
pnpm install
cp .env.example .env        # rồi điền giá trị thật
pnpm db:migrate             # áp migration lên Neon
pnpm dev:api                # API: http://localhost:3000/api
pnpm dev                    # Web: http://localhost:5173 (proxy /api → :3000)
```

Mở http://localhost:5173 — trang Tổng quan hiển thị trạng thái API + DB.

### Tạo database Neon

1. Neon Console → **New Project** → region gần nhất (vd. `AWS Asia Pacific (Singapore)`), Postgres ≥ 16.
2. **Connection Details** → chọn *Pooled connection* → copy chuỗi vào `DATABASE_URL`.
3. (Khuyên dùng) tạo thêm branch `test` cho Playwright/E2E để không đụng dữ liệu thật.
4. Chạy `pnpm db:migrate`.

### Migration

```bash
# sửa src/server/schema.ts rồi:
pnpm db:generate --name <ten_thay_doi>   # sinh SQL vào drizzle/
pnpm db:migrate                          # áp lên DB theo DATABASE_URL
```

File SQL trong `drizzle/` được commit vào git; không sửa tay migration đã áp.

### Biến môi trường

| Biến | Nơi dùng | Ghi chú |
|---|---|---|
| `DATABASE_URL` | server | Chuỗi kết nối Neon (pooled) |
| `JWT_SECRET` / `JWT_REFRESH_SECRET` | server | ≥ 32 ký tự, hai giá trị khác nhau: `openssl rand -base64 48` |
| `VITE_APP_ORIGIN` | server (CORS) | Origin web, vd. `https://so-tiet-kiem.vercel.app` (nhiều origin: phân tách dấu phẩy) |
| `VITE_API_BASE_URL` | client | Web: `/api`. Android: `https://<app>.vercel.app/api` (đặt trong `.env.android`) |
| `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY` | server | FCM HTTP v1 (service account) — dùng từ P10. Thay cho `FCM_SERVER_KEY` vì Legacy API đã bị Google tắt |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | server | Web Push cho iPhone / trình duyệt. Tạo bằng `node scripts/gen-vapid.mjs` (đổi khoá = mọi máy phải bật lại thông báo) |
| `VAPID_SUBJECT` | server | Tuỳ chọn, `https://…` hoặc `mailto:…` (mặc định URL app) |
| `CRON_SECRET` | server + GitHub secret | ≥ 16 ký tự, bảo vệ `/api/cron/daily-reminder` |

CORS luôn cho phép thêm `https://localhost` (Capacitor Android, `androidScheme: "https"`) và `http://localhost`; khi không phải production cho phép cả `http://localhost:5173`.

## Deploy Vercel

```bash
pnpm dlx vercel login
pnpm dlx vercel link          # tạo/chọn project
```

Vercel → Project → **Settings → Environment Variables**: thêm `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `VITE_APP_ORIGIN`, `VITE_API_BASE_URL=/api` (Production + Preview).

```bash
pnpm dlx vercel               # preview
pnpm dlx vercel --prod        # production
```

Kiểm tra: `https://<app>.vercel.app/api/health?db=1` → `{"ok":true,"db":"up",...}`.

`vercel.json` cấu hình: build `pnpm build:web` → `dist/`; mọi `/api/*` rewrite về function `api/index.ts` (Hono `basePath('/api')`); route còn lại fallback `index.html` cho SPA.

> Vì sao chỉ có `api/index.ts`? Vercel biến **mỗi file** trong `api/` thành một function riêng. Routes, repository… nằm ở `src/server/` và chỉ được import từ `api/index.ts`.

## Android (Capacitor)

Phạm vi: build & cài trên emulator/điện thoại thật (APK). **Không** phát hành Google Play.

- appId: `com.quangminh.sotietkiem` · Capacitor 8 · minSdk 24 · target/compileSdk 36
- Webview chạy ở origin `https://localhost`, gọi API production qua `VITE_API_BASE_URL` (CORS đã cho phép).

### Chuẩn bị (một lần)

```bash
# JDK 21 — Gradle 8.14 KHÔNG chạy được trên JDK 25, Capacitor 8 cần Java 21
brew install openjdk@21
export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home   # thêm vào ~/.zshrc

# Android SDK: Android Studio (khuyên dùng) hoặc `brew install --cask android-commandlinetools`
# SDK Platform 36 + Build-Tools 35 sẽ được Gradle tự tải lần build đầu.

cp .env.android.example .env.android     # VITE_API_BASE_URL=https://<app>.vercel.app/api
```

Thư mục `android/` đã được tạo sẵn bằng `npx cap add android` và commit trong repo — **không** cần chạy lại.

### Mỗi lần build

```bash
pnpm build:android && npx cap sync android    # build web (mode android) + copy vào android/
pnpm android:apk                              # = lệnh trên + ./gradlew assembleDebug
# → android/app/build/outputs/apk/debug/app-debug.apk
```

### Cài lên điện thoại / emulator

```bash
# Điện thoại: bật Tuỳ chọn nhà phát triển → Gỡ lỗi USB, cắm cáp
adb devices
adb install -r android/app/build/outputs/apk/debug/app-debug.apk

# Hoặc chạy thẳng (chọn thiết bị/emulator)
npx cap run android

# Hoặc mở Android Studio → Run ▶
pnpm cap:open:android
```

Emulator: Android Studio → **Device Manager** → tạo Pixel (API 34+). Gỡ lỗi webview: mở `chrome://inspect` trên Chrome máy tính khi app debug đang chạy.

**Kiểm tra sau khi cài:** đăng ký/đăng nhập → thêm giao dịch → mở Cài đặt → Xuất CSV (mở bảng chia sẻ) → nút Back phần cứng đóng sheet/lùi trang.

### APK release đã ký (cài tay, không qua Play)

```bash
keytool -genkey -v -keystore android/sotietkiem-release.jks -alias sotietkiem \
  -keyalg RSA -keysize 2048 -validity 10000
cat > android/keystore.properties <<'EOF'
storeFile=sotietkiem-release.jks
storePassword=<mật khẩu>
keyAlias=sotietkiem
keyPassword=<mật khẩu>
EOF
pnpm android:release    # → android/app/build/outputs/apk/release/app-release.apk
```

`*.jks` và `keystore.properties` đã nằm trong `.gitignore` — giữ bản sao an toàn, mất keystore thì không cập nhật đè được bản đã cài.

## Thông báo

| Loại | Android | iPhone / web (đã bật thông báo) |
|---|---|---|
| Nhắc ghi chi tiêu mỗi tối (giờ trong Cài đặt) | Local notification lặp hằng ngày (`@capacitor/local-notifications`) — chạy cả khi offline, còn sau khi khởi động lại máy | Web Push từ server lúc giờ nhắc nếu hôm nay chưa ghi giao dịch (chưa bật: banner trên Tổng quan) |
| Cảnh báo ngân sách 80% / 100% | Push FCM từ server ngay khi giao dịch làm vượt ngưỡng (mỗi ngưỡng 1 lần/tháng) | Web Push, cùng lúc với FCM + toast sau khi lưu |

### Web Push (iPhone, trình duyệt)

- iPhone cần iOS 16.4+ và **mở app từ biểu tượng ngoài Màn hình chính** (Safari/Chrome → Chia sẻ → Thêm vào MH chính); trong tab trình duyệt iOS không có thông báo. Bật ở **Cài đặt → Thông báo trên điện thoại này** → Gửi thử.
- Server tự mã hoá (RFC 8291 aes128gcm, Web Crypto) + ký VAPID (RFC 8292, `jose`) — không dùng thư viện `web-push`. Test khớp từng byte với ví dụ của RFC.
- `public/sw.js` chỉ nhận push + mở đúng màn hình khi bấm (không cache). Subscription hỏng (404/410) tự bị xoá; đăng xuất gỡ thiết bị khỏi tài khoản.
- Nhắc hằng tối: Vercel Hobby chỉ cho cron 1 lần/ngày nên `.github/workflows/daily-reminder.yml` gọi `POST /api/cron/daily-reminder` mỗi ~10 phút (secret `CRON_SECRET`). Server chỉ gửi cho người đã tới giờ nhắc (trễ tối đa 3 giờ), 1 lần/ngày (`settings.reminded_on`). GitHub tạm dừng lịch chạy nếu repo không có commit nào trong 60 ngày — vào tab Actions bấm bật lại.

### Bật push FCM (Android)

App vẫn chạy bình thường khi chưa cấu hình — chỉ không có push cảnh báo ngân sách.

1. [Firebase Console](https://console.firebase.google.com) → tạo project → **Add app → Android**, package `com.quangminh.sotietkiem`.
2. Tải `google-services.json` → đặt vào `android/app/google-services.json` (đã gitignore).
3. `.env.android`: `VITE_FCM_ENABLED=true` (nếu bật mà thiếu file JSON, app sẽ crash khi đăng ký push).
4. Firebase → Project settings → **Service accounts → Generate new private key** → lấy 3 giá trị đặt lên Vercel (Production):
   ```bash
   pnpm dlx vercel env add FCM_PROJECT_ID production      # project_id
   pnpm dlx vercel env add FCM_CLIENT_EMAIL production    # client_email
   pnpm dlx vercel env add FCM_PRIVATE_KEY production     # private_key (giữ nguyên các \n)
   ```
   Dùng FCM **HTTP v1** — `FCM_SERVER_KEY` (Legacy API) đã bị Google tắt nên không dùng.
5. Deploy lại Vercel, build lại APK (`pnpm android:apk`), mở app → cho phép thông báo → **Cài đặt → Gửi thử**.

Server ký JWT service account bằng `jose` để lấy OAuth token (cache 1 giờ). Token thiết bị hết hạn sẽ tự bị xoá; mỗi thiết bị chỉ gắn với 1 tài khoản (đăng nhập tài khoản khác trên cùng máy sẽ gỡ token khỏi tài khoản cũ); đăng xuất gỡ token và huỷ lịch nhắc.

### Lỗi thường gặp

| Lỗi | Cách xử lý |
|---|---|
| `Unsupported class file major version 69` | Gradle đang chạy bằng JDK 25 → đặt `JAVA_HOME` về JDK 21 |
| `invalid source release: 21` | Đang dùng JDK 17 → JDK 21 |
| App mở nhưng báo "Không kết nối được máy chủ" | Kiểm tra `.env.android` rồi build lại; API Vercel phải chạy (`/api/health`) |
| `SDK location not found` | Tạo `android/local.properties` với `sdk.dir=/Users/<bạn>/Library/Android/sdk` |

## Scripts

| Script | Mô tả |
|---|---|
| `pnpm dev` / `pnpm dev:api` | Web dev server / API dev server (Hono trên Node) |
| `pnpm build:web` | Typecheck + build `dist/` cho Vercel |
| `pnpm build:android` | Build `dist/` với `.env.android` (`vite --mode android`) |
| `pnpm cap:sync` / `pnpm cap:open:android` | Đồng bộ web → Android / mở Android Studio |
| `pnpm tsc --noEmit` · `pnpm lint` · `pnpm test` | Kiểm tra bắt buộc sau mỗi phase |
| `pnpm test:e2e` | Playwright (cần `npx playwright install chromium` lần đầu) |
| `pnpm db:generate` · `pnpm db:migrate` · `pnpm db:studio` | Drizzle |

## Cấu trúc

```
api/index.ts            Entry Vercel Function (Hono)
drizzle/                Migration SQL
src/app/                Root React, router, layout (bottom tab < 768px, sidebar ≥ 768px)
src/features/*          Màn hình theo tính năng
src/components/ui       shadcn
src/components/common   Component dùng chung (empty/error state, …)
src/lib                 api-client, auth storage, format, i18n, zod schemas dùng chung
src/server              CHỈ server: db, schema, routes, repositories, middleware, services
scripts/                dev-api, fix-shadcn
tests/                  Vitest · e2e/  Playwright
```

### Quy ước

- Frontend **không** import `src/server/**` hay thư viện DB (ESLint chặn).
- Code server dùng import tương đối có đuôi `.js` (Vercel Node chạy ESM, không resolve alias `@/`).
- Chuỗi giao diện đặt trong `src/lib/i18n/vi.ts`.
- Sau `shadcn add …` chạy `./scripts/fix-shadcn.sh` — CLI shadcn bản mới sinh `import { cn } from "cn"` (package bên thứ ba), script trỏ lại về `@/lib/utils`.
