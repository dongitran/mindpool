import type { Page, APIRequestContext, BrowserContext } from '@playwright/test';

const MOCK_USER = {
  id: 'e2e-test-user-id',
  email: 'e2e@test.com',
  name: 'E2E User',
  avatarUrl: '',
};

/**
 * Mock auth API routes so the frontend thinks the user is authenticated.
 * Call this before navigating to any page.
 */
export async function mockAuthRoutes(page: Page) {
  await page.route('**/api/auth/config', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ enabled: true, googleClientId: 'test-client-id' }),
    })
  );

  await page.route('**/api/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ status: 'authenticated', user: MOCK_USER }),
    })
  );
}

/**
 * Set up a real auth session via test-login endpoint (for integration E2E tests
 * running against a real server with AUTH_TEST_LOGIN_ENABLE=true).
 */
export async function setupAuthSession(request: APIRequestContext) {
  const response = await request.post('/api/auth/test-login', {
    data: { email: 'e2e@test.com', name: 'E2E User' },
  });
  const body = await response.json();
  const cookieHeader = response.headers()['set-cookie'];
  return { user: body.user, cookieHeader };
}

/**
 * Inject auth cookies into a browser context (for integration E2E tests).
 */
export async function injectAuthCookies(context: BrowserContext, cookieHeader: string, baseUrl: string) {
  const url = new URL(baseUrl);
  const cookies = cookieHeader.split(',').map((c) => {
    const [nameValue] = c.trim().split(';');
    const [name, value] = nameValue.split('=');
    return {
      name: name.trim(),
      value: value.trim(),
      domain: url.hostname,
      path: '/',
    };
  });
  await context.addCookies(cookies);
}
