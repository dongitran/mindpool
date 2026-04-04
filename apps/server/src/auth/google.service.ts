import { OAuth2Client } from 'google-auth-library';
import { config } from '../config';

const client = new OAuth2Client(config.googleClientId);

export interface GoogleUserInfo {
  googleSub: string;
  email: string;
  name: string;
  avatarUrl: string;
}

export async function verifyGoogleIdToken(idToken: string): Promise<GoogleUserInfo> {
  const ticket = await client.verifyIdToken({
    idToken,
    audience: config.googleClientId,
  });
  const payload = ticket.getPayload();
  if (!payload?.sub || !payload?.email) {
    throw new Error('Invalid Google token payload');
  }
  return {
    googleSub: payload.sub,
    email: payload.email,
    name: payload.name || payload.email,
    avatarUrl: payload.picture || '',
  };
}

export function buildGoogleOAuthUrl(state: string): string {
  const redirectUri = `${config.appOrigin}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: config.googleClientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    access_type: 'offline',
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export async function exchangeCodeForTokens(code: string): Promise<GoogleUserInfo> {
  const redirectUri = `${config.appOrigin}/api/auth/google/callback`;
  const oauth2Client = new OAuth2Client(
    config.googleClientId,
    config.googleClientSecret,
    redirectUri
  );
  const { tokens } = await oauth2Client.getToken(code);
  if (!tokens.id_token) throw new Error('No id_token in response');

  const ticket = await oauth2Client.verifyIdToken({
    idToken: tokens.id_token,
    audience: config.googleClientId,
  });
  const payload = ticket.getPayload();
  if (!payload?.sub || !payload?.email) throw new Error('Invalid token payload');

  return {
    googleSub: payload.sub,
    email: payload.email,
    name: payload.name || payload.email,
    avatarUrl: payload.picture || '',
  };
}
