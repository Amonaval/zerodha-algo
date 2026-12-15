import { test, expect } from '@playwright/test';
const origin = 'http://127.0.0.1:5190';

test.beforeEach(async ({ context }) => {
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    // Intercept the provider navigation, never contact the real provider.
    if (url.origin === 'https://fixture.supabase.co' && url.pathname === '/auth/v1/authorize') {
      return route.fulfill({ status: 302, headers: { location: origin + '/account/callback?code=fixture-code' } });
    }
    return route.abort();
  });
});
test('built account screen supports email code, reload, locked workspace and sign-out', async ({ page }) => {
  await page.goto(origin + '/account');
  await expect(page.getByRole('heading', { name: 'Sign in to EquitySaar' })).toBeVisible();
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.getByLabel(/Email address for code/).fill('fixture@example.invalid');
  await page.getByRole('button', { name: 'Send sign-in code' }).click();
  await page.getByLabel(/Sign-in code/).fill('123456');
  await page.getByRole('button', { name: 'Verify code' }).click();
  await expect(page.getByRole('heading', { name: 'Account verified' })).toBeVisible();
  await expect(page.getByText(/workspace is not ready/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Account verified' })).toBeVisible();
  expect((await page.request.get(origin + '/api/portfolio')).status()).toBe(404);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByText('Signed out.', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
});
test('built Google entry completes a mocked PKCE callback without legacy access', async ({ page }) => {
  await page.goto(origin + '/account');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('heading', { name: 'Account verified' })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/account');
  expect(new URL(page.url()).search).toBe('');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByText('Signed out.', { exact: true })).toBeVisible();
  await page.goto(origin + '/account/callback?code=fixture-code');
  await expect(page.getByText(/Google sign-in could not finish/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Account verified' })).toHaveCount(0);
});

test('built password sign-in rejects wrong credentials and restores verified account', async ({ page }) => {
  await page.goto(origin + '/account');
  await page.getByLabel(/^Email address\s*\*?$/).fill('fixture@example.invalid');
  await page.getByLabel(/Password/).fill('wrong-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText(/Sign-in failed/)).toBeVisible();
  await page.getByLabel(/Password/).fill('fixture-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Account verified' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Account verified' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByText('Signed out.', { exact: true })).toBeVisible();
});
