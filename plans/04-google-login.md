# Plan 04 — Google Login, Public Landing, và Authenticated App Split

> Mục tiêu của plan này là cập nhật chiến lược tích hợp auth theo đúng structure hiện tại của MindPool: landing marketing public ở `/`, app cần đăng nhập ở `/app`, và dữ liệu chuyển từ global sang user-scoped.
> Tài liệu này chỉ mô tả kế hoạch triển khai. Không bao gồm code implementation.

---

## 1. Tổng quan

- Tách MindPool thành 2 bề mặt rõ ràng:
  - `Public marketing landing` tại `/`
  - `Authenticated app` tại `/app`
- Thêm Google Login với `Popup + httpOnly Redis session cookie` là flow chính, `Redirect OAuth` là fallback.
- Chuyển `Conversation`, `Pool`, `Settings` sang `user-scoped`; built-in agents vẫn shared/global.
- Reset dữ liệu cũ thay vì migrate.
- Giữ kiến trúc SPA hiện tại dựa trên store/navigation, không refactor sang React Router trong đợt này.
- Thư viện: `google-auth-library` (backend), `@react-oauth/google` (frontend).
- CSRF được bảo vệ qua `SameSite=Lax` cookie — không cần CSRF token riêng.
- Hỗ trợ concurrent sessions (một user đăng nhập trên nhiều thiết bị).

---

## 2. Phân tích hiện trạng codebase

### 2.1 apps/web

- `App.tsx` hiện đang render app shell theo kiểu single-shell và mount dữ liệu chính ngay từ đầu.
- `Sidebar` đang là một phần cố định của trải nghiệm hiện tại, không có tách biệt giữa public shell và authenticated shell.
- `WelcomeScreen` hiện là màn hình welcome trong app, chưa phải landing marketing đúng nghĩa.
- Navigation đang được điều khiển bởi `appStore` (`zustand`), không dùng React Router.
- `useConversations`, `usePools`, `useMeeting`, `useSSE` hiện có logic phù hợp với app đang public, cần được auth-gate trước khi gọi.
- `settingsStore` đang dùng `zustand/persist` với localStorage blob `mindpool-settings` — có nguy cơ leak state giữa user.
- `SettingsScreen` đang hiện profile giả hardcoded ("Đông Trần", "dong@mindpool.ai") và chưa là profile thật từ auth provider.
- `api.ts` hiện dùng `fetch()` không có `credentials: 'include'` — cookie sẽ không được gửi nếu cross-origin.
- Vite proxy (`vite.config.ts`) đã có rule proxy `/api` → `http://localhost:3001` — đảm bảo same-origin cho local dev, cookie tự động gửi.

### 2.2 apps/server

- Server chưa có auth module, chưa có `User` model, chưa có session layer.
- `Settings` hiện đang vận hành theo `userId: 'default'`.
- `Conversation`, `Pool`, `Settings` chưa phân tách ownership theo user.
- SSE stream đang được mở theo `poolId`, nhưng chưa có ownership check.
- CORS đã có `credentials: true` nhưng chưa có cookie-parser hay session mechanism.

### 2.3 e2e

- E2E hiện có mix giữa mock API và test với server thật.
- Nhiều test đang giả định route chính là `/chat/*` và `/meeting/*`.
- Các mocked tests sẽ cần thêm mock `/api/auth/config` và `/api/auth/session`.
- Các authenticated E2E không nên phụ thuộc vào Google login thực tế; cần test-only auth entrypoint để giữ test ổn định trong local/CI.

### 2.4 Tác động sản phẩm

- Nếu không tách landing và app shell, login sẽ dễ bị chen vào UX hiện tại một cách nửa public nửa private.
- Nếu không đổi namespace sang `/app`, việc route guard, deep-link restore, và marketing surface sẽ khó sạch sẽ.
- Nếu không đổi `settingsStore` và query bootstrap, anonymous user sẽ gặp `401`, stale cache, hoặc cross-user leakage.

---

## 3. Hướng sản phẩm và cấu trúc route

### 3.1 Bề mặt public

- `/` render một marketing landing mới cho MindPool.
- Landing mới phải:
  - Giải thích MindPool là gì
  - Nêu use case và giá trị sản phẩm
  - Có visual preview hoặc screenshot
  - Có CTA chính `Đăng nhập với Google`
- Landing không được render `Sidebar` hoặc app shell hiện tại.

### 3.2 Bề mặt authenticated app

- `/app`
- `/app/chat/new`
- `/app/chat/:id`
- `/app/meeting/:id`
- `/app/history`
- `/app/settings`

### 3.3 Tương thích route cũ

- `/chat/new` redirect sang `/app/chat/new`
- `/chat/:id` redirect sang `/app/chat/:id`
- `/meeting/:id` redirect sang `/app/meeting/:id`

### 3.4 Tách layout

- Landing sử dụng public layout riêng, ưu tiên product storytelling và conversion.
- App routes tiếp tục dùng authenticated shell với `Sidebar + main content`.

### 3.5 Điều hướng sau login

- Sau login thành công:
  - Mặc định vào `/app`
  - Nếu có `pendingReturnTo`, restore đúng route protected trước đó

---

## 4. Auth và Ownership Model

### 4.1 Shared contracts

Thêm shared auth contracts trong `packages/shared/src/types/auth.ts`:
- `AuthUser` — thông tin user (id, email, name, avatarUrl)
- `AuthSessionStatus` — `{ status: 'authenticated' | 'anonymous', user?: AuthUser }`
- `AuthConfig` — `{ enabled: boolean, googleClientId?: string }`

Cập nhật ownership trong shared package:
- Thêm `userId` vào type `Conversation`
- Thêm `userId` vào type `Pool`
- Thêm `userId` vào type `Settings`

### 4.2 User model

Thêm `User` model trong server với:
- `googleSub` — Google subject ID (stable identifier)
- `email`
- `name`
- `avatarUrl`
- `authProvider: 'google'`
- `lastLoginAt`
- timestamps (`createdAt`, `updatedAt`)

### 4.3 Indexes

- `User.googleSub` unique
- `User.email` unique
- `Conversation(userId, updatedAt)` — compound index cho list query
- `Pool(userId, updatedAt)` — compound index cho list query
- `Pool(userId, status)` — compound index cho filter
- `Settings.userId` unique

### 4.4 Quy tắc ownership

- Mọi list/get/update/create path phải filter theo `req.user.id`.
- Cross-user access trả `404`, không trả `403` (tránh tiết lộ tài nguyên tồn tại).
- SSE stream phải verify `pool.userId === req.user.id` trước khi mở stream.
- Conversation-to-pool linking phải verify cả `conversation` và `pool` đều thuộc cùng authenticated user.
- Built-in agents vẫn là dữ liệu shared/global.

**Ownership filtering layer:**
- Filter userId ở **route layer** (pass `req.user.id` vào service methods), không filter ở service layer. Lý do: giữ service layer testable without Express context.
- `pool.service.ts`: các method `createPool`, `listPools`, `getPool` cần nhận thêm parameter `userId` và filter theo đó.
- `conversations.ts` route: `Conversation.find(filter)` cần thêm `{ userId: req.user.id }` vào filter.
- `settings.ts` route: thay `userId: 'default'` bằng `req.user.id`.
- `conversations.ts` route `PATCH /:id/link-meeting`: phải verify cả `conversation.userId === req.user.id` lẫn `Pool.findById(meetingId).userId === req.user.id` trước khi link. Hiện tại (line 360) chỉ check conversation exists, không check ownership của cả hai phía.

**Quy tắc CREATE operations (QUAN TRỌNG):**
- Tất cả CREATE endpoints PHẢI set `userId: req.user.id` trên document mới. Cụ thể:
  - `Conversation.create()` trong `conversations.ts` — hiện chỉ có `title`, `sub`, `messages`. Cần thêm `userId: req.user.id`.
  - `Pool.create()` trong `pool.service.ts` (qua `createPool`) — hiện chỉ có `title`, `topic`, `agents`, v.v. Cần thêm `userId` parameter và truyền vào `Pool.create()`.
  - `Settings` — khi tạo settings mặc định cho user mới lần đầu access, phải set `userId: req.user.id` thay vì `'default'`.
- Không chỉ filter reads, mà writes cũng phải gắn ownership ngay từ đầu.

**Cập nhật `mapPoolDocToShared` (pool.service.ts):**
- Function `mapPoolDocToShared` (line 6-41) map từng field thủ công — khi thêm `userId` vào Pool model, PHẢI cập nhật function này để include `userId` trong response. Nếu không, field sẽ bị silently drop khỏi API response.

**Worker process (internal):**
- `queue/worker.ts` và `mindx.service.ts` tạo messages, cập nhật pool state trực tiếp qua Mongoose models — **không qua Express routes**. Do đó worker tự nhiên bypass auth middleware. Đây là behavior đúng vì worker là internal process, không phải user-facing API.
- Không cần thay đổi worker để thêm auth. Worker chỉ cần đảm bảo poolId hợp lệ (đã có).

### 4.5 Xử lý conflict Google user

- **Thứ tự lookup**: Tìm user theo `googleSub` trước. Không dùng `email` làm primary lookup.
- **Email thay đổi**: Nếu Google trả về email khác nhưng cùng `googleSub`, cập nhật `email` trên User document.
- **Duplicate email, khác googleSub**: Reject với HTTP 409 Conflict và thông báo "Email này đã được đăng ký bởi tài khoản Google khác".
- **Index strategy**: `googleSub` là unique index chính. `email` là unique index phụ — khi email conflict xảy ra, trả 409 với thông báo cụ thể.

### 4.6 Chiến lược xóa tài khoản

