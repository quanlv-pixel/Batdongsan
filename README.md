# Batdongsan — Nền tảng Bất động sản & Hợp tác Nội bộ MLS

Hệ thống thông tin bất động sản (Mua bán & Cho thuê) xây dựng theo kiến trúc **Next.js App Router (BFF) + NestJS + PostgreSQL / Prisma**, hỗ trợ đa ngôn ngữ **Tiếng Việt (`/vi`) & Tiếng Anh (`/en`)**, phân quyền chặt chẽ theo vai trò (**RBAC**), quy trình kiểm duyệt tin đăng, chia sẻ nội bộ **MLS** (`VIEW` / `MANAGE`), quản lý yêu cầu tư vấn bảo vệ dữ liệu cá nhân và **Trợ lý AI Bất động sản**.

---

## 1. Kiến trúc & Công nghệ

```mermaid
flowchart LR
    Browser["Browser<br/>(Next.js UI)"] -->|"HTTPS + HttpOnly Cookie<br/>(batdongsan_session)"| BFF["Next.js BFF<br/>(/api/* Route Handlers)"]
    BFF -->|"Authorization: Bearer JWT<br/>(BACKEND_API_URL)"| API["NestJS Backend API<br/>(RBAC + ValidationPipe)"]
    API -->|"Prisma 7 (@prisma/adapter-pg)"| DB[("PostgreSQL 16")]
```

| Thành phần | Công nghệ chính | Ghi chú |
| :--- | :--- | :--- |
| **Frontend (`frontend/`)** | Next.js `16.4.6` (App Router, Turbopack), React `19.3.0`, TypeScript `5`, Tailwind CSS `4`, `next-intl` `4` | Kiến trúc BFF (`/api/*`) lưu JWT trong HttpOnly cookie `batdongsan_session`; kiểm thử với Vitest & Testing Library |
| **Backend (`backend/`)** | NestJS `12`, TypeScript, Prisma Client `7` (`@prisma/adapter-pg`), `@nestjs/jwt`, `bcryptjs`, `class-validator` | Global prefix `/api`, `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`); lint bằng `oxlint`, test bằng Vitest & Supertest |
| **Database (`database/`)** | PostgreSQL `16`, Prisma `7` (`prisma/schema.prisma`) | Partial unique indexes cho `mls_shares` và `request_assignments`, hỗ trợ multi-account cùng email, seed script idempotent |

---

## 2. Cấu trúc thư mục

```text
Batdongsan/
├── frontend/                 # Ứng dụng Next.js (App Router, i18n, BFF API routes, UI)
│   ├── src/
│   │   ├── app/[locale]/     # Các trang theo ngôn ngữ (/vi, /en)
│   │   ├── app/api/          # Next.js BFF Route Handlers (auth, listings, mls, admin, uploads, assistant)
│   │   ├── components/       # UI components (layout, home, search, detail, workspace, admin, assistant)
│   │   ├── i18n/             # Từ điển đa ngôn ngữ (vi, en) & cấu hình next-intl
│   │   ├── lib/              # api-client, i18n-errors, image-compress, formatters, server-config
│   │   └── __tests__/        # Unit, component & BFF route tests (Vitest)
│   └── .env.example
├── backend/                  # API server NestJS
│   ├── src/
│   │   ├── auth/             # Đăng ký, đăng nhập, JWT guard, Roles guard
│   │   ├── listings/         # Quản lý tin đăng, duyệt tin, lịch sử kiểm duyệt
│   │   ├── mls/              # Chia sẻ nội bộ MLS (grant, revoke, received, history, admin oversight)
│   │   ├── contact-requests/ # Yêu cầu tư vấn, phân công / chuyển giao / mở lại lead
│   │   ├── users/            # Quản trị người dùng, vai trò & trạng thái (Admin)
│   │   └── generated/prisma/ # Prisma Client sinh từ database/prisma/schema.prisma
│   └── .env.example
├── database/                 # Prisma schema, migrations & development seed
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts
│   └── .env.example
└── docs/                     # Tài liệu yêu cầu, developer guides & báo cáo tiến độ
    ├── 01-requirements.md
    ├── guides/
    └── reports/
```

---

## 3. Tính năng chính & Phân quyền (RBAC)

### Ma trận phân quyền theo vai trò

