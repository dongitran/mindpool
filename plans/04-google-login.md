# 🔐 Plan 04 — Google Login Integration

> **Mục tiêu:** Bổ sung Google Login cho Mindpool theo hướng an toàn, đồng bộ với kiến trúc hiện tại, và nâng app từ single-user/global mode sang user-scoped mode.
> **Scope của plan này:** Chỉ mô tả kế hoạch triển khai. Không bao gồm code implementation trong tài liệu này.

---

## 1. Product Direction

### Trạng thái hiện tại
- App chưa có auth.
- Tất cả users đều dùng chung dữ liệu `Conversation`, `Pool`, `Settings`.
- `Settings` hiện hardcode `userId: 'default'`.
- Landing page, setup chat, meeting room, history, settings đều mở tự do.
- Sidebar và settings đang hiển thị profile giả lập.

### Mục tiêu sau khi hoàn thành
- User đăng nhập bằng Google trước khi dùng các khu vực cá nhân.
- Landing `/` vẫn public để giữ onboarding nhẹ và hợp với UX hiện tại.
- Các vùng cần auth:
  - setup chat
  - meeting room
  - history
  - settings
  - conversations list
  - pools list
  - SSE stream
- Dữ liệu chuyển sang `user-scoped`.
- Không migrate dữ liệu cũ. Dọn sạch dữ liệu cũ trước rollout auth.

### Quyết định sản phẩm đã khóa
- Auth flow chính: `Popup + httpOnly session cookie`
- Fallback: `Redirect OAuth`
- Landing page vẫn public
- Không hỗ trợ guest mode
- Scope v1 chỉ làm `Google Login`, chưa thêm email/password

---

## 2. Architecture Overview

### Auth flow chính
1. Web gọi `GET /api/auth/config` để lấy runtime auth config.
2. Landing render nút Google login bằng Google Identity Services.
3. User đăng nhập thành công qua popup, frontend nhận Google credential.
4. Frontend gửi credential lên `POST /api/auth/google/exchange`.
5. Server verify Google ID token.
6. Server upsert user, tạo Redis session, set cookie `httpOnly`.
7. Frontend gọi lại `GET /api/auth/session` để hydrate current user.
8. App redirect user về `returnTo` trước đó nếu có.

### Fallback flow
1. User bấm fallback login.
2. Browser điều hướng tới `GET /api/auth/google/start`.
3. Server redirect sang Google OAuth.
4. Google callback về `GET /api/auth/google/callback`.
5. Server exchange code, verify user, tạo session, set cookie.
6. Server redirect về route hợp lệ trong app.

### Session strategy
- Không dùng JWT lưu ở browser.
- Dùng opaque session ID lưu trong Redis.
- Cookie:
  - `httpOnly`
  - `SameSite=Lax`
  - `Secure=true` ở production
- Session TTL cấu hình qua env.

### Lý do chọn hướng này
- Hợp với SPA hiện tại, không cần refactor routing framework.
- Giảm rủi ro bảo mật so với lưu token ở localStorage/sessionStorage.
- Tận dụng Redis sẵn có trong hệ thống.
- Dễ revoke session khi logout.

---

## 3. Data Model Changes

### Shared types mới
Thêm trong `packages/shared`:
- `AuthUser`
- `AuthSessionStatus`
- `AuthConfig`

### User model mới
Tạo `User` model ở server với tối thiểu:
- `_id`
- `googleSub`
- `email`
- `name`
- `avatarUrl`
- `authProvider`
- `lastLoginAt`
- `createdAt`
- `updatedAt`

### Ownership fields
Thêm `userId` vào:
- `Conversation`
- `Pool`
- `Settings`

### Không đổi
- `Message` không cần `userId` vì đã đi theo `poolId`
- Built-in `Agent` vẫn global/shared

### Index cần bổ sung
- `User.googleSub` unique
- `User.email` unique
- `Conversation(userId, updatedAt)`
- `Pool(userId, updatedAt)`
- `Pool(userId, status)`
- `Settings.userId` unique

---

## 4. Backend Work Plan

### 4.1 Auth module
Tạo `apps/server/src/auth/` gồm:
- `auth.routes.ts`
- `auth.service.ts`
- `session.service.ts`
- `auth.middleware.ts`
- `google.service.ts`
- `auth.types.ts`

### 4.2 API endpoints mới
Public endpoints:
- `GET /api/auth/config`
- `POST /api/auth/google/exchange`
- `GET /api/auth/google/start`
- `GET /api/auth/google/callback`
- `GET /api/auth/session`
- `POST /api/auth/logout`

### 4.3 Protect existing endpoints
Áp `requireAuth` cho:
- `/api/conversations/*`
- `/api/pool/*`
- `/api/pools`
- `/api/settings`
- `/api/stream/:poolId`

Giữ public:
- `/health`
- `/api/health`
- `/api/auth/*`

### 4.4 Authorization rules
- Chỉ query dữ liệu thuộc `req.user.id`
- Với resource không thuộc user hiện tại:
  - trả `404` thay vì `403`
- Khi tạo pool từ conversation:
  - phải verify `conversation.userId === req.user.id`
- SSE chỉ cho mở nếu pool thuộc user hiện tại

### 4.5 Settings behavior
- Bỏ hoàn toàn `userId: 'default'`
- Khi user login lần đầu:
  - tạo settings mặc định cho user đó nếu chưa có
- `GET /api/settings` và `PUT /api/settings` phải dùng `req.user.id`

