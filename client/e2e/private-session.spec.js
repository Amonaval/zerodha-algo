import { test, expect } from '@playwright/test';

const origin = 'http://127.0.0.1:5189';
const guestButton = page => page.getByRole('button', { name: /Just let me explore/ });
async function guest(page) {
  await page.goto('/');
  await guestButton(page).click();
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
}

test.beforeEach(async ({ context }) => {
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method())) return route.continue();
    if (url.pathname === '/api/access/guest' || url.pathname === '/api/events' ||
        /^\/api\/profiles\/guest-[a-f0-9]+\/watchlist(?:\/[^/]+)?$/.test(url.pathname) ||
        /^\/api\/portfolio\/holdings(?:\/[^/]+)?$/.test(url.pathname)) return route.continue();
    return route.abort();
  });
});

test('confirmed writes survive navigation and a replacement account sees its own watchlist', async ({ page }) => {
  await guest(page);
  await page.getByRole('link', { name: 'My Stocks', exact: true }).click();
  await expect(page.getByText('5 of 25 symbols used.', { exact: false })).toBeVisible();
  await page.getByLabel('Add NSE symbol (e.g. INFY)').fill('WIPRO');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove WIPRO' })).toBeVisible();
  await page.getByRole('link', { name: 'Today', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'My Stocks', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove WIPRO' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Remove WIPRO' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(guestButton(page)).toBeVisible();
  await guest(page);
  await page.getByRole('link', { name: 'My Stocks', exact: true }).click();
  await expect(page.getByText('5 of 25 symbols used.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove WIPRO' })).toHaveCount(0);
});

test('holdings write, reload and quantity update preserve authoritative values', async ({ page }) => {
  await guest(page);
  await page.goto('/portfolio');
  await expect(page.getByRole('heading', { name: 'Portfolio intelligence' })).toBeVisible();
  await page.getByLabel('NSE symbol', { exact: true }).fill('INFY');
  await page.getByLabel('Quantity', { exact: true }).fill('7');
  await page.getByLabel('Avg buy price (₹)', { exact: true }).fill('1234.5');
  await page.getByRole('button', { name: 'Add / update' }).click();
  await expect(page.getByText('INFY · 7 @ ₹1234.5', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByText('INFY · 7 @ ₹1234.5', { exact: true }).click();
  await expect(page.getByLabel('Quantity', { exact: true })).toHaveValue('7');
  await page.getByLabel('Quantity', { exact: true }).fill('8');
  await page.getByRole('button', { name: 'Add / update' }).click();
  await expect(page.getByText('INFY · 8 @ ₹1234.5', { exact: true })).toBeVisible();
  await expect(page.getByText('INFY · 7 @ ₹1234.5', { exact: true })).toHaveCount(0);
});

test('unconfirmed server mode cannot load a private screen', async ({ page }) => {
  await guest(page);
  let reads = 0;
  await page.route('**/api/today?**', route => { reads++; return route.continue(); });
  await page.route('**/api/demo/mode', route => route.fulfill({ status: 200, json: { success: true } }));
  await page.reload();
  await expect(page.getByText(/Could not confirm the server data mode/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toHaveCount(0);
  expect(reads).toBe(0);
});

test('all existing production routes render their headings and core pages fit each viewport', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await guest(page);
  const routes = [
    ['/', 'Today'], ['/my-stocks', 'My Stocks'], ['/portfolio', 'Portfolio intelligence'],
    ['/dashboard', 'Trading dashboard'], ['/filter', 'Stock filter'],
    ['/strategies', 'Strategy builder'], ['/settings', 'Profile & settings'],
    ['/trades', 'Trade history'], ['/radar', 'Order flow radar'], ['/scanner', 'Market scanner'],
    ['/heatmap', 'Sector heatmap'], ['/alerts', 'Alerts'], ['/journal', 'Trade journal'],
    ['/backtest', 'Backtesting'], ['/opportunities', 'Research priority'], ['/attribution', 'Performance attribution']
  ];
  for (const [path, heading] of routes) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  }
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ['light', 'dark']) {
      await page.evaluate(mode => localStorage.setItem('algox.colorMode', mode), theme);
      for (const [path, heading] of routes.slice(0, 3)) {
        await page.goto(path);
        await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      }
    }
  }
  expect(errors).toEqual([]);
});

test('sign-out in another tab invalidates the existing session', async ({ page, context }) => {
  await guest(page);
  const second = await context.newPage();
  await second.goto('/my-stocks');
  await expect(second.getByRole('heading', { name: 'My Stocks', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(guestButton(second)).toBeVisible();
  await expect(second.getByRole('heading', { name: 'My Stocks', exact: true })).toHaveCount(0);
});