Khi user chọn "Xóa tài khoản" trong Settings:
1. Hiện confirmation dialog với tên user và email (xem spec dialog tại 6.9A).
2. Nếu user đang trong active meeting (pool `status === 'active'`), cảnh báo trước.
3. Sau confirm: server cascade xóa theo **thứ tự chính xác** sau (tránh orphaned data):
   0. **Set Redis key `user:deleting:{userId}` với TTL 5 phút** — worker PHẢI check key này trước khi process job cho pool, skip nếu user đang bị xóa. Mục đích: ngăn race condition khi worker tạo messages mới giữa lúc cascade delete.
   1. Tìm tất cả Pool IDs thuộc userId.
   2. Đặt các active pools về `status: 'completed'` (ngừng meeting loop worker).
   3. Xóa `Message` where `poolId` in user's pool IDs.
   4. Xóa `Pool` where `userId`.
   5. Xóa `Conversation` where `userId`.
   6. Xóa `Settings` where `userId`.
   7. Xóa `User` document.
   8. Clear **tất cả** Redis sessions của userId (scan `session:*`, kiểm tra `userId` match, xóa).
   9. Clear Redis key `user:deleting:{userId}`.
   10. Clear cookie trên response.
4. Redirect về landing `/`.

**Lưu ý cascade:** Xóa Message TRƯỚC Pool vì Message reference poolId — nếu xóa Pool trước sẽ mất reference để tìm Messages. `MeetingLog` và `LLMLog` (observability data) KHÔNG xóa theo user — giữ lại cho audit trail.

**Race condition protection:** Step 0 (set deleting flag) ngăn worker tạo orphaned messages. Worker check: `if (await redis.exists('user:deleting:' + pool.userId)) return;` trước khi generate agent response. Flag có TTL 5 phút để tự cleanup nếu cascade fail giữa chừng.

**Lưu ý thêm về zombie recovery:** `recoverZombiePools()` trong `worker.ts` query pools có `status: 'active'`. Vì cascade delete (step 2) đặt active pools về `'completed'` trước khi xóa Pool document, zombie recovery sẽ không re-enqueue pool đang bị xóa. Behavior đúng, không cần thêm check trong `recoverZombiePools()`.

**SSE connection cleanup:** Nếu user đang có active SSE connection khi xóa account, connection vẫn mở tạm thời. Khi heartbeat/reconnect xảy ra, session đã bị clear nên auth check fail → rơi vào flow 6.8A (session expired banner). Không cần force-close SSE từ server side.

Endpoint: `DELETE /api/auth/account` (protected, cần auth).
Hard delete, không soft delete trong đợt này.

---

## 5. Server Auth, Session, và Protected APIs

### 5.1 Auth module

Thêm auth module trong `apps/server/src/auth/` gồm:
- Google token verification
- Redis-backed session service
- Auth middleware
- Redirect OAuth state handling
- Cookie/session helpers
- Auth route validation schemas (Zod)

### 5.2 Session strategy

**Cơ chế session:**
- Session dùng opaque session ID, không phải JWT.
- Session lưu trong Redis.
- Không lưu Google token hay JWT trong browser localStorage.

**Session data schema trong Redis:**
```
Key:   session:{sessionId}
Value: JSON { userId, email, name, avatarUrl, createdAt }
TTL:   AUTH_SESSION_TTL_DAYS * 86400 giây (mặc định 7 ngày = 604800 giây)
```

**Session ID format:** `crypto.randomBytes(32).toString('hex')` — 64 ký tự hex, đủ entropy chống brute force.

**TTL strategy:** Fixed TTL. Mỗi lần tạo session mới sẽ có TTL mới. Không dùng sliding window để tránh phức tạp và security risk (session sống vĩnh viễn nếu user active liên tục). Khi session hết hạn, user phải login lại.

**Concurrent sessions:** Cho phép. Mỗi login tạo session ID mới, không invalidate session cũ. Một user có thể có nhiều session trên nhiều thiết bị.

**Reverse index cho session lookup:**
Khi tạo session, ngoài key `session:{sessionId}`, cũng lưu vào reverse index:
- `Key: user:sessions:{userId}` (Redis Set) — thêm sessionId vào set với `SADD`.
- TTL: không cần set TTL riêng trên set — entry stale (session đã hết hạn) sẽ harmless vì lookup lúc xóa account sẽ skip key không tồn tại.

Khi xóa account (4.6 step 8): dùng `SMEMBERS user:sessions:{userId}` → xóa từng `session:{sessionId}` → xóa `user:sessions:{userId}` set. O(N_sessions_of_user) thay vì scan O(N_all_keys).

Khi logout đơn lẻ: `SREM user:sessions:{userId} {sessionId}` sau khi xóa `session:{sessionId}`.

### 5.2A Cấu hình cookie chi tiết

| Attribute | Development | Production |
|-----------|-------------|------------|
| `Name` | `mp_sid` (từ `AUTH_COOKIE_NAME`) | `mp_sid` |
| `httpOnly` | `true` | `true` |
| `Secure` | `false` | `true` |
| `SameSite` | `Lax` | `Lax` |
| `Path` | `/` | `/` |
| `Domain` | không set (tự động) | không set (tự động) |
| `maxAge` | `AUTH_SESSION_TTL_DAYS * 86400 * 1000` ms | tương tự |

**Ghi chú:** `Path=/` đảm bảo cookie được gửi cho tất cả request bao gồm `/api/*`, `/api/stream/*` (SSE). `SameSite=Lax` đảm bảo cookie được gửi cho same-origin requests và top-level GET navigations.

### 5.2B Vị trí auth middleware trong Express pipeline

Thứ tự middleware trong `index.ts`:

```
1. trust proxy
2. CORS (credentials: true)
3. express.json()
4. cookie-parser()                    ← MỚI
5. Global rate limiter (/api)
6. Health check routes (/health, /api/health)   ← DI CHUYỂN LÊN, trước auth
7. Auth rate limiters (xem 5.8)       ← MỚI
8. Auth routes mount (/api/auth)      ← MỚI, PUBLIC
9. Auth middleware                    ← MỚI, inject req.user hoặc trả 401 (dùng ApiError.unauthorized())
10. Protected routes mount (/api/conversations, /api/pool, /api/pools, /api/settings, /api/stream)
11. Error handler
```

Auth middleware PHẢI nằm SAU rate limiter và SAU auth routes, nhưng TRƯỚC protected routes. Dependency mới: `cookie-parser` package.

**Kiến trúc mounting strategy:**

Tách `routes/index.ts` thành 2 router rõ ràng:

```typescript
// routes/index.ts — SAU auth refactor
import { Router } from 'express';
import { authRouter } from '../auth/auth.routes';
import { authMiddleware } from '../auth/auth.middleware';
import { conversationsRouter } from './conversations';
import { poolRouter } from './pool';
import { streamRouter } from './stream';
import { settingsRouter } from './settings';

// Public routes — KHÔNG qua auth middleware
const publicApiRouter = Router();
publicApiRouter.use('/auth', authRouter);

// Protected routes — qua auth middleware
const protectedApiRouter = Router();
protectedApiRouter.use(authMiddleware);
protectedApiRouter.use('/conversations', conversationsRouter);
protectedApiRouter.use('/', poolRouter);
protectedApiRouter.use('/stream', streamRouter);
protectedApiRouter.use('/settings', settingsRouter);

export { publicApiRouter, protectedApiRouter };
```

Trong `index.ts`:
```typescript
app.use('/api', publicApiRouter);     // auth routes (public)
app.use('/api', protectedApiRouter);  // all other routes (protected)
```

### 5.2C Health check isolation

Health check routes (`/health`, `/api/health`) PHẢI nằm NGOÀI scope auth middleware. Lý do:
- K8s liveness/readiness probes gửi request KHÔNG có cookie → nếu bị auth middleware chặn sẽ nhận 401.
- Pods sẽ bị restart liên tục (crash-loop) nếu readiness probe fail.

**Giải pháp:** Đăng ký health check routes TRƯỚC `protectedApiRouter` trong `index.ts` (step 6 trong pipeline chain ở trên). Health checks không cần auth vì chỉ trả status, không expose user data.

### 5.3 Public auth endpoints

- `GET /api/auth/config`
- `GET /api/auth/session`
- `POST /api/auth/google/exchange`
- `GET /api/auth/google/start`
- `GET /api/auth/google/callback`
- `POST /api/auth/test-login` — chỉ bật trong test/dev

**Protected auth endpoints** (cần auth middleware):
- `POST /api/auth/logout` — phải protected để ngăn attacker logout victim qua cookie theft. Nếu session hết hạn → vẫn trả 200 (idempotent logout).
- `DELETE /api/auth/account` — protected (cần auth)

**Lưu ý:** `logout` ban đầu được liệt kê là public, nhưng đã chuyển sang protected. Nếu logout là public, attacker có session cookie (via XSS) có thể log out nạn nhân. Pattern: protected endpoint, idempotent response.

### 5.4 Hành vi endpoint

**`GET /api/auth/config`**
- Trả runtime-safe auth config cho web.
- Nếu env chưa đầy đủ (`GOOGLE_CLIENT_ID` trống), trả `{ enabled: false }` để UI fail gracefully.
- Nếu đầy đủ: `{ enabled: true, googleClientId: '...' }`.

**`GET /api/auth/session`**
- Trả session status hiện tại.
- Dùng cho bootstrap, reload, và SSE recovery.
- Có session hợp lệ: `{ status: 'authenticated', user: { id, email, name, avatarUrl } }`.
- Không có session: `{ status: 'anonymous' }`.

