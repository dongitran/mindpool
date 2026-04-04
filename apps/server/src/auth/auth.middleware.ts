import type { Request, Response, NextFunction } from 'express';
import { getSession } from './session.service';
import { ApiError } from '../middleware/errorHandler';
import { config } from '../config';
import type { AuthUser } from '@mindpool/shared';

const BYPASS_USER: AuthUser = {
  id: 'bypass',
  email: 'bypass@mindpool.local',
  name: 'Bypass User',
  avatarUrl: '',
};

export async function authMiddleware(req: Request, _res: Response, next: NextFunction): Promise<void> {
  // Kill-switch for emergency rollback
  if (config.authBypass) {
    req.user = BYPASS_USER;
    req.sessionId = 'bypass';
    return next();
  }

  const sessionId = req.cookies?.[config.authCookieName];
  if (!sessionId) return next(ApiError.unauthorized());

  const session = await getSession(sessionId);
  if (!session) {
    return next(ApiError.unauthorized('Session expired or invalid'));
  }

  req.user = {
    id: session.userId,
    email: session.email,
    name: session.name,
    avatarUrl: session.avatarUrl,
  };
  req.sessionId = sessionId;
  next();
}
