import { test, expect } from '@playwright/test';
const origin='http://127.0.0.1:5191';
test('workspace onboarding, CSV confirmation, account switching and retained synthetic holdings',async({page,context})=>{
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const login=async email=>{
    await page.getByLabel(/Email address/).fill(email);
    await page.getByLabel(/Password/).fill('fixture-password');
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Your research workspace'})).toBeVisible();
    await expect(page.getByRole('heading',{name:'Holdings',exact:true})).toBeVisible();
  };
  await page.goto(origin+'/account');
  await login('alice@example.invalid');
  await page.getByLabel(/Holding symbol/).fill('WIPRO');
  await page.getByLabel(/^Quantity/).fill('7');
  await page.getByLabel(/Average buy price/).fill('100.25');
  await page.getByRole('button',{name:'Add holding',exact:true}).click();
  const table=page.getByRole('table',{name:'Holdings',exact:true});
  await expect(table.getByText('WIPRO',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Edit WIPRO'}).click();
  await page.getByLabel(/^Quantity/).fill('8');
  await page.getByRole('button',{name:'Save changes'}).click();
  await expect(table.getByText('8',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Track WIPRO'}).click();
  await expect(page.getByRole('button',{name:'Remove tracked WIPRO'})).toBeVisible();
  await page.getByRole('button',{name:'Use sample CSV'}).click();
  await page.getByRole('button',{name:'Preview import'}).click();
  await expect(page.getByText(/Nothing imported yet/)).toBeVisible();
  await expect(table.getByText('INFY',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Confirm import'}).click();
  await expect(table.getByText('INFY',{exact:true})).toBeVisible();
  await page.reload();
  await expect(table.getByText('WIPRO',{exact:true})).toBeVisible();
  for (const width of [390,768,1440]) {
    await page.setViewportSize({width,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await page.getByRole('button',{name:'Sign out'}).click();
  await login('bob@example.invalid');
  await expect(page.getByText(/Start with a holding/)).toBeVisible();
  await expect(page.getByRole('table',{name:'Holdings',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Sign out'}).click();
  await login('alice@example.invalid');
  await expect(table.getByText('WIPRO',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Remove tracked WIPRO'})).toBeVisible();
});