**`POST /api/auth/google/exchange`**
- Nhận Google popup credential (ID token).
- Verify token bằng `OAuth2Client.verifyIdToken()`.
- **Nonce (khuyến nghị):** Generate `nonce` trên frontend trước khi gọi `useGoogleLogin()`, gửi cùng ID token lên server. Server verify `nonce` match trong `verifyIdToken()`. Chống token replay attack. Nếu `@react-oauth/google` không hỗ trợ nonce param, document lý do skip.
- Upsert user (lookup theo `googleSub`, xem 4.5 cho conflict rules).
- Tạo session, set cookie.
- Response: `{ user: AuthUser }`.

**`GET /api/auth/google/start`**
- Khởi tạo redirect fallback flow.
- Tạo state ngắn hạn (random, single-use, lưu Redis TTL 10 phút).
- Lưu `returnTo` (đã sanitize) vào state value trong Redis.
- Redirect đến Google OAuth consent URL.

**`GET /api/auth/google/callback`**
- Verify state từ Redis (one-time use, xóa sau khi dùng).
- Exchange code lấy tokens.
- **PKCE (xem xét):** Nếu `google-auth-library` hỗ trợ PKCE (code_verifier/code_challenge), nên dùng để chống authorization code interception. Nếu không hỗ trợ hoặc Google OAuth không yêu cầu, state parameter + one-time use đã đủ (Google OAuth server-side flow có client_secret làm lớp bảo vệ thêm).
- Verify ID token, upsert user, tạo session, set cookie.
- Redirect về `returnTo` đã sanitize (từ state) hoặc `/app` mặc định.

**`POST /api/auth/logout`**
- Xóa session trong Redis.
- Clear cookie.
- Response: `{ ok: true }`.

**`POST /api/auth/test-login`**
- Chỉ bật khi `AUTH_TEST_LOGIN_ENABLE === 'true'`.
- Nhận `{ email, name }`, tạo deterministic test user + session.
- Không được bật trong production.
- Response: `{ user: AuthUser }` + set cookie.

**`DELETE /api/auth/account`**
- Protected endpoint (cần auth middleware).
- Cascade xóa: User → Conversations → Pools → Messages → Settings.
- Hủy active meetings (set status 'completed') trước khi xóa.
- Clear session Redis + cookie.
- Response: `{ ok: true }`.

### 5.5 Protected endpoints

Bảo vệ toàn bộ:
- `/api/conversations/*` (bao gồm cả `POST /:id/message` — endpoint này dùng SSE streaming nhưng vẫn là HTTP request thông thường, cookie được gửi tự động, auth middleware bảo vệ bình thường)
- `/api/pool/*`
- `/api/pools`
- `/api/settings`
- `/api/stream/:poolId`

Vẫn để public:
- `/health`
- `/api/health`
- `/api/auth/*`

### 5.6 Chiến lược migration Settings

- Bỏ hoàn toàn `userId: 'default'`.
- `GET /api/settings` và `PUT /api/settings` chuyển sang dùng authenticated user (`req.user.id`).
- Nếu user chưa có settings thì tạo default settings ở lần access đầu tiên sau login.
- Settings trở thành server-authoritative (không giữ localStorage persisted blob chung).
- `settingsStore` trên frontend xóa `zustand/persist`, chỉ cache state in-memory, sync với server qua API.

### 5.7 Bảo mật và validation

- Validate auth input bằng Zod schema (safeParse, trả 400 nếu invalid).
- `returnTo` chỉ chấp nhận relative path hợp lệ (bắt đầu bằng `/app/`).
- Chặn open redirect và reject external URL hoặc protocol khác (`javascript:`, `data:`).
- Không log credential, token, cookie value, hay secret (tuân thủ security-guardrails rule 6).
- Không expose stack trace trong API response (tuân thủ security-guardrails rule 5).

### 5.8 Rate limiting cho auth endpoints

Auth endpoints cần rate limit riêng để chống brute force:

| Endpoint | Window | Max (prod) | Max (dev) | Key |
|----------|--------|------------|-----------|-----|
| `POST /api/auth/google/exchange` | 60s | 10 | 100 | IP |
| `GET /api/auth/google/start` | 60s | 10 | 100 | IP |
| `GET /api/auth/google/callback` | 60s | 10 | 100 | IP |
| `POST /api/auth/logout` | 60s | 20 | 200 | IP |
| `POST /api/auth/test-login` | 60s | 5 | 50 | IP |
| `DELETE /api/auth/account` | 60s | 3 | 10 | IP |

Sử dụng `RedisStore` giống các rate limiter hiện tại trong `index.ts`.

### 5.9 CSRF Protection

- **`SameSite=Lax`** cookie đã bảo vệ chống CSRF cho tất cả state-changing requests (POST, PUT, DELETE, PATCH).
- Không cần thêm CSRF token riêng vì:
  - Tất cả mutation endpoints dùng POST/PUT/DELETE (không phải GET).
  - `SameSite=Lax` chặn cross-site requests cho các method này.
  - API không dùng form submission (chỉ JSON fetch với `Content-Type: application/json`).
- Redirect OAuth flow được bảo vệ qua `state` parameter random, single-use, lưu trong Redis với TTL 10 phút.

### 5.10 Audit logging

Ghi log cho các sự kiện auth quan trọng. Sử dụng Winston `logger` hiện có (không tạo collection MongoDB riêng trong đợt này):

| Sự kiện | Log Level | Fields (an toàn) |
|---------|-----------|------------------|
| Login thành công | `info` | `userId`, `email`, `provider: 'google'`, `method: 'popup' \| 'redirect'` |
| Login thất bại | `warn` | `reason`, `ip` |
| Logout | `info` | `userId` |
| Session expired (middleware reject) | `info` | `sessionId` (chỉ 8 ký tự đầu) |
| Account deleted | `info` | `userId`, `email` |

**TUYỆT ĐỐI không log**: token, cookie value, full sessionId, Google credential, stack trace (tuân thủ security-guardrails).

### 5.11 Content Security Policy (CSP)

`@react-oauth/google` tải Google Identity Services SDK từ `accounts.google.com`. Các môi trường cần cho phép:

| Directive | Value cần thêm |
|-----------|----------------|
| `script-src` | `https://accounts.google.com` |
| `frame-src` | `https://accounts.google.com` |
| `connect-src` | `https://accounts.google.com` |
| `style-src` | `https://accounts.google.com` (GIS inject inline styles) |

**Cách triển khai theo môi trường:**

- **Local dev (Vite):** Không cần CSP — Vite dev server không set CSP headers.
- **Docker Compose (nginx):** Thêm `add_header Content-Security-Policy` vào `nginx.dev.conf`. Hoặc bỏ qua cho dev.
- **Production (nginx + Ingress):**
  - Thêm CSP header vào `nginx.conf` (web container):
    ```
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' https://accounts.google.com; frame-src https://accounts.google.com; connect-src 'self' https://accounts.google.com; style-src 'self' 'unsafe-inline' https://accounts.google.com; img-src 'self' https://lh3.googleusercontent.com data:;" always;
    ```
  - `img-src` thêm `https://lh3.googleusercontent.com` để load Google avatar.
  - `style-src` cần `'unsafe-inline'` vì Tailwind và GIS đều dùng inline styles.

**Lưu ý:** Nếu chưa có CSP header nào hiện tại (nginx.conf hiện tại không set CSP), thì đây là bổ sung mới. Test kỹ trên staging trước khi deploy production.

---

## 5A. Thư viện và SDK Selection

### 5A.1 Backend: `google-auth-library`

- Package: `google-auth-library` (NPM, Google official).
- Sử dụng `OAuth2Client.verifyIdToken()` để verify Google ID token từ popup flow.
- Sử dụng `OAuth2Client.getToken()` + `OAuth2Client.verifyIdToken()` cho redirect flow.
- Không tự verify JWT thủ công — `verifyIdToken` tự động kiểm tra `iss`, `aud`, `exp`, và Google public keys rotation.
- Thêm vào `apps/server/package.json`.

### 5A.2 Frontend: `@react-oauth/google`

- Package: `@react-oauth/google` (NPM, community-maintained, well-adopted).
- Cung cấp `GoogleOAuthProvider` (wrap app root) và `useGoogleLogin()` hook.
- Hỗ trợ cả popup flow (mặc định) và redirect flow (fallback khi popup bị chặn).
- Tự load Google Identity Services SDK (không cần thêm `<script>` tag thủ công).
- Thêm vào `apps/web/package.json`.

### 5A.3 Tại sao không dùng GSI trực tiếp

- Google Identity Services (GSI) là low-level: cần tự inject `<script>`, quản lý callback, xử lý lifecycle.
- `@react-oauth/google` wrap GSI với React-friendly API, hỗ trợ SSR-safe, và xử lý cleanup.
- Phức tạp hơn nhưng không thêm giá trị cho project này.

### 5A.4 Backend dependency mới

- `google-auth-library` — Google token verification
- `cookie-parser` — Parse cookie từ request header
- `@types/cookie-parser` — TypeScript type definitions (devDependency)

### 5A.5 Frontend dependency

- `@react-oauth/google` — đã liệt kê ở 5A.2, thêm vào `apps/web/package.json`.
- `framer-motion` — **đã có sẵn** trong `apps/web/package.json` (`^12.0.0`), không cần thêm.

---

## 6. Web Auth Bootstrap, Navigation, và UX

### 6.1 authStore

Thêm `authStore` (Zustand) tại `apps/web/src/stores/authStore.ts`:
- `status: 'booting' | 'anonymous' | 'authenticated'`
- `user: AuthUser | null`
- `config: AuthConfig | null`
- `pendingReturnTo: string | null`
- `isAuthPromptOpen: boolean`
- `loginMethod: 'popup' | 'redirect' | null`
- Actions: `bootstrapSession()`, `loginWithGoogle()`, `startRedirectLogin()`, `logout()`

### 6.2 Thứ tự bootstrap app

1. Fetch `/api/auth/config` → lưu vào `authStore.config`
2. Fetch `/api/auth/session` → lưu `authStore.status` + `authStore.user`
3. Resolve route (parse `window.location.pathname`)

