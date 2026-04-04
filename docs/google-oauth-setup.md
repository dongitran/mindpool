# Google OAuth Setup Guide

## 1. Create Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the **Google Identity** API

## 2. Configure OAuth Consent Screen

1. Navigate to **APIs & Services > OAuth consent screen**
2. Choose **External** user type
3. Fill in:
   - App name: `MindPool`
   - User support email: your email
   - Authorized domains: your production domain (e.g., `mindpool.app`)
   - Developer contact email: your email
4. Add scopes: `openid`, `email`, `profile`
5. Add test users if app is in "Testing" status

## 3. Create OAuth 2.0 Credentials

1. Navigate to **APIs & Services > Credentials**
2. Click **Create Credentials > OAuth client ID**
3. Application type: **Web application**
4. Name: `MindPool Web`
5. Authorized JavaScript origins:
   - `http://localhost:3000` (dev)
   - `http://localhost:5173` (Vite dev)
   - `https://your-production-domain.com`
6. Authorized redirect URIs:
   - `http://localhost:3000/api/auth/google/callback` (dev)
   - `https://your-production-domain.com/api/auth/google/callback` (prod)
7. Copy the **Client ID** and **Client Secret**

## 4. Configure Environment Variables

### Local Development

Add to `.env`:

```env
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
APP_ORIGIN=http://localhost:3000
AUTH_COOKIE_NAME=mp_sid
AUTH_SESSION_TTL_DAYS=7
AUTH_TEST_LOGIN_ENABLE=true
AUTH_BYPASS=false
```

### Production (GitHub Secrets)

Set these repository secrets:

- `MINDPOOL_GOOGLE_CLIENT_ID`
- `MINDPOOL_GOOGLE_CLIENT_SECRET`

The deploy workflow passes them to Pulumi which injects them as K8s secrets.

## 5. Auth Flows

### Popup Flow (Primary)

1. User clicks "Sign in with Google" button
2. Google popup opens, user consents
3. Frontend receives ID token (credential)
4. Frontend POSTs to `POST /api/auth/google/exchange`
5. Server verifies token, upserts user, creates session
6. Server sets `mp_sid` HTTP-only cookie

### Redirect Flow (Fallback)

Used when popups are blocked (e.g., mobile browsers):

1. Server redirects to `GET /api/auth/google/start`
2. Google OAuth consent page
3. Callback to `GET /api/auth/google/callback`
4. Server exchanges code for tokens, creates session
5. Redirects to `/app`

## 6. Testing

### E2E Tests

E2E tests use `AUTH_TEST_LOGIN_ENABLE=true` which exposes `POST /api/auth/test-login` to create sessions without Google OAuth.

### Local Development

Set `AUTH_BYPASS=true` to skip authentication entirely (all requests use a bypass user). Only use this for rapid prototyping.

## 7. Account Deletion

Users can delete their account from Settings. This cascade deletes:

1. All pools and their messages
2. All conversations
3. User settings
4. The user record
5. All Redis sessions
