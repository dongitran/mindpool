import { test, expect } from '@playwright/test';
import { mockAuthRoutes } from '../lib/auth';

test.describe('History', () => {
  test('should show history screen when clicking All Pools', async ({ page }) => {
    await mockAuthRoutes(page);

    await page.route('**/api/pools', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], nextCursor: null }),
      });
    });
    await page.route('**/api/conversations', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], nextCursor: null }),
      });
    });
    await page.route('**/api/settings', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({}),
      });
    });

    await page.goto('/app');
    await page.click('text=All Pools');
    await expect(page.getByText('Your Mindpools')).toBeVisible();
  });
});