### 6.2A Bootstrap loading state

Trong lúc `authStore.status === 'booting'` (từ khi app mount đến khi bootstrap xong, khoảng 100-500ms):

- Render full-screen centered MindPool logo (🧠 + "MindPool" text).
- Subtle pulse animation (`animate-pulse` Tailwind hoặc Framer Motion opacity 0.5 → 1).
- Background: `bg-bg` (giữ consistent với app theme).
- KHÔNG render Sidebar, KHÔNG render landing, KHÔNG fetch conversations/pools.
- Khi `status` chuyển sang `'anonymous'` hoặc `'authenticated'`, dùng Framer Motion `AnimatePresence` với fade-out (200ms) trước khi mount layout tương ứng.

**Lý do:** Layout (landing vs app shell) phụ thuộc auth state. Render skeleton không có ý nghĩa vì cấu trúc hoàn toàn khác nhau. Logo splash đơn giản, nhẹ, và tạo cảm giác chuyên nghiệp.

### 6.2B Transition animation landing ↔ app shell

Sau login thành công, user chuyển từ landing (marketing, no sidebar) sang app shell (sidebar + main content). Đây là visual shift lớn.

- Dùng Framer Motion `AnimatePresence` với `mode='wait'`:
  - Landing fade-out (opacity 1 → 0, 200ms, ease-in)
  - App shell fade-in (opacity 0 → 1, 300ms, ease-out)
- Tương tự cho logout: app shell fade-out → landing fade-in.
- Không dùng slide animation (quá dramatic cho context switch này).
4. Mount landing (nếu anonymous + route `/`) hoặc authenticated app shell (nếu authenticated + route `/app/*`)

### 6.3 Hành vi route gating

- Anonymous user ở lại `/`.
- Nếu anonymous đi vào `/app/*`, app:
  - Lưu `pendingReturnTo` (đường dẫn hiện tại)
  - Đưa về landing `/`
  - Mở inline auth panel

### 6.3A Thiết kế inline auth panel

Khi user cần đăng nhập (click topic pill khi anonymous, hoặc navigate vào `/app/*`):

**Desktop:** Center Modal với backdrop blur (`bg-bg/80 backdrop-blur-sm`).
**Mobile (<768px):** Bottom Sheet (slide up từ dưới).

**Nội dung panel:**
- Logo MindPool nhỏ (🧠 emoji + "MindPool" text).
- Tiêu đề: "Đăng nhập để tiếp tục".
- Phụ đề: "Đăng nhập bằng Google để bắt đầu sử dụng MindPool."
- Button chính: "Đăng nhập với Google" — tuân thủ Google Brand Guidelines (icon Google chính thức, minimum height 40px).
- Footer: "Bằng việc đăng nhập, bạn đồng ý với Điều khoản sử dụng."

**Các trạng thái lỗi:**
- Popup bị chặn: Hiện thông báo "Popup bị chặn. Thử tắt popup blocker hoặc dùng cách khác." với CTA fallback "Đăng nhập bằng redirect".
- User huỷ / deny consent: "Bạn đã huỷ đăng nhập. Thử lại khi sẵn sàng." (detect qua `@react-oauth/google` error type `access_denied` hoặc popup closed without response).
- Network error: "Không thể kết nối. Vui lòng thử lại."
- Google token reject: "Xác thực thất bại. Vui lòng thử lại."
- Email conflict (409 từ server): "Email này đã được đăng ký bởi tài khoản Google khác."
- Rate limit (429 từ server): "Quá nhiều lần thử. Vui lòng thử lại sau ít phút." (parse `Retry-After` header nếu có để hiển thị countdown cụ thể).

**Hành vi:**
- Mở: set `isAuthPromptOpen = true` trong `authStore`.
- Đóng: click backdrop hoặc nút X. Reset `isAuthPromptOpen = false`.
- Sau login thành công: tự động đóng, navigate theo `pendingReturnTo`.
- Animation: Framer Motion `AnimatePresence` + fade + scale (modal) hoặc slide-up (bottom sheet).

### 6.4 Hành vi topic-pill

- Topic pills vẫn có thể hiện trên landing.
- Nếu anonymous click:
  - Lưu topic intent vào `appStore.initialSetupTopic`
  - Lưu `pendingReturnTo = '/app/chat/new'`
  - Mở auth prompt
- Sau login thành công:
  - Restore route `/app/chat/new`
  - Restore setup intent để user tiếp tục flow đang dang dở

### 6.5 Hành vi authenticated shell

- Chỉ render `Sidebar` khi authenticated.
- `useConversations`, `usePools`, `useMeeting`, `useSSE` phải disable cho đến khi auth bootstrap xong và user đã authenticated (dùng `enabled` option của React Query).
- App không được mount protected queries ở trang landing public.

**Pattern cụ thể cho `useApiQueries.ts`:**
```typescript
// useConversations và usePools cần gate bằng auth status
const isAuthenticated = useAuthStore(s => s.status === 'authenticated');
return useInfiniteQuery({
  // ... existing config
  enabled: isAuthenticated,
});
```
Tương tự, `useMeeting` và `useSSE` kiểm tra `authStore.status === 'authenticated'` trước khi fetch pool data hoặc mở SSE connection.

### 6.5A Empty state cho new users

Sau lần đăng nhập đầu tiên, user chưa có conversation hay meeting nào:

- Sidebar hiện thị nút "New Pool" nổi bật, lists conversations/meetings trống.
- Main content hiển thị `WelcomeScreen` đã có (giữ nguyên nội dung: features, topic pills, CTA "Tạo Mindpool đầu tiên").
- `WelcomeScreen` trong app mode vẫn giữ topic pills và features giống hiện tại — đã đủ làm onboarding.
- Không cần onboarding wizard trong đợt này.

### 6.6 Hành vi Settings

- Thay profile giả bằng profile Google thật.
- Thêm nút logout.
- Biến settings thành server-authoritative.
- Không giữ một localStorage persisted blob chung cho mọi account.
- **API Keys section:** Input fields hiện không có handlers (không có `value`, `onChange`, button `onClick`). Cần wire các inputs vào `settingsStore.apiKeys`, implement "Reveal" (toggle `type="password"/"text"`), và implement "Save" (call `PUT /api/settings`). Behavior: save từng key riêng lẻ (không batch save tất cả settings). Validation: không cho phép save key rỗng.

### 6.6A Profile trong SettingsScreen

Thay đổi section Profile:
- **Avatar**: Dùng `avatarUrl` từ Google. Fallback: generate initials từ `name` (2 ký tự đầu, nền gradient giống hiện tại). Thuật toán initials: lấy ký tự đầu của 2 từ đầu tiên trong `name`. Nếu tên chỉ có 1 từ, lấy 2 ký tự đầu. Nếu tên rỗng, dùng "?".
- **Name**: Hiển thị tên từ Google. Read-only, không cho phép edit trong đợt này.
- **Email**: Hiển thị email từ Google. Read-only.
- Bỏ nút "Edit Profile". Thay bằng nút "Đăng xuất" (`variant="outline"`).
- Thêm label nhỏ "Đăng nhập bằng Google" dưới email.

### 6.6B Multi-account scenario

Đợt này không có nút "Switch Account" riêng. Flow cho user muốn đổi Google account:
1. Đăng xuất (nút trong Settings).
2. Đăng nhập lại → Google account picker hiện tất cả accounts.
3. Chọn account khác → data tied to `googleSub` nên tự động load đúng data.

Vì `settingsStore` đã chuyển sang in-memory (không persist localStorage), không có risk cross-account state leakage. React Query cache bị clear khi logout (xem 6.7), nên data cũ không hiển thị.

### 6.7 Hành vi API client

- Thêm `credentials: 'include'` vào **CẢ HAI** nơi dùng `fetch()` trong `api.ts`:
  1. Function `request()` (line 5-12) — base API client.
  2. Function `sendConversationMessageStream()` (line 37) — dùng `fetch()` riêng, KHÔNG qua `request()`. **Phải thêm `credentials: 'include'` trực tiếp vào fetch call tại line 37**, nếu không cookie sẽ KHÔNG được gửi cho conversation streaming → 401.
- `streamPool()` dùng `EventSource` — same-origin qua proxy nên cookie tự động gửi. Không cần thay đổi, nhưng nên verify.
- Normalize `401` handling:
  - Clear auth state (`authStore`)
  - Clear React Query cache (`queryClient.clear()`)
  - Reset app state, meeting state, settings state
  - Quay về landing `/`
- **401 interceptor — implement tại `api.ts`:** Trong function `request()`, sau dòng `res.ok` check, nếu `res.status === 401` → gọi `useAuthStore.getState().handleUnauthorized()`. Action `handleUnauthorized()` trong `authStore`: clear user state → gọi `queryClient.clear()` (export `queryClient` từ `main.tsx` hoặc dùng singleton) → navigate về `/`. Cập nhật tương tự cho `sendConversationMessageStream()`.
- **QueryClient config trong `main.tsx`:** Thêm `defaultOptions` để disable retry trên 401:
  ```typescript
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: (failureCount, error) => !(error instanceof Error && error.message === 'Unauthorized') },
    },
  });
  ```
- **Parse error body pattern cho `request()` trong `api.ts`:** Hiện tại `request()` throw `new Error('API Error: ${res.status}')` và mất error body. Cần thay bằng:
  ```typescript
  if (!res.ok) {
    if (res.status === 401) { /* 401 handler (xem trên) */ }
    let message = `API Error: ${res.status}`;
    try {
      const body = await res.json();
      if (body?.error?.message) message = body.error.message;
    } catch { /* bỏ qua nếu body không phải JSON */ }
    throw new Error(message);
  }
  ```
  Cập nhật tương tự cho `sendConversationMessageStream()` line 42. Error format từ server: `{ error: { message: string, code: string } }` (theo `errorHandler.ts`).

