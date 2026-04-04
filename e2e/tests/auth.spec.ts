import { test, expect } from '@playwright/test';
import { mockAuthRoutes } from '../lib/auth';

test.describe('Auth Flow', () => {
  test('unauthenticated user sees landing page at /', async ({ page }) => {
    // Mock auth as anonymous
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
        body: JSON.stringify({ status: 'anonymous' }),
      })
    );

    await page.goto('/');
    // Landing page should be visible
    await expect(page.getByText('MindPool')).toBeVisible();
    // Should NOT see the sidebar (app shell)
    await expect(page.getByText('New Pool')).not.toBeVisible();
  });

  test('unauthenticated user accessing /app → stays on landing', async ({ page }) => {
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
        body: JSON.stringify({ status: 'anonymous' }),
      })
    );

    await page.goto('/app');
    // Should see landing, not app shell
    await expect(page.getByText('New Pool')).not.toBeVisible();
  });

  test('authenticated user sees app shell at /app', async ({ page }) => {
    await mockAuthRoutes(page);

    await page.route('**/api/pools', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], nextCursor: null }),
      })
    );
    await page.route('**/api/conversations', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], nextCursor: null }),
      })
    );
    await page.route('**/api/settings', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({}),
      })
    );

    await page.goto('/app');
    // App shell with sidebar should be visible
    await expect(page.getByText('New Pool')).toBeVisible();
  });

  test('unauthenticated deep link /app/meeting/:id → opens auth prompt', async ({ page }) => {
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
        body: JSON.stringify({ status: 'anonymous' }),
      })
    );

    await page.goto('/app/meeting/abc123');
    // Auth prompt dialog should open
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 5000 });
  });

  test('GET /api/auth/config returns auth config', async ({ page }) => {
    await mockAuthRoutes(page);
    const response = await page.request.get('/api/auth/config');
    // With mocked routes, should return the mock config
    expect(response.ok()).toBeTruthy();
  });
});
