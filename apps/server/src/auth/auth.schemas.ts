import { z } from 'zod';

export const googleExchangeSchema = z.object({
  credential: z.string().min(1),
});

export const testLoginSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
});

export function sanitizeReturnTo(returnTo: unknown): string {
  if (typeof returnTo !== 'string') return '/app';
  if (!returnTo.startsWith('/app')) return '/app';
  // Block protocol injection
  if (returnTo.startsWith('//') || /[<>'"]/g.test(returnTo)) return '/app';
  return returnTo;
}