### 6.7A Mobile Auth — Popup Fallback

- Mặc định sử dụng popup flow (nhanh, UX tốt trên desktop).
- Nếu popup bị chặn (detect qua `useGoogleLogin()` error callback hoặc `window.open` trả `null`):
  - Tự động fallback sang redirect flow (`GET /api/auth/google/start`).
  - Hiện thông báo ngắn "Đang chuyển sang đăng nhập bằng redirect..." trước khi redirect.
- `authStore` thêm state `loginMethod: 'popup' | 'redirect'` để tracking.

### 6.8 Hành vi SSE

- Khi SSE lỗi, trước khi reconnect cần check `/api/auth/session`.
- Nếu session còn hợp lệ: cho phép reconnect theo backoff hiện tại.
- Nếu session đã mất: xem flow 6.8A bên dưới.

### 6.8A Session expired trong active meeting — UX

Khi user đang xem active meeting và session hết hạn:

1. SSE disconnect (error event fire trong `useSSE`).
2. Trước khi reconnect, `useSSE` gọi `GET /api/auth/session`.
3. Nếu session đã mất (`status: 'anonymous'`):
   - **KHÔNG** force app reset ngay lập tức.
   - Hiển thị **inline banner** trong meeting screen: "Phiên đăng nhập đã hết hạn. Đăng nhập lại để tiếp tục theo dõi."
   - Banner có nút "Đăng nhập lại" mở auth panel.
   - Messages đã load trong `meetingStore` vẫn hiển thị (read-only, không mất).
   - SSE dừng reconnect cho đến khi user login lại thành công.
4. Sau login lại thành công:
   - Re-verify pool ownership.
   - Resume SSE connection với `?after=` timestamp cuối cùng.
   - Hiển thị các messages mới.

### 6.9 Xác nhận logout

- Nếu user đang trong active meeting (pool `status === 'active'`), hiện confirmation dialog: "Bạn đang trong meeting đang hoạt động. Đăng xuất sẽ ngắt kết nối. Tiếp tục?"
- Nếu không có active meeting, logout trực tiếp không cần confirm.

### 6.9A Xác nhận xóa tài khoản (dialog spec)

Khi user nhấn "Xóa tài khoản" trong SettingsScreen:

**Dialog bình thường:**
- Tiêu đề: "Xóa tài khoản"
- Nội dung: "Bạn sắp xóa vĩnh viễn tài khoản **{user.name}** ({user.email}). Tất cả dữ liệu bao gồm cuộc trò chuyện, meetings, và cài đặt sẽ bị xóa và không thể khôi phục."
- Button chính (destructive): "Xóa tài khoản" (màu đỏ)
- Button phụ: "Hủy"

**Dialog khi có active meeting:**
- Thêm warning banner trong dialog: "⚠️ Bạn đang có {N} meeting đang hoạt động. Các meetings này sẽ bị dừng ngay lập tức."
- Buttons giữ nguyên.

**Loading state:** Sau khi confirm, button chuyển sang loading spinner + disabled. Dialog không đóng cho đến khi API response (hoặc timeout 30s).

---

## 7. Landing Page Spec

### 7.1 Vai trò landing mới

- Trang `/` phải là một marketing landing đúng nghĩa.
- Không được chỉ là biến thể của `WelcomeScreen` hiện tại.
- Mục tiêu: conversion (khách truy cập → click đăng nhập → trở thành user).

### 7.2 Nội dung tối thiểu

- Hero section: MindPool là gì — tagline + visual
- How it works: MindX orchestrator, agents thảo luận, raise-hand queue, meeting flow
- Product benefits / use cases
- Screenshots hoặc visual preview (có thể dùng ảnh thực từ app)
- Primary login CTA: "Đăng nhập với Google"
- Topic pills gợi ý (reuse từ `WelcomeScreen` TOPIC_PILLS constant). **Lưu ý:** TOPIC_PILLS hiện nằm trong `WelcomeScreen.tsx`. Cần extract ra file constant riêng (VD: `constants/topicPills.ts`) để share giữa LandingPage và WelcomeScreen.

### 7.3 Yêu cầu UX

- Giữ visual language của sản phẩm (dark theme, accent color, font) nhưng không lặp lại app-shell composition.
- Ưu tiên conversion và clarity.
- Nếu auth config chưa sẵn sàng (`enabled: false`):
  - CTA login phải có disabled state rõ ràng
  - Có thông điệp hướng dẫn, không fail im lặng

### 7.4 Component spec và responsive

**Component structure:**
- `LandingPage.tsx` — layout wrapper, assembly các section (max 200 lines theo code-quality rule).
- `HeroSection.tsx` — hero text, primary CTA, background gradient effect.
- `FeaturesSection.tsx` — grid các features (reuse `FEATURES` constant từ `WelcomeScreen`).
- `HowItWorksSection.tsx` — 3-step flow giải thích MindX → agents → meeting.

**Responsive breakpoints:**
- Mobile: `< 768px` — stack layout, full-width CTA, single column.
- Tablet: `768px – 1024px` — 2 column features grid.
- Desktop: `> 1024px` — centered content, max-width 1200px.

**SEO:**
- Document title: "MindPool — AI Multi-Agent Discussion Platform"
- Meta description: set qua `index.html` `<meta>` tags.
- Semantic HTML: `<header>`, `<main>`, `<section>`, `<footer>`.

**Accessibility:**
- CTA button phải có accessible name rõ ràng.
- Contrast ratio tối thiểu 4.5:1 cho text (WCAG AA).
- Focus visible cho tất cả interactive elements.
- **Focus trap:** Khi modal/bottom sheet mở (auth prompt, logout confirm, delete account), focus phải trapped bên trong — Tab key không thoát ra ngoài modal. ESC đóng modal và trả focus về trigger element. Implement bằng `useEffect` + manual focus trap pattern hoặc thư viện `focus-trap-react` (optional dependency).
- Heading hierarchy: h1 → h2 → h3 (không skip level).

**Animation:**
- Sử dụng Framer Motion `motion.div` cho fade-in-up khi scroll vào viewport.
- Không auto-play video hay animation nặng (ảnh hưởng LCP).

---

## 8. Config, Infra, và Rollout

### 8.1 Biến môi trường mới

| Biến | Bắt buộc | Mặc định | Mô tả |
|------|----------|----------|-------|
| `GOOGLE_CLIENT_ID` | Có (khi bật auth) | — | Google OAuth Client ID |
| `GOOGLE_CLIENT_SECRET` | Có (khi bật auth) | — | Google OAuth Client Secret |
| `APP_ORIGIN` | Có (khi bật auth) | — | Public web origin (VD: `http://localhost:3000`, `https://mindpool.app`) |
| `AUTH_COOKIE_NAME` | Không | `mp_sid` | Tên cookie session |
| `AUTH_SESSION_TTL_DAYS` | Không | `7` | Số ngày session tồn tại |
| `AUTH_TEST_LOGIN_ENABLE` | Không | `false` | Bật `POST /api/auth/test-login` cho dev/CI |

### 8.2 Quy tắc APP_ORIGIN

- `APP_ORIGIN` là public web origin.
- Redirect callback phải được xây dựng bằng: `${APP_ORIGIN}/api/auth/google/callback`.
- CORS allowed origins cần thêm `APP_ORIGIN` nếu khác localhost.

### 8.3 Files cần cập nhật khi implement

- `.env.example` — thêm auth env vars
- `docker-compose.yml` — thêm auth env vars cho server service
- `apps/server/src/config/index.ts` — mở rộng Zod env schema
- `infra/secrets.ts` — thêm Google OAuth secrets
- `infra/api.ts` — thêm auth env vars vào Deployment
- `.github/workflows/deploy.yml` — thêm Pulumi config set commands
- README — thêm hướng dẫn Google Console setup

### 8.4 Rollout và reset

**Deploy sequence (QUAN TRỌNG):**
1. Scale down server (0 replicas / stop Docker Compose).
2. Run reset script (clear data + reseed agents).
3. Deploy new server version.
4. Verify health checks pass.

**KHÔNG deploy server mới trước khi reset data.** Lý do: server mới expect `userId` trên tất cả documents. Documents cũ không có `userId` → query failures, 500 errors.

Reset rollout:
- Clear `users`
- Clear `conversations`
- Clear `pools`
- Clear `messages`
- Clear `settings`
- Clear auth/session Redis keys (`session:*`)
- Reseed built-in agents only

### 8.5 Hành vi seed

- `seed-db.ts` không được tạo global default settings nữa.
- Script chỉ upsert built-in agents.
- Xóa code liên quan đến `userId: 'default'` trong seed script.

**Reset script cần clear Redis session keys:** `scripts/reset-dev.ts` hiện chỉ drop MongoDB collections. Cần bổ sung connect Redis và clear auth-related keys:
```typescript
// Clear auth session keys, reverse indexes, và deleting flags
const sessionKeys = await redis.keys('session:*');
const deletingKeys = await redis.keys('user:deleting:*');
const userSessionKeys = await redis.keys('user:sessions:*');
const allKeys = [...sessionKeys, ...deletingKeys, ...userSessionKeys];
if (allKeys.length > 0) await redis.del(...allKeys);
```
Script cần thêm Redis connection (tạo standalone `ioredis` client, không import từ server lib vì standalone script).

### 8.6 Docker Compose auth config

Thêm environment vars vào `server` service trong `docker-compose.yml`:

```yaml
environment:
  # ... existing vars ...
  GOOGLE_CLIENT_ID: ${GOOGLE_CLIENT_ID}
  GOOGLE_CLIENT_SECRET: ${GOOGLE_CLIENT_SECRET}
  APP_ORIGIN: http://localhost:3000
  AUTH_TEST_LOGIN_ENABLE: "true"
```

