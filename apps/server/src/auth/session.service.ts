import crypto from 'node:crypto';
import { redis } from '../lib/redis';
import { config } from '../config';
import type { AuthUser } from '@mindpool/shared';

const TTL_SECONDS = config.authSessionTtlDays * 86400;

export interface SessionData {
  userId: string;
  email: string;
  name: string;
  avatarUrl: string;
  createdAt: string;
}

export function generateSessionId(): string {
  return crypto.randomBytes(32).toString('hex');
}

export async function createSession(user: AuthUser): Promise<string> {
  const sessionId = generateSessionId();
  const data: SessionData = {
    userId: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    createdAt: new Date().toISOString(),
  };

  const key = `session:${sessionId}`;
  await redis.set(key, JSON.stringify(data), 'EX', TTL_SECONDS);

  // Reverse index for O(1) lookup during account deletion
  await redis.sadd(`user:sessions:${user.id}`, sessionId);

  return sessionId;
}

export async function getSession(sessionId: string): Promise<SessionData | null> {
  const raw = await redis.get(`session:${sessionId}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionData;
  } catch {
    return null;
  }
}

export async function deleteSession(sessionId: string, userId: string): Promise<void> {
  await redis.del(`session:${sessionId}`);
  await redis.srem(`user:sessions:${userId}`, sessionId);
}

export async function deleteAllUserSessions(userId: string): Promise<void> {
  const sessionIds = await redis.smembers(`user:sessions:${userId}`);
  if (sessionIds.length > 0) {
    const keys = sessionIds.map((id) => `session:${id}`);
    await redis.del(...keys);
  }
  await redis.del(`user:sessions:${userId}`);
}

export function buildSessionCookie(sessionId: string) {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    name: config.authCookieName,
    value: sessionId,
    options: {
      httpOnly: true as const,
      secure: isProduction,
      sameSite: 'lax' as const,
      path: '/',
      maxAge: TTL_SECONDS * 1000,
    },
  };
}