| Vai trò | Khả năng chính | Giới hạn bảo mật |
| :--- | :--- | :--- |
| **Khách (`GUEST`)** | Xem trang chủ, tìm kiếm/lọc BĐS đã duyệt (`APPROVED`), xem chi tiết tin, dùng Trợ lý AI | Không thấy `streetAddress`, `latitude`, `longitude`; không gửi được yêu cầu liên hệ hoặc gọi API cần đăng nhập (`401`) |
| **Người mua (`BUYER`)** | Toàn bộ quyền của Khách + gửi yêu cầu tư vấn (`POST /api/contact-requests` với `contactConsent: true`), xem yêu cầu đã gửi | Không tạo tin đăng, không vào `/quan-ly`, `/admin`, không truy cập MLS (`403`) |
| **Chủ nhà (`OWNER`)** | Tạo/sửa tin nháp (`DRAFT`) & tin bị từ chối (`REJECTED`), upload tối đa 12 ảnh/tin, gửi duyệt (`PENDING`), chia sẻ MLS cho `AGENT`, thu hồi chia sẻ, xem yêu cầu tư vấn cho tin của mình | Không vào kho tin MLS nhận được (`VIEW`/`MANAGE`), không thấy `buyerEmail`/`buyerPhone` của người mua, không truy cập `/admin` (`403`) |
| **Môi giới (`AGENT`)** | Toàn bộ quyền quản lý tin cá nhân tại `/quan-ly` + nhận & xử lý khách hàng được phân công (`NEW` → `IN_PROGRESS` → `COMPLETED`/`REJECTED`), xem **Kho tin MLS** được chia sẻ (`VIEW` hoặc `MANAGE`), chỉnh sửa tin `APPROVED` khi có quyền `MANAGE` | Không xem được `streetAddress`/tọa độ nếu chỉ có quyền MLS `VIEW`; không thể `PATCH` tin MLS quyền `VIEW` (`403`); không truy cập `/admin` (`403`) |
| **Quản trị viên (`ADMIN`)** | Truy cập `/admin`: kiểm duyệt tin đăng (`APPROVED`/`REJECTED` kèm lý do & lịch sử), phân công / chuyển giao / mở lại yêu cầu tư vấn + xem lịch sử phân công, quản lý người dùng & vai trò, giám sát & thu hồi chia sẻ MLS | Không hiển thị nút/mục `Quản lý` (`/quan-ly` tự chuyển hướng về `/admin`); bị chặn tạo yêu cầu tư vấn (`403`) và ẩn nút đặt lịch xem nhà |

### Điểm nhấn nghiệp vụ & bảo mật
- **Bảo vệ địa chỉ & dữ liệu cá nhân (PII):** `streetAddress`, `latitude`, `longitude` bị ẩn khỏi API công khai và tin MLS quyền `VIEW`. Chủ nhà xem yêu cầu tư vấn chỉ thấy thông tin đã ẩn email/SĐT người mua.
- **Vòng đời tin đăng:** `DRAFT` → `PENDING` → `APPROVED` hoặc `REJECTED` (kèm lý do bắt buộc) → `ARCHIVED`, mọi thao tác duyệt đều ghi vào `ModerationLog`.
- **Đăng ký & Đăng nhập linh hoạt:** Hỗ trợ chọn vai trò đăng ký (`BUYER`, `OWNER`, `AGENT` — không cho tự đăng ký `ADMIN`), đồng thời cho phép nhiều tài khoản dùng chung một email (có bộ chọn tài khoản khi đăng nhập).
- **Upload ảnh:** Hỗ trợ chọn nhiều ảnh từ thiết bị/mobile, chụp trực tiếp bằng camera, kéo thả và nén ảnh phía client (`POST /api/uploads`, `GET /api/uploads/[filename]`, tối đa 12 ảnh/tin, mỗi ảnh tối đa 10MB).
- **Trợ lý AI Bất động sản (`/api/assistant/chat`):** Trả lời dựa trên dữ liệu tin đăng thật từ backend (deterministic grounded replies mặc định), có thể bật diễn đạt tự nhiên qua `GEMINI_API_KEY` hoặc `OPENAI_API_KEY` ở phía server.

---

## 4. Các Route & API chính

### Frontend Pages (`/[locale]` với `locale` là `vi` hoặc `en`)
- `/[locale]` — Trang chủ & tìm kiếm nhanh
- `/[locale]/bat-dong-san` — Danh sách & bộ lọc tìm kiếm bất động sản
- `/[locale]/bat-dong-san/[id]` — Chi tiết bất động sản, lưu tin yêu thích & gửi yêu cầu tư vấn
- `/[locale]/tin-da-luu` — Danh sách bất động sản đã lưu của người dùng
- `/[locale]/quan-ly` — Bàn làm việc cho `OWNER` & `AGENT` (Tin đăng, Khách hàng, Kho tin MLS, Yêu cầu tư vấn)
- `/[locale]/admin` — Cổng Quản trị (`ADMIN`: Kiểm duyệt tin, Phân công yêu cầu, Người dùng, Giám sát MLS)
- `/[locale]/login`, `/[locale]/register` — Đăng nhập & Đăng ký

