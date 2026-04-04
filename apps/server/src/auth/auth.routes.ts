import { Router } from 'express';
import { redis } from '../lib/redis';
import { config } from '../config';
import { logger } from '../lib/logger';
import { User } from '../models';
import { ApiError } from '../middleware/errorHandler';
import { authMiddleware } from './auth.middleware';
import { verifyGoogleIdToken, buildGoogleOAuthUrl, exchangeCodeForTokens } from './google.service';
import {
  createSession,
  getSession,
  deleteSession,
  deleteAllUserSessions,
  buildSessionCookie,
} from './session.service';
import { googleExchangeSchema, testLoginSchema, sanitizeReturnTo } from './auth.schemas';
import { Pool, Conversation, Settings, Message } from '../models';
import crypto from 'node:crypto';

const router = Router();

// GET /api/auth/config — public
router.get('/config', (_req, res) => {
  const enabled = !!config.googleClientId;
  res.json(
    enabled
      ? { enabled: true, googleClientId: config.googleClientId }
      : { enabled: false }
  );
});

// GET /api/auth/session — public (returns anonymous if no session, not 401)
router.get('/session', async (req, res) => {
  const sessionId = req.cookies?.[config.authCookieName];
  if (!sessionId) {
    res.json({ status: 'anonymous' });
    return;
  }
  const session = await getSession(sessionId);
  if (!session) {
    res.json({ status: 'anonymous' });
    return;
  }
  res.json({
    status: 'authenticated',
    user: {
      id: session.userId,
      email: session.email,
      name: session.name,
      avatarUrl: session.avatarUrl,
    },
  });
});

// POST /api/auth/google/exchange — popup flow
router.post('/google/exchange', async (req, res, next) => {
  try {
    const parsed = googleExchangeSchema.safeParse(req.body);
    if (!parsed.success) return next(ApiError.badRequest('Invalid request body'));

    const googleUser = await verifyGoogleIdToken(parsed.data.credential);

    // Upsert user
    let user = await User.findOne({ googleSub: googleUser.googleSub });
    if (!user) {
      // Check email conflict (same email, different googleSub)
      const emailConflict = await User.findOne({ email: googleUser.email });
      if (emailConflict) {
        return next(ApiError.conflict('Email này đã được đăng ký bởi tài khoản Google khác'));
      }
      user = await User.create({
        googleSub: googleUser.googleSub,
        email: googleUser.email,
        name: googleUser.name,
        avatarUrl: googleUser.avatarUrl,
        authProvider: 'google',
        lastLoginAt: new Date(),
      });
    } else {
      if (user.email !== googleUser.email) {
        user.email = googleUser.email;
      }
      user.name = googleUser.name;
      user.avatarUrl = googleUser.avatarUrl;
      user.lastLoginAt = new Date();
      await user.save();
    }

    const authUser = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
    };
    const sessionId = await createSession(authUser);
    const cookie = buildSessionCookie(sessionId);

    res.cookie(cookie.name, cookie.value, cookie.options);
    logger.info('Login success (popup)', {
      userId: authUser.id,
      email: authUser.email,
      provider: 'google',
      method: 'popup',
    });
    res.json({ user: authUser });
  } catch (error) {
    if (error instanceof Error && error.message.includes('Invalid Google token')) {
      return next(ApiError.unauthorized('Authentication failed. Please try again.'));
    }
    next(error);
  }
});

// GET /api/auth/google/start — redirect flow
router.get('/google/start', async (req, res, next) => {
  try {
    const returnTo = sanitizeReturnTo(req.query.returnTo);
    const state = crypto.randomBytes(16).toString('hex');

    await redis.set(`oauth:state:${state}`, JSON.stringify({ returnTo }), 'EX', 600);

    const url = buildGoogleOAuthUrl(state);
    res.redirect(url);
  } catch (error) {
    next(error);
  }
});

