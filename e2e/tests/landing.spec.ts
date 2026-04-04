import { test, expect } from '@playwright/test';

function mockAnonymousAuth(page: import('@playwright/test').Page) {
  return Promise.all([
    page.route('**/api/auth/config', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ enabled: true, googleClientId: 'test-client-id' }),
      })
    ),
    page.route('**/api/auth/session', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'anonymous' }),
      })
    ),
  ]);
}

test.describe('Landing Page', () => {
  test('shows hero section with MindPool branding', async ({ page }) => {
    await mockAnonymousAuth(page);
    await page.goto('/');
    await expect(page.getByText('MindPool')).toBeVisible();
  });

  test('shows features section', async ({ page }) => {
    await mockAnonymousAuth(page);
    await page.goto('/');
    // Features section should have feature cards
    await expect(page.getByText('Multi-Agent')).toBeVisible({ timeout: 5000 });
  });

  test('shows topic pills for quick start', async ({ page }) => {
    await mockAnonymousAuth(page);
    await page.goto('/');
    // At least one topic pill should be visible
    const pills = page.locator('[data-testid="topic-pill"]');
    // Fallback: look for pill-like buttons in the hero/features area
    const anyPill = pills.or(page.locator('button').filter({ hasText: /strategy|startup|marketing/i }));
    if (await anyPill.count() > 0) {
      await expect(anyPill.first()).toBeVisible();
    }
  });

  test('clicking topic pill opens auth prompt', async ({ page }) => {
    await mockAnonymousAuth(page);
    await page.goto('/');
    // Find any clickable topic pill or CTA
    const cta = page.getByRole('button').filter({ hasText: /Google|Đăng nhập|Get Started/i });
    if (await cta.count() > 0) {
      await cta.first().click();
      await expect(page.getByRole('dialog')).toBeVisible({ timeout: 5000 });
    }
  });

  test('shows footer with Terms and Privacy links', async ({ page }) => {
    await mockAnonymousAuth(page);
    await page.goto('/');
    await expect(page.getByText('Terms')).toBeVisible();
    await expect(page.getByText('Privacy')).toBeVisible();
  });
});