### Kiến trúc giao tiếp API (BFF-Only)

> **Lưu ý kiến trúc:** Trình duyệt **chỉ giao tiếp qua lớp Next.js BFF (`/api/*`)** sử dụng HttpOnly cookie `batdongsan_session` và không gọi trực tiếp đến NestJS Backend API.

| Module | Endpoint cốt lõi | Phân quyền yêu cầu | Mô tả ngắn |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | Public / Authenticated | Đăng ký, đăng nhập (hỗ trợ multi-account) & lấy hồ sơ hiện tại |
| **Listings** | `GET /api/listings`, `GET /api/listings/:id`, `POST /api/listings`, `PATCH /api/listings/:id`, `POST /api/listings/:id/submit` | Public (Read) / `OWNER`, `AGENT` (Write) / MLS `MANAGE` | Tìm kiếm tin `APPROVED` (hỗ trợ từ khóa `q`, lọc & sắp xếp `sort`), tạo/sửa nháp, gửi duyệt & đồng quản lý |
| **Saved Listings** | `GET /api/saved-listings`, `GET /api/saved-listings/ids`, `POST/DELETE /api/saved-listings/:listingId` | Authenticated (`BUYER`, `OWNER`, `AGENT`) | Lưu/bỏ lưu tin `APPROVED` yêu thích và đồng bộ danh sách đã lưu |
| **MLS** | `GET /api/mls/agents`, `POST /api/mls/shares`, `GET /api/mls/shares/received`, `POST /api/mls/shares/:id/revoke` | `OWNER`, `AGENT`, `ADMIN` (tùy thao tác) | Cấp/thu hồi quyền chia sẻ nội bộ (`VIEW` / `MANAGE`) & xem kho tin MLS nhận |
| **Contact Requests** | `POST /api/contact-requests`, `GET /api/contact-requests/assigned`, `GET /api/contact-requests/for-owned-listings`, `PATCH /api/contact-requests/:id/status` | `BUYER`, `OWNER`, `AGENT` | Gửi yêu cầu tư vấn (`contactConsent: true`), theo dõi lead & cập nhật tiến độ |
| **Uploads & AI (BFF)** | `POST /api/uploads`, `GET /api/uploads/[filename]`, `POST /api/assistant/chat` | `OWNER`, `AGENT`, `ADMIN` (Upload) / Public (AI) | Tải lên/phục vụ ảnh cục bộ (tối đa 12 ảnh/tin) & Trợ lý AI tìm BĐS |
| **Admin & Oversight** | Nhóm endpoint quản trị nội bộ (qua BFF `/api/admin/*`) | `ADMIN` only | Kiểm duyệt tin & lịch sử duyệt, phân công/chuyển giao/mở lại lead, quản trị người dùng & giám sát MLS |

---

## 5. Tổng quan các màn hình chính

| Màn hình | Đường dẫn | Vai trò sử dụng | Điểm nhấn trải nghiệm |
| :--- | :--- | :--- | :--- |
| **Trang chủ & Tìm kiếm** | `/[locale]`, `/[locale]/bat-dong-san` | Tất cả | Tìm kiếm từ khóa (`q`), lọc đa tiêu chí, sắp xếp (`newest`, `price_asc`, `price_desc`, `area_desc`), nút lưu tin & Trợ lý AI |
| **Chi tiết & Lưu tin** | `/[locale]/bat-dong-san/[id]`, `/[locale]/tin-da-luu` | Khách & Thành viên | Gallery lightbox, thông số chuẩn hóa, ẩn địa chỉ chi tiết bảo vệ riêng tư, lưu tin yêu thích & gửi yêu cầu tư vấn |
| **Kho tin hợp tác MLS** | `/[locale]/quan-ly` | `OWNER`, `AGENT` | Quản lý tin cá nhân, xử lý lead được phân công, phân quyền MLS `VIEW` (ẩn địa chỉ) / `MANAGE` (sửa tin đồng quản lý) |
| **Cổng quản trị Admin** | `/[locale]/admin` | `ADMIN` | Kiểm duyệt tin đăng (`ModerationLog`), phân công/chuyển giao/mở lại lead, quản lý người dùng & giám sát MLS |