Cookie domain không cần set cho dev — mặc định tự động match `localhost`.

### 8.7 Hướng dẫn Google Cloud Console

Thêm section trong README hoặc file riêng `docs/google-oauth-setup.md`:

1. Vào Google Cloud Console → APIs & Services → Credentials.
2. Tạo OAuth 2.0 Client ID loại "Web application".
3. **Authorized JavaScript origins:**
   - `http://localhost:3000` (Docker Compose dev)
   - `http://localhost:5173` (Vite local dev)
   - `https://your-domain.com` (production)
4. **Authorized redirect URIs:**
   - `http://localhost:3000/api/auth/google/callback`
   - `http://localhost:5173/api/auth/google/callback`
   - `https://your-domain.com/api/auth/google/callback`
5. OAuth consent screen: scope chỉ cần `openid`, `email`, `profile`.
6. Copy Client ID và Client Secret vào `.env`.

### 8.8 SSE + Cookie strategy

**Vấn đề cần giải quyết:** EventSource API không hỗ trợ custom headers. Cookie phải được gửi tự động.

**Phân tích theo từng môi trường:**

| Môi trường | Frontend | Backend | Proxy | Cookie |
|------------|----------|---------|-------|--------|
| Local dev (`pnpm dev`) | `localhost:5173` | `localhost:3001` | Vite proxy `/api` → `:3001` | Same-origin qua proxy → cookie tự động gửi ✅ |
| Docker Compose | `localhost:3000` (nginx) | `server:3001` (internal) | nginx proxy `/api/` → server | Same-origin qua proxy → cookie tự động gửi ✅ |
| Production (GKE) | `mindpool.app` | `api:3001` (internal) | Ingress proxy `/api/*` → api | Same-origin qua Ingress → cookie tự động gửi ✅ |

**Kết luận:** Cả 3 môi trường đều same-origin qua proxy. EventSource KHÔNG cần `withCredentials: true`. Cookie `SameSite=Lax` hoạt động bình thường.

**Tuy nhiên, cần thay đổi `api.ts`:** Function `request()` dùng `fetch()` phải thêm `credentials: 'include'` để cookie được gửi kèm. Mặc dù same-origin fetch tự gửi cookie theo mặc định, explicit `credentials: 'include'` là best practice và đảm bảo hoạt động trong mọi trường hợp.

### 8.9 API key encryption với multi-user

**Vấn đề hiện tại:** `ENCRYPTION_KEY` + hardcoded `'mindpool-salt'` dùng chung cho tất cả users (xem `apps/server/src/models/Settings.ts:27`). Nghĩa là:
- Server admin có thể decrypt bất kỳ API key nào.
- Nếu `ENCRYPTION_KEY` bị leak, tất cả API keys của mọi users đều bị compromise.

**Quyết định đợt này:** Giữ nguyên mô hình hiện tại. Encryption-at-rest với server-managed key là đủ cho MVP multi-user. Document risk này trong code comment.

**Lý do:** Chuyển sang per-user encryption key đòi hỏi thay đổi UX lớn (user phải nhập master key mỗi lần login). Không nằm trong scope đợt này.

### 8.10 Cập nhật infra secrets và deploy

**Pulumi secrets (`infra/secrets.ts`):**
- Thêm `googleClientId: config.requireSecret("googleClientId")`
- Thêm `googleClientSecret: config.requireSecret("googleClientSecret")`
- Thêm vào `stringData` của K8s Secret: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`

**API deployment (`infra/api.ts`):**
- Thêm env vars vào container spec:
  - `APP_ORIGIN` — từ `config.require("host")` (prefix `https://`)
  - `AUTH_COOKIE_NAME` — từ config hoặc default `mp_sid`
  - `AUTH_SESSION_TTL_DAYS` — từ config hoặc default `7`
  - `AUTH_TEST_LOGIN_ENABLE` — `false` (production không bật)

**GitHub Actions secrets (`.github/workflows/deploy.yml`):**
- Thêm secrets: `MINDPOOL_GOOGLE_CLIENT_ID`, `MINDPOOL_GOOGLE_CLIENT_SECRET`
- Thêm `pulumi config set` commands:
  ```
  pulumi config set --secret googleClientId "${{ secrets.MINDPOOL_GOOGLE_CLIENT_ID }}"
  pulumi config set --secret googleClientSecret "${{ secrets.MINDPOOL_GOOGLE_CLIENT_SECRET }}"
  ```

### 8.11 Terms of Service và Privacy Policy

**Bắt buộc trước khi submit Google OAuth consent screen.** Google yêu cầu link đến Privacy Policy. Nếu thiếu → consent screen review bị reject → không thể dùng Google Login.

**Giải pháp đợt này:**
- Tạo 2 static pages: `/terms` và `/privacy`.
- Nội dung: placeholder hợp lệ bao gồm:
  - Tên sản phẩm (MindPool)
  - Dữ liệu thu thập (Google profile: name, email, avatar)
  - Cách sử dụng (xác thực, hiển thị profile)
  - Không chia sẻ với bên thứ ba
  - Cách xóa tài khoản (Settings → Xóa tài khoản)
  - Liên hệ (email)
- Serve qua frontend (static route trong SPA hoặc file HTML riêng trong nginx).
- Link từ: landing page footer, auth panel footer, Google OAuth consent screen config.

**Lưu ý:** Đây là placeholder. Nội dung chính thức cần review bởi legal (nếu có) trước production launch.

### 8.12 Auth kill-switch (emergency rollback)

Nếu auth gây vấn đề nghiêm trọng sau deploy, cần cách nhanh chóng disable mà KHÔNG cần rollback code.

**Giải pháp:** Env var `AUTH_BYPASS=true`:
- Auth middleware skip authentication, inject hardcoded default user: `{ id: 'bypass', email: 'bypass@mindpool.local', name: 'Bypass User' }`.
- Tất cả data thuộc về user `bypass` → hành vi giống single-user cũ.
- Rate limiting auth endpoints vẫn active (an toàn).
- TUYỆT ĐỐI không bật trong production bình thường. Chỉ dùng cho emergency.
- Log CRITICAL warning khi `AUTH_BYPASS=true` được detect.

**Thêm vào config:**
```
AUTH_BYPASS: z.enum(['true', 'false']).default('false')
```

### 8.13 HTTPS enforcement cho production

Nếu `NODE_ENV === 'production'` và `APP_ORIGIN` không bắt đầu bằng `https://`:
- Server PHẢI log CRITICAL warning: "APP_ORIGIN is not HTTPS in production — cookies will not be secure".
- Khuyến nghị: refuse to start (exit code 1). Nếu quá strict, có thể chỉ log warning nhưng set `Secure=false` trên cookie (downgrade rõ ràng).
- Mục đích: ngăn misconfiguration khiến cookie gửi qua plain HTTP.

---

## 9. Kế hoạch test

### 9.1 Server tests

- Verify Google popup token success/failure.
- Verify redirect fallback success/failure và one-time state usage.
- Verify session create/read/delete trong Redis.
- Verify `401` khi thiếu hoặc sai cookie.
- Verify `404` cho cross-user access vào conversations, pools, settings, và streams.
- Verify auto-create settings cho new users.
- Verify `returnTo` sanitization reject external URLs và malformed paths.

**Bổ sung:**
- Verify auth rate limiter: request thứ N+1 trong window trả 429.
- Verify concurrent sessions: 2 session ID khác nhau cho cùng user đều hợp lệ.
- Verify account deletion cascade: sau `DELETE /api/auth/account`, tất cả conversations, pools, messages, settings của user đó bị xóa.
- Verify Google user conflict: cùng email khác `googleSub` trả 409.
- Verify email update: cùng `googleSub` với email mới → cập nhật email trên User.
- Verify session data đúng format: Redis key `session:{id}` chứa đúng các field đã định nghĩa.
- Verify `test-login` không bật được khi `AUTH_TEST_LOGIN_ENABLE !== 'true'`.

### 9.2 Web/unit tests

- Verify bootstrap states cho auth config present/missing.
- Verify `/` render landing và `/app/*` gate đúng.
- Verify legacy route redirect sang `/app/*`.
- Verify anonymous topic-pill flow resume tại `/app/chat/new` sau login.
- Verify `401` clear query cache và toàn bộ auth-sensitive stores.
- Verify SSE dừng reconnect khi session bị mất.
- Verify settings không leak giữa các account.

**Bổ sung:**
- Verify auth panel hiển thị khi `isAuthPromptOpen = true`, ẩn khi `false`.
- Verify auth panel error states (popup blocked → hiện fallback redirect option).
- Verify mobile fallback: khi popup bị chặn, tự động gọi redirect flow.
- Verify session expired banner hiển thị trong meeting screen (thay vì force reset).
- Verify logout confirmation dialog hiện khi có active meeting.
- Verify `SettingsScreen` hiện profile từ Google data (avatar, name, email từ `authStore.user`).
- Verify new user empty state: `WelcomeScreen` render khi không có conversations.

### 9.3 E2E tests

- Public landing load được khi chưa auth.
- Landing primary CTA mở inline auth flow.
- Authenticated user vào `/app`.
- Deep-link tới `/app/meeting/:id` khi anonymous:
  - Quay về landing
  - Auth
  - Resume lại route sau login
- Legacy `/meeting/:id` redirect sang `/app/meeting/:id`.
- Logout đưa user từ app shell về landing.

**Bổ sung:**
- E2E test: session expired mid-meeting hiện banner, login lại resume SSE.
- E2E test: logout xác nhận khi có active meeting.
- E2E test: new user first login thấy WelcomeScreen trong authenticated shell.
- E2E test: SettingsScreen hiện Google profile thay vì fake profile.