// GET /api/auth/google/callback — redirect flow callback
router.get('/google/callback', async (req, res, next) => {
  try {
    const { code, state } = req.query;
    if (!code || !state) return next(ApiError.badRequest('Missing code or state'));

    const stateRaw = await redis.get(`oauth:state:${state}`);
    if (!stateRaw) return next(ApiError.badRequest('Invalid or expired state'));

    // One-time use — delete immediately
    await redis.del(`oauth:state:${state}`);
    const { returnTo } = JSON.parse(stateRaw);

    const googleUser = await exchangeCodeForTokens(code as string);

    let user = await User.findOne({ googleSub: googleUser.googleSub });
    if (!user) {
      const emailConflict = await User.findOne({ email: googleUser.email });
      if (emailConflict) {
        return res.redirect('/?error=email_conflict');
      }
      user = await User.create({
        ...googleUser,
        authProvider: 'google',
        lastLoginAt: new Date(),
      });
    } else {
      if (user.email !== googleUser.email) user.email = googleUser.email;
      user.name = googleUser.name;
      user.avatarUrl = googleUser.avatarUrl;
      user.lastLoginAt = new Date();
      await user.save();
    }

    const authUser = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
    };
    const sessionId = await createSession(authUser);
    const cookie = buildSessionCookie(sessionId);
    res.cookie(cookie.name, cookie.value, cookie.options);
    logger.info('Login success (redirect)', {
      userId: authUser.id,
      email: authUser.email,
      provider: 'google',
      method: 'redirect',
    });
    res.redirect(returnTo || '/app');
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/logout
router.post('/logout', async (req, res, next) => {
  try {
    const sessionId = req.cookies?.[config.authCookieName];
    if (sessionId) {
      const session = await getSession(sessionId);
      if (session) {
        await deleteSession(sessionId, session.userId);
        logger.info('Logout', { userId: session.userId });
      } else {
        // Session already expired — idempotent
        await redis.del(`session:${sessionId}`);
      }
    }
    res.clearCookie(config.authCookieName, { path: '/' });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/auth/account — protected
router.delete('/account', authMiddleware, async (req, res, next) => {
  try {
    const userId = req.user!.id;

    // Step 0: Set deletion flag (TTL 5 min) to block worker
    await redis.set(`user:deleting:${userId}`, '1', 'EX', 300);

    // Step 1: Find all pool IDs
    const pools = await Pool.find({ userId }).select('_id status');
    const poolIds = pools.map((p) => p._id);

    // Step 2: Set active pools to completed
    await Pool.updateMany({ userId, status: 'active' }, { $set: { status: 'completed' } });

    // Step 3: Delete messages
    await Message.deleteMany({ poolId: { $in: poolIds } });

    // Step 4: Delete pools
    await Pool.deleteMany({ userId });

    // Step 5: Delete conversations
    await Conversation.deleteMany({ userId });

    // Step 6: Delete settings
    await Settings.deleteMany({ userId });

    // Step 7: Delete user
    await User.findByIdAndDelete(userId);

    // Step 8: Clear all Redis sessions
    await deleteAllUserSessions(userId);

    // Step 9: Clear deletion flag
    await redis.del(`user:deleting:${userId}`);

    // Step 10: Clear cookie
    res.clearCookie(config.authCookieName, { path: '/' });

    logger.info('Account deleted', { userId, email: req.user!.email });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/test-login — dev/test only
router.post('/test-login', async (req, res, next) => {
  if (!config.authTestLoginEnable) {
    return next(ApiError.notFound());
  }
  try {
    const parsed = testLoginSchema.safeParse(req.body);
    if (!parsed.success) return next(ApiError.badRequest('email and name required'));

    const { email, name } = parsed.data;
    const user = await User.findOneAndUpdate(
      { email },
      {
        $set: {
          email,
          name,
          avatarUrl: '',
          authProvider: 'google',
          lastLoginAt: new Date(),
          googleSub: `test-${email}`,
        },
      },
      { new: true, upsert: true }
    );

    const authUser = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
    };
    const sessionId = await createSession(authUser);
    const cookie = buildSessionCookie(sessionId);
    res.cookie(cookie.name, cookie.value, cookie.options);
    res.json({ user: authUser });
  } catch (error) {
    next(error);
  }
});

export { router as authRouter };
