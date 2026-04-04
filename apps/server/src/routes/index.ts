import { Router } from 'express';
import { authRouter } from '../auth/auth.routes';
import { authMiddleware } from '../auth/auth.middleware';
import { conversationsRouter } from './conversations';
import { poolRouter } from './pool';
import { streamRouter } from './stream';
import { settingsRouter } from './settings';

// Public routes (no auth required)
export const publicApiRouter = Router();
publicApiRouter.use('/auth', authRouter);

// Protected routes (auth required)
export const protectedApiRouter = Router();
protectedApiRouter.use(authMiddleware);
protectedApiRouter.use('/conversations', conversationsRouter);
protectedApiRouter.use('/', poolRouter);
protectedApiRouter.use('/stream', streamRouter);
protectedApiRouter.use('/settings', settingsRouter);