### 9.4 E2E mocking và CI strategy

- Existing mocked tests phải mock thêm:
  - `/api/auth/config`
  - `/api/auth/session`
- Authenticated Playwright/API tests phải dùng `POST /api/auth/test-login`, không dùng Google auth thật.
- Production deploy smoke tests chỉ cover public landing/public behavior, không cover test-only auth paths.

**Chi tiết mocking pattern:**

Tất cả E2E tests hiện tại cần thêm 2 mock endpoints trong `setupMocks()`:

```typescript
// Mock auth config — giả lập auth đã bật
await page.route('**/api/auth/config', async (route) => {
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ enabled: true, googleClientId: 'mock-client-id' }),
  });
});

// Mock auth session — giả lập user đã đăng nhập
await page.route('**/api/auth/session', async (route) => {
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      status: 'authenticated',
      user: {
        id: 'test-user-123',
        email: 'test@mindpool.ai',
        name: 'Test User',
        avatarUrl: '',
      },
    }),
  });
});
```

Các test cần trạng thái anonymous: mock `session` với `{ status: 'anonymous' }`.

Authenticated E2E tests (với server thật) dùng programmatic auth (tuân thủ testing-playwright-rules rule 8):

```typescript
// Trong beforeEach — không login qua UI
const response = await request.post('/api/auth/test-login', {
  data: { email: 'e2e@test.com', name: 'E2E User' },
});
// Lấy cookie từ response headers, inject vào browser context via storageState
```

---

## 10. Giả định

- Scope vẫn là Google-only auth trong đợt này.
- Không có guest mode.
- Không tạo trang `/login` riêng; login giữ inline trên landing.
- Không migrate sang React Router trong đợt này.
- Built-in agents vẫn global/shared.
- `/app` là namespace chuẩn cho authenticated product flows.
- Legacy public app routes chỉ còn là compatibility redirects, không phải primary routes nữa.
- Concurrent sessions được hỗ trợ (multi-device login).
- Session TTL là fixed, không sliding.
- Account deletion là hard delete, không soft delete.
- Không cần onboarding wizard; WelcomeScreen đã đủ làm onboarding.
- CSRF được bảo vệ qua `SameSite=Lax` cookie; không thêm CSRF token riêng.
- Per-user encryption key không nằm trong scope; giữ server-managed key.
- Audit logging ghi vào structured logger, không tạo collection MongoDB riêng.
- `MeetingLog` và `LLMLog` không bị xóa khi user xóa account (giữ cho audit trail).
- Worker process (meeting loop) bypass auth middleware vì truy cập Mongoose trực tiếp — đây là behavior mong muốn.
- CSP headers chỉ bắt buộc cho production nginx config; dev environments không cần.
- Terms of Service và Privacy Policy cần placeholder pages trước khi submit Google OAuth consent screen.
- Auth kill-switch (`AUTH_BYPASS=true`) chỉ dùng cho emergency rollback, KHÔNG bật trong production bình thường.
- HTTPS enforcement: production PHẢI dùng `https://` cho `APP_ORIGIN`.
- Nonce cho popup flow: khuyến nghị nếu `@react-oauth/google` hỗ trợ, optional nếu không.
- Multi-account: không có Switch Account button; user logout + login lại với account khác.
- Deploy sequence: reset data TRƯỚC khi deploy server mới.

---

## 11. Implementation Phasing

Task này có scope lớn (~30+ files thay đổi, ~15+ files mới). Để giảm risk và cho phép review/test từng phần, chia thành 3 sub-phases:

### Phase 4A — Backend Auth Core

**Mục tiêu:** Server có thể authenticate users và protect APIs.

**Files mới:**
- `apps/server/src/auth/session.service.ts` — Redis session CRUD
- `apps/server/src/auth/google.service.ts` — Google token verification
- `apps/server/src/auth/auth.middleware.ts` — Express middleware inject `req.user`
- `apps/server/src/auth/auth.routes.ts` — Auth endpoints
- `apps/server/src/auth/auth.schemas.ts` — Zod validation
- `apps/server/src/models/User.ts` — User model
- `apps/server/src/types/express.d.ts` — Extend Express Request type với `user?: AuthUser` (BẮT BUỘC cho TypeScript compilation)