### 4.6 Input validation và security
- Validate body/query/params bằng Zod cho auth endpoints mới
- Validate `returnTo`:
  - chỉ chấp nhận relative path hợp lệ
  - không cho external redirect
- Không log credential, token, cookie value, secret
- Không expose stack trace trong API response

---

## 5. Frontend Work Plan

### 5.1 Auth state
Tạo `authStore` để quản lý:
- `user`
- `status`
- `authConfig`
- `isAuthenticated`
- `pendingReturnTo`
- `bootstrapSession()`
- `loginWithGoogle()`
- `logout()`

### 5.2 App bootstrap
Khi app mount:
1. gọi `/api/auth/config`
2. gọi `/api/auth/session`
3. chỉ bật queries protected khi auth bootstrap xong

### 5.3 Route guard
Không refactor sang React Router.

Giữ routing hiện tại dựa trên app store, nhưng thêm auth gate:
- `/` luôn public
- `/chat/*` yêu cầu login
- `/meeting/*` yêu cầu login
- `history` yêu cầu login
- `settings` yêu cầu login

Nếu user chưa login mà vào route protected:
- lưu `returnTo`
- quay về landing
- mở auth prompt

### 5.4 UX thay đổi
Landing:
- chưa login: CTA là `Tiếp tục với Google`
- đã login: CTA là `Tạo Mindpool đầu tiên`

Sidebar:
- chưa login:
  - chỉ hiện brand
  - hiện CTA login
  - không load conversations/pools
- đã login:
  - hoạt động như hiện tại

Settings:
- thay profile fake bằng profile Google thật
- hiển thị `name`, `email`, `avatar`
- thêm nút `Đăng xuất`

### 5.5 API client behavior
`lib/api.ts` cần:
- chuẩn hóa xử lý `401`
- khi session hết hạn:
  - clear auth store
  - clear query cache
  - reset meeting/settings/app state liên quan
  - đưa user về landing

### 5.6 Protected data loading
Chỉ load khi authenticated:
- conversations query
- pools query
- getPool
- sendConversationMessage
- createPool
- sendPoolMessage
- SSE connection

---

## 6. Config and Infra Changes

### Server env mới
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `APP_ORIGIN`
- `AUTH_COOKIE_NAME`
- `AUTH_SESSION_TTL_DAYS`

### Files cần cập nhật
- `.env.example`
- `docker-compose.yml`
- `apps/server/src/config/index.ts`
- `infra/secrets.ts`
- `infra/api.ts`
- workflow deploy
- README

### Google OAuth setup docs cần ghi rõ
- Authorized JavaScript origins:
  - local dev Vite
  - local Docker nginx
  - production host
- Redirect URI:
  - `/api/auth/google/callback`

---

## 7. Reset and Rollout Plan

Theo quyết định hiện tại, không migrate dữ liệu cũ.

### Bước rollout
1. Xóa dữ liệu cũ:
   - conversations
   - pools
   - messages
   - settings
2. Giữ lại hoặc seed lại built-in agents
3. Deploy auth
4. User đầu tiên đăng nhập sẽ được tạo profile + settings mới

### Seed script
`scripts/seed-db.ts` cần đổi thành:
- chỉ upsert built-in agents
- không tạo `Settings` mặc định global nữa

---

## 8. Testing Plan

### Server unit/integration
- verify Google token hợp lệ
- reject token không hợp lệ
- tạo Redis session
- logout hủy session
- `401` khi thiếu cookie
- `404` khi truy cập resource không thuộc owner
- auto-create settings cho user mới
- validate `returnTo`

### Web unit
- `authStore.bootstrapSession`
- lưu và restore `returnTo`
- guard route protected khi chưa login
- clear state khi nhận `401`
- không mở SSE khi chưa authenticated

### E2E
- landing public vẫn hoạt động
- login xong vào setup được
- login xong vào meeting được
- reload vẫn giữ session
- logout xong không vào được setup/history/settings
- deep-link `/meeting/:id` khi chưa login sẽ quay về landing rồi trở lại sau login

### Test mocks hiện có cần update
Các test frontend/E2E đang mock API hiện tại sẽ cần mock thêm:
- `/api/auth/config`
- `/api/auth/session`

---

## 9. Risks and Notes

### Kỹ thuật
- SSE hiện reconnect tự động; cần tránh loop vô hạn khi session đã hết hạn.
- `settingsStore` đang persist local; cần reset hoặc scope theo user để tránh leak state giữa accounts.
- `App.tsx` hiện load conversations/pools ngay khi mount; cần chặn trước khi auth bootstrap xong.

### UX
- Login popup có thể bị browser chặn, nên fallback redirect là bắt buộc.
- Landing public phải vẫn giữ được cảm giác onboarding nhanh, không biến thành màn login cứng.

### Security
- Không lưu Google token ở localStorage
- Không cho open redirect qua `returnTo`
- Không log token/cookie/secret

---

## 10. Definition of Done

- Có file plan `plans/04-google-login.md`
- Google login hoạt động với popup flow
- Redirect fallback hoạt động
- Session giữ được sau reload
- Landing vẫn public
- Setup/meeting/history/settings bị chặn nếu chưa login
- Dữ liệu `Conversation`, `Pool`, `Settings` được user-scope
- SSE chỉ stream đúng owner
- Profile fake trong settings được thay bằng profile Google thật
- `.env.example`, README, Docker/infra config được cập nhật đủ để triển khai
- Test unit/integration/E2E liên quan được cập nhật
