import { test, expect } from '@playwright/test';

const origin = 'http://127.0.0.1:5189';
const guestButton = page => page.getByRole('button', { name: /Just let me explore/ });
async function guest(page) {
  await page.goto('/');
  const started=performance.now();
  await guestButton(page).click();
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
  await page.getByRole('button',{name:'Prices & filings',exact:true}).click();
  await expect(page.getByText(/Shared feed covers [1-9].* return histories/)).toBeVisible();
  console.log('Built guest entry to Today with observations (ms)',Math.round(performance.now()-started));
}

test.beforeEach(async ({ context }) => {
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method())) return route.continue();
    if (/^\/api\/paper\/trades(?:\/paper-[a-f0-9]+|\/paper_[a-f0-9]+)?(?:\/close)?$/.test(url.pathname) ||
        url.pathname === '/api/access/guest' || url.pathname === '/api/events' ||
        /^\/api\/profiles\/guest-[a-f0-9]+\/watchlist(?:\/[^/]+)?$/.test(url.pathname) ||
        /^\/api\/portfolio\/holdings(?:\/[^/]+)?$/.test(url.pathname)) return route.continue();
    return route.abort();
  });
});

test('confirmed writes survive navigation and a replacement account sees its own watchlist', async ({ page }) => {
  await guest(page);
  await page.getByRole('navigation').getByRole('link', { name: 'Watchlist', exact: true }).click();
  await expect(page.getByText('5 of 25 symbols used.', { exact: false })).toBeVisible();
  await page.getByLabel('Add NSE symbol (e.g. INFY)').fill('WIPRO');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove WIPRO' })).toBeVisible();
  await page.getByRole('link', { name: 'Today', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
  await page.getByRole('navigation').getByRole('link', { name: 'Watchlist', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove WIPRO' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Remove WIPRO' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(guestButton(page)).toBeVisible();
  await guest(page);
  await page.getByRole('navigation').getByRole('link', { name: 'Watchlist', exact: true }).click();
  await expect(page.getByText('5 of 25 symbols used.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove WIPRO' })).toHaveCount(0);
});

test('holdings write, reload and quantity update preserve authoritative values', async ({ page }) => {
  await guest(page);
  await page.goto('/portfolio');
  await expect(page.getByRole('heading', { name: 'Portfolio intelligence' })).toBeVisible();
  await page.getByText('Manage saved manual and CSV holdings',{exact:true}).click();
  await page.getByLabel('NSE symbol', { exact: true }).fill('INFY');
  await page.getByLabel('Quantity', { exact: true }).fill('7');
  await page.getByLabel('Avg buy price (₹)', { exact: true }).fill('1234.5');
  await page.getByRole('button', { name: 'Add / update' }).click();
  await expect(page.getByText('INFY · 7 @ ₹1234.5', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByText('Manage saved manual and CSV holdings',{exact:true}).click();
  await page.getByText('INFY · 7 @ ₹1234.5', { exact: true }).click();
  await expect(page.getByLabel('Quantity', { exact: true })).toHaveValue('7');
  await page.getByLabel('Quantity', { exact: true }).fill('8');
  await page.getByRole('button', { name: 'Add / update' }).click();
  await expect(page.getByText('INFY · 8 @ ₹1234.5', { exact: true })).toBeVisible();
  await expect(page.getByText('INFY · 7 @ ₹1234.5', { exact: true })).toHaveCount(0);
  await page.getByRole('navigation').getByRole('link',{name:'My Stocks',exact:true}).click();
  await expect(page.getByRole('button',{name:'Remove manual holding INFY'})).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  await expect(page.getByRole('group',{name:'Stock source'}).getByRole('button')).toHaveText(['All','Owned','Broker']);
  await expect(page.getByText('8 × ₹1234.5')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
  const remove=page.getByRole('button',{name:'Remove manual holding INFY'});
  await expect(remove).toBeInViewport();
  await remove.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button',{name:'Confirm remove',exact:true}).click();
  await expect(page.getByRole('button',{name:'Remove manual holding INFY'})).toHaveCount(0);
  await page.setViewportSize({width:1440,height:900});
  await page.getByRole('navigation').getByRole('link',{name:'Watchlist',exact:true}).click();
  await expect(page.getByRole('button',{name:'Remove INFY'})).toBeVisible();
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
    ['/', 'Today'], ['/my-stocks', 'My Stocks'], ['/portfolio', 'Portfolio intelligence'], ['/watchlist','Watchlist'],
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

test('paper journal buys, edits, closes and removes an isolated virtual trade', async ({ page }) => {
  await guest(page);
  await page.goto('/journal');
  await expect(page.getByRole('heading', { name: 'Trade journal' })).toBeVisible();
  await page.getByRole('button', { name: 'New paper trade' }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByLabel('NSE symbol (e.g. INFY)').fill('INFY');
  await dialog.getByLabel('Quantity').fill('3');
  await dialog.getByLabel('Price (leave blank for current market price)').fill('101.25');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);
  const journalRow = () => page.getByRole('row').filter({ has: page.getByText('INFY', { exact: true }) }).filter({ hasText: /Manual paper trade/ });
  await expect(journalRow()).toContainText('OPEN');
  await page.reload();
  await expect(journalRow()).toContainText('101.25');
  await journalRow().getByRole('button', { name: 'Edit', exact: true }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel('Quantity').fill('4');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(journalRow().getByRole('cell', { name: '4', exact: true })).toBeVisible();
  await journalRow().getByRole('button', { name: 'Sell / close', exact: true }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel('Sell price (leave blank for current market price)').fill('104.75');
  await dialog.getByRole('button', { name: 'Sell', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(journalRow()).toContainText('COMPLETE');
  await expect(journalRow()).toContainText('₹14.00');
  await page.reload();
  await expect(journalRow()).toContainText('₹14.00');
  page.once('dialog', prompt => prompt.accept());
  await journalRow().getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(journalRow()).toHaveCount(0);
  await expect(page.getByText('No open paper positions.', { exact: false })).toBeVisible();
  await page.reload();
  await expect(journalRow()).toHaveCount(0);
});

test('ambiguous mode switch fails closed without contacting a live provider', async ({ page }) => {
  await guest(page);
  let switches = 0;
  // Simulate only the mode endpoint; the real isolated backend remains demo-locked.
  await page.route('**/api/demo/mode', route => {
    if (route.request().method() === 'POST') {
      switches++;
      return route.fulfill({ status: 200, json: { success: true } });
    }
    return route.fulfill({ status: 200, json: { success: true, enabled: true, locked: false } });
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
  page.once('dialog', prompt => prompt.accept());
  await page.getByRole('button', { name: 'Demo', exact: true }).click();
  await expect(page.getByText(/Could not confirm the server data mode/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toHaveCount(0);
  expect(switches).toBe(1);
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
});

test('Today remembers independent mobile and desktop layouts through resize and reload',async({page})=>{
  await guest(page);
  const layout=page.getByRole('combobox',{name:/^(Desktop|Mobile) layout$/});
  const resize=width=>page.setViewportSize({width,height:844});
  await expect(layout).toHaveValue('Detailed');
  await layout.selectOption('Classic');
  await resize(390);
  await expect(layout).toHaveValue('Focus');
  await layout.selectOption('Detailed');
  await page.reload();
  await expect(layout).toHaveValue('Detailed');
  await resize(900);
  await expect(layout).toHaveValue('Classic');
  await page.reload();
  await expect(layout).toHaveValue('Classic');
  await resize(899);
  await expect(layout).toHaveValue('Detailed');
});