---

## 6. Hướng dẫn cài đặt & Chạy cục bộ

### Yêu cầu môi trường
- **Node.js** `20+` (khuyến nghị `24`) và **npm**
- **PostgreSQL** `16`

### Bước 1: Cài đặt dependencies
Chạy tại từng thư mục con:

```bash
cd database && npm install
cd ../backend && npm install
cd ../frontend && npm install
```

### Bước 2: Cấu hình biến môi trường

Tạo các file `.env` từ `.env.example` tương ứng (tuyệt đối không commit file `.env` hay mật khẩu thật lên Git):

1. **`database/.env`** (từ `database/.env.example`):
   ```env
   DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/batdongsan?schema=public"
   SEED_DEMO_PASSWORD="CHANGE_ME_DEMO_PASSWORD"
   ```
2. **`backend/.env`** (từ `backend/.env.example`):
   ```env
   DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/batdongsan?schema=public
   PORT=3001
   CORS_ORIGIN=http://localhost:3000
   JWT_SECRET=CHANGE_ME_USE_A_LONG_RANDOM_STRING_HERE
   JWT_EXPIRES_IN=15m
   JWT_REFRESH_EXPIRES_IN=7d
   NODE_ENV=development
   ```
3. **`frontend/.env.local`** (từ `frontend/.env.example`):
   ```env
   # Biến server-only cho Next.js BFF & Server Components (không dùng tiền tố NEXT_PUBLIC_)
   BACKEND_API_URL=http://localhost:3001
   NEXT_PUBLIC_SITE_URL=
   PORT=3000
   GEMINI_API_KEY=
   OPENAI_API_KEY=
   ```

### Bước 3: Khởi tạo Database & Seed dữ liệu mẫu

```bash
cd database
npm run prisma:generate
npm run prisma:migrate:deploy
npm run prisma:seed
```

> **Lưu ý:** Script `seed.ts` sẽ từ chối chạy nếu `SEED_DEMO_PASSWORD` bị thiếu hoặc dùng giá trị placeholder yếu.

### Bước 4: Khởi chạy ứng dụng

Mở 2 terminal riêng biệt:

```bash
# Terminal 1 — Backend (http://localhost:3001)
cd backend
npm run start:dev
```

```bash
# Terminal 2 — Frontend (http://localhost:3000)
cd frontend
npm run dev
```

Truy cập `http://localhost:3000/vi` (hoặc `/en`).

### Tài khoản demo sau khi seed
Mật khẩu của toàn bộ tài khoản mẫu được lấy từ biến `SEED_DEMO_PASSWORD` trong `database/.env`:

| Email | Vai trò | Mục đích kiểm thử |
| :--- | :--- | :--- |
| `admin@example.test` | `ADMIN` | Cổng quản trị `/vi/admin` (duyệt tin, phân công lead, quản lý user & MLS) |
| `owner@example.test` | `OWNER` | Đăng tin, quản lý tin, chia sẻ MLS cho môi giới, xem yêu cầu tư vấn |
| `agent_a@example.test` | `AGENT` | Nhận phân công lead, xem kho tin MLS (`VIEW` & `MANAGE`) |
| `agent_b@example.test` | `AGENT` | Nhận phân công lead, chỉnh sửa tin MLS được cấp quyền `MANAGE` |
| `buyer@example.test` | `BUYER` | Tìm kiếm BĐS, gửi yêu cầu tư vấn |

---

## 7. Kiểm thử & Kiểm tra chất lượng mã nguồn

```bash
# Database
cd database
npm run prisma:validate

# Backend
cd backend
npm test          # Vitest unit & HTTP flow tests
npm run lint      # oxlint
npm run build     # NestJS build

# Frontend
cd frontend
npm test          # Vitest component, i18n & BFF route tests
npm run lint      # ESLint
npx tsc --noEmit  # TypeScript check
npm run build     # Next.js production build
```

---

## 8. Tài liệu kỹ thuật tham khảo

- Yêu cầu hệ thống: [`docs/01-requirements.md`](docs/01-requirements.md)
- Kiến trúc & triển khai: [`docs/guides/PHASE2F_SYSTEM_ARCHITECTURE_AND_DEPLOYMENT_GUIDE.md`](docs/guides/PHASE2F_SYSTEM_ARCHITECTURE_AND_DEPLOYMENT_GUIDE.md)
- Hướng dẫn từng phân hệ: [`docs/guides/`](docs/guides)