**Files sửa:**
- `packages/shared/src/types/auth.ts` — Shared auth contracts (AuthUser, AuthSessionStatus, AuthConfig)
- `packages/shared/src/types/index.ts` — Thêm `export * from './auth'` (QUAN TRỌNG: thiếu export này sẽ khiến frontend không import được auth types)
- `packages/shared/src/types/conversation.ts` — Thêm `userId` vào Conversation type
- `packages/shared/src/types/pool.ts` — Thêm `userId` vào Pool type
- `packages/shared/src/types/settings.ts` — Thêm `userId` vào Settings type, xoá `DEFAULT_SETTINGS.userId: 'default'`
- `apps/server/src/models/Pool.ts` — Thêm `userId` field + compound indexes. Xoá single `updatedAt` index khi thêm compound `(userId, updatedAt)` index (tránh redundancy).
- `apps/server/src/models/Conversation.ts` — Thêm `userId` field + compound index. Xoá single `updatedAt` index tương tự.
- `apps/server/src/models/Settings.ts` — Xoá `default: 'default'`
- `apps/server/src/models/index.ts` — Export User
- `apps/server/src/config/index.ts` — Thêm auth env vars vào Zod schema (bao gồm `AUTH_BYPASS`)
- `apps/server/src/index.ts` — Thêm cookie-parser, tách publicApiRouter/protectedApiRouter, di chuyển health checks lên trước auth middleware, thêm auth rate limiters
- `apps/server/src/routes/index.ts` — Tách thành `publicApiRouter` + `protectedApiRouter` (xem 5.2B)
- `apps/server/src/routes/conversations.ts` — Filter by `req.user.id` cho reads VÀ set `userId` cho creates. **Lưu ý thêm:** `PATCH /:id/link-meeting` (line 352-378) hiện không có ownership check — phải verify cả `conversation.userId` lẫn `Pool.findById(meetingId).userId` đều === `req.user.id` trước khi link.
- `apps/server/src/routes/pool.ts` — Filter by `req.user.id` cho reads VÀ pass `userId` cho creates
- `apps/server/src/routes/settings.ts` — Thay `userId: 'default'` bằng `req.user.id`
- `apps/server/src/routes/stream.ts` — Verify pool ownership trước khi mở SSE
- `apps/server/src/services/pool.service.ts` — Thêm `userId` parameter vào `createPool`, `listPools`, `getPool`. Cập nhật `mapPoolDocToShared` để include `userId`.
- `apps/server/src/queue/worker.ts` — Thêm check `user:deleting:{userId}` Redis key trước khi process job (xem 4.6)
- `apps/server/src/middleware/errorHandler.ts` — Thêm `static unauthorized()` và `static tooManyRequests()` vào class `ApiError` (hiện chỉ có `notFound`, `badRequest`, `conflict`)
- `apps/server/src/di.ts` — Cập nhật nếu cần
- `apps/server/vitest.setup.ts` — Thêm mock auth env vars (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APP_ORIGIN`, `AUTH_TEST_LOGIN_ENABLE`) — PHẢI thêm trước khi sửa config schema, nếu không tất cả tests sẽ crash khi Zod validate
- `apps/server/package.json` — Thêm `google-auth-library`, `cookie-parser`, `@types/cookie-parser` (devDep)
- `.env.example` — Thêm auth env vars
- `scripts/seed-db.ts` — Xoá default settings seeding

**Verify:**
- Unit tests cho auth service, middleware, routes
- Integration tests cho ownership filtering
- `POST /api/auth/test-login` hoạt động
- Existing endpoints trả 401 khi không có cookie
- **Update TẤT CẢ existing integration tests** (`conversations.routes.test.ts`, `pool.routes.test.ts`, v.v.): mock auth hoặc dùng test-login trước khi gọi protected endpoints. Tests hiện tại KHÔNG có auth → sẽ nhận 401 ngay lập tức.
- `pnpm typecheck` pass (verify `express.d.ts` type extension hoạt động)
- **`vitest.setup.ts` phải có mock auth env vars** (`GOOGLE_CLIENT_ID=test-client-id`, `GOOGLE_CLIENT_SECRET=test-secret`, `APP_ORIGIN=http://localhost:3000`, `AUTH_TEST_LOGIN_ENABLE=true`) — nếu thiếu, Zod schema validation sẽ crash toàn bộ test suite

### Phase 4B — Frontend Auth + Landing

**Mục tiêu:** Frontend có auth flow, landing page, route gating.

**Files mới:**
- `apps/web/src/stores/authStore.ts` — Auth state management
- `apps/web/src/screens/LandingPage.tsx` — Marketing landing wrapper
- `apps/web/src/components/landing/HeroSection.tsx`
- `apps/web/src/components/landing/FeaturesSection.tsx`
- `apps/web/src/components/landing/HowItWorksSection.tsx`
- `apps/web/src/components/ui/Dialog.tsx` — Reusable dialog/modal wrapper dùng chung cho auth prompt, logout confirm, delete account confirm
- `apps/web/src/components/auth/AuthPanel.tsx` — Login modal/bottom sheet. Bao gồm cả Modal (desktop) và Bottom Sheet (mobile) logic trong cùng 1 component, dùng breakpoint detection (`window.innerWidth < 768` hoặc `useMediaQuery`) để switch layout — KHÔNG tách thành 2 file riêng

**Files sửa:**
- `apps/web/src/App.tsx` — Auth bootstrap, route gating, layout split (landing vs app shell), AnimatePresence transition (xem 6.2B)
- `apps/web/src/main.tsx` — Wrap với `GoogleOAuthProvider`
- `apps/web/src/lib/api.ts` — Thêm `credentials: 'include'` vào CẢ `request()` VÀ `sendConversationMessageStream()`, 401 interceptor, parse error body
- `apps/web/src/stores/appStore.ts` — Thêm `pendingReturnTo`, update URL paths `/app/*`
- `apps/web/src/stores/settingsStore.ts` — Xoá `zustand/persist`, chuyển sang server-sync
- `apps/web/src/hooks/useApiQueries.ts` — Thêm `enabled: isAuthenticated` gate
- `apps/web/src/hooks/useSSE.ts` — Check session trước reconnect
- `apps/web/src/screens/SettingsScreen.tsx` — Google profile, logout button, delete account dialog (xem 6.9A). **Lưu ý thêm:** API Keys section (lines 186-209) hiện không có handlers (`value`, `onChange`, button `onClick` đều thiếu) — cần wire inputs vào `settingsStore.apiKeys`, implement "Reveal" (toggle `type="password"/"text"`), và implement "Save" (call `PUT /api/settings`)
- `apps/web/src/screens/WelcomeScreen.tsx` — Giữ cho authenticated app (in-app onboarding). Extract TOPIC_PILLS ra constants file riêng.
- `apps/web/src/screens/HistoryScreen.tsx` — Xem xét: giờ chỉ show pools của authenticated user (data tự filter từ server). Không cần sửa logic nếu đã dùng `usePools()`.
- `apps/web/src/components/Sidebar.tsx` — Chỉ render khi authenticated
- `apps/web/package.json` — Thêm `@react-oauth/google`
- `apps/web/src/index.html` — Thêm meta tags (title, description)
- `apps/web/src/constants/topicPills.ts` — Extract từ WelcomeScreen, share với LandingPage

**Verify:**
- Landing page hiển thị cho anonymous
- Bootstrap loading state hiện logo khi `status === 'booting'` (xem 6.2A)
- Auth panel popup + redirect flow hoạt động
- Route gating: anonymous → landing, authenticated → /app
- Legacy routes redirect sang /app/*
- 401 → clear state → về landing
- Settings hiện Google profile thật
- Transition animation landing → app smooth (xem 6.2B)

### Phase 4C — Polish, Infra, E2E

**Mục tiêu:** Production-ready, E2E tests pass, infra deployed.

**Files sửa:**
- `apps/web/nginx.conf` — Thêm CSP headers + HSTS header (`Strict-Transport-Security: max-age=31536000; includeSubDomains`)
- `docker-compose.yml` — Thêm auth env vars cho server service
- `infra/secrets.ts` — Thêm Google OAuth secrets
- `infra/api.ts` — Thêm auth env vars vào Deployment
- `.github/workflows/deploy.yml` — Thêm Pulumi config set commands
- `e2e/tests/*.spec.ts` — Thêm auth mocks, update routes `/app/*`
- `e2e/pages/SetupPoolPage.ts` — Cập nhật nếu cần

**Files mới:**
- `e2e/lib/auth.ts` — Auth helper utilities: `setupAuthSession(request)`, `clearAuthSession(request)`, `injectAuthCookies(context, cookies)` — share giữa các test files (tránh duplicate setup code)
- `e2e/tests/auth.spec.ts` — Auth-specific E2E tests
- `e2e/tests/landing.spec.ts` — Landing page E2E tests
- `apps/web/src/screens/TermsPage.tsx` — Terms of Service placeholder (xem 8.11)
- `apps/web/src/screens/PrivacyPage.tsx` — Privacy Policy placeholder (xem 8.11)
- `docs/google-oauth-setup.md` — Setup guide

**Verify:**
- Toàn bộ E2E tests pass
- Docker Compose stack hoạt động với auth
- Production deploy thành công
- CSP không block Google SDK

---

## 12. Definition of Done

- Plan phản ánh đúng direction: landing public ở `/`, app auth ở `/app`.
- Plan bao gồm auth architecture, route map, ownership model, landing spec, test strategy, rollout strategy, và assumptions.
- Plan đã capture rõ các thay đổi cần có cho `apps/web`, `apps/server`, `packages/shared`, `e2e`, infra, và seed/reset flow.
- Plan đã chọn cụ thể thư viện (`google-auth-library`, `@react-oauth/google`, `cookie-parser`) và giải thích lý do.
- Plan đã đặc tả đầy đủ cookie config cho dev và prod (bảng 5.2A).
- Plan đã đặc tả session schema trong Redis (key format, value fields, TTL strategy).
- Plan đã đặc tả auth middleware chain position trong Express (5.2B).
- Plan đã đặc tả rate limiting cho auth endpoints (bảng 5.8).
- Plan đã đặc tả CSRF protection strategy (5.9).
- Plan đã đặc tả SSE + cookie behavior cho cả 3 môi trường dev (bảng 8.8).
- Plan đã đặc tả mobile popup fallback (6.7A).
- Plan đã đặc tả session expired mid-meeting UX (6.8A).
- Plan đã đặc tả Google user conflict resolution (4.5).
- Plan đã đặc tả account deletion cascade (4.6 + 5.4).
- Plan đã đặc tả inline auth panel design và error states (6.3A).
- Plan đã đặc tả landing page responsive, SEO, và accessibility (7.4).
- Plan đã đặc tả Docker Compose và Vite proxy auth config (8.6, 8.8).
- Plan đã đặc tả infra secrets update cho Pulumi và CI/CD (8.10).
- Plan đã đặc tả E2E mock templates và programmatic auth pattern (9.4).
- Plan đã đặc tả audit logging events và safe logging rules (5.10).
- Plan đã đặc tả CSP (Content Security Policy) cho Google Identity Services SDK (5.11).
- Plan đã xác nhận `framer-motion` đã có sẵn trong dependencies (5A.5).
- Plan đã ghi nhận worker process bypass auth middleware và lý do (4.4).
- Plan đã đặc tả thứ tự cascade deletion chính xác (4.6).
- Plan đã cover đầy đủ error states bao gồm consent denial và email conflict (6.3A).
- Plan đã đặc tả SSE connection cleanup khi account bị xóa (4.6).
- Plan đã đặc tả ownership filtering layer (route vs service) (4.4).
- Plan đã đặc tả `enabled` gate pattern cho React Query hooks (6.5).
- Plan đã chia implementation thành 3 sub-phases với file lists cụ thể (Section 11).

**Bổ sung từ multi-expert review (2026-03-15):**
- Plan đã đặc tả health check isolation khỏi auth middleware (5.2C).
- Plan đã chỉ rõ mounting strategy: tách `publicApiRouter` + `protectedApiRouter` (5.2B).
- Plan đã đặc tả bootstrap loading state UI (6.2A).
- Plan đã đặc tả transition animation landing ↔ app shell (6.2B).
- Plan đã chuyển `POST /api/auth/logout` sang protected (5.3).
- Plan đã đặc tả quy tắc CREATE operations phải set `userId` (4.4).
- Plan đã đặc tả race condition protection cho cascade delete (4.6).
- Plan đã đặc tả credentials cho CẢ `request()` VÀ `sendConversationMessageStream()` (6.7).
- Plan đã yêu cầu Terms of Service + Privacy Policy pages (8.11).
- Plan đã đặc tả auth kill-switch cho emergency rollback (8.12).
- Plan đã đặc tả HTTPS enforcement cho production (8.13).
- Plan đã ghi nhận nonce/PKCE considerations (5.4).
- Plan đã address multi-account scenario (6.6B).
- Plan đã đặc tả deploy sequence: reset trước deploy (8.4).
- Plan đã yêu cầu update existing integration tests cho auth (Phase 4A Verify).
- Plan đã yêu cầu TypeScript `express.d.ts` type extension (Phase 4A Files).
- Plan đã yêu cầu `mapPoolDocToShared` update (4.4, Phase 4A Files).
- Plan đã đặc tả delete account confirmation dialog (6.9A).
- Plan đã yêu cầu extract TOPIC_PILLS constant để share (7.2, Phase 4B).
- Plan đã yêu cầu HSTS header cho production (Phase 4C).

**Bổ sung từ code review chi tiết (2026-03-16):**
- Plan đã đặc tả `ApiError.unauthorized()` + `tooManyRequests()` cần thêm vào `errorHandler.ts` (GAP 1).
- Plan đã đặc tả ownership check explicit cho `PATCH /conversations/:id/link-meeting` — verify cả conversation.userId lẫn pool.userId (GAP 2).
- Plan đã clarify zombie recovery behavior khi cascade delete — an toàn vì `status='completed'` trước khi xóa (GAP 3).
- Plan đã đặc tả Redis reverse index `user:sessions:{userId}` cho O(1) session lookup khi delete account (GAP 4).
- Plan đã yêu cầu update `vitest.setup.ts` với mock auth env vars TRƯỚC khi thêm auth config schema (GAP 5).
- Plan đã list `Dialog.tsx` component vào Phase 4B files mới (GAP 6).
- Plan đã đặc tả API key section trong SettingsScreen cần wire handlers (GAP 7).
- Plan đã specify `QueryClient` defaultOptions + 401 handler location cụ thể trong `api.ts` (GAP 8).
- Plan đã specify error body parsing pattern cho `api.ts` `request()` và `sendConversationMessageStream()` (GAP 9).
- Plan đã thêm 429 rate limit error state vào auth panel error states (GAP 10).
- Plan đã thêm focus trap requirement vào accessibility spec (GAP 11).
- Plan đã clarify `AuthPanel.tsx` bao gồm cả Bottom Sheet logic — không tách thành 2 file (GAP 12).
- Plan đã yêu cầu reset script clear Redis session keys (GAP 13).
- Plan đã list `e2e/lib/auth.ts` helper utility vào Phase 4C files mới (GAP 14).

- Không có implementation code trong đợt cập nhật này; chỉ cập nhật tài liệu kế hoạch.
