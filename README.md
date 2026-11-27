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

> Hoàn thiện ở P9. Phạm vi: build & chạy trên emulator/thiết bị thật — **không** phát hành Google Play.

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
