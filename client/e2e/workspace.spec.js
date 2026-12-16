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
  await page.getByRole('button',{name:'Track WIPRO',exact:true}).click();
  await expect(page.getByRole('button',{name:'Remove tracked WIPRO'})).toBeVisible();
  await page.getByRole('button',{name:'Use sample CSV'}).click();
  await page.getByRole('button',{name:'Preview import'}).click();
  await expect(page.getByText(/Nothing imported yet/)).toBeVisible();
  await expect(table.getByText('INFY',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Confirm import'}).click();
  await expect(table.getByText('INFY',{exact:true})).toBeVisible();
  const today=page.getByRole('region',{name:'Today',exact:true});
  await today.getByRole('button',{name:'Show stock review list'}).click();
  const list=today.getByRole('list',{name:'Personal stock review list'});
  await expect(list.getByRole('listitem')).toHaveCount(3);
  await expect(list.getByRole('listitem').first()).toContainText('INFY');
  await expect(today.getByText('3 / 3',{exact:true})).toBeVisible();
  const marketPulse=today.getByRole('region',{name:'Daily market and portfolio pulse'});
  await expect(marketPulse.getByText('Largest impact among comparable holdings',{exact:true})).toBeVisible();
  await expect(marketPulse.getByText('−₹350.00',{exact:true})).toBeVisible();
  await expect(marketPulse.getByText('+₹100.00',{exact:true})).toBeVisible();
  const attention=today.getByRole('region',{name:'What matters today'});
  await expect(attention.getByText('INFY',{exact:true})).toBeVisible();
  await expect(attention.getByText(/2.5× the previous 20-session average/)).toBeVisible();
  const events=today.getByRole('region',{name:'Company developments'});
  await expect(events.getByText('Sample business disclosure for review')).toBeVisible();
  await expect(events.getByText('Sample upcoming results meeting')).toBeVisible();
  await expect(events.getByRole('link',{name:'Original exchange source'})).toHaveCount(0);
  await today.getByRole('button',{name:'Mark briefing reviewed'}).click();
  await today.getByRole('button',{name:'Useful',exact:true}).click();
  await expect(today.getByRole('status')).toContainText('not sent or stored');
  await today.getByRole('button',{name:'Not followed',exact:true}).click();
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await today.getByRole('button',{name:'Track INFY from Today'}).click();
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await expect(today.getByRole('button',{name:'Mark briefing reviewed'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Remove tracked INFY'})).toBeVisible();
  await page.getByLabel(/Watchlist symbol/).fill('ABB');
  await page.getByRole('button',{name:'Add stock',exact:true}).click();
  await today.getByRole('button',{name:'Watchlist only',exact:true}).click();
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await expect(list.getByRole('listitem').first()).toContainText('ABB');
  await expect(page.getByText('₹11,443.50',{exact:true})).toBeVisible();
  await expect(page.getByRole('table',{name:'Acquisition cost allocation'}).getByText('INFY',{exact:true})).toBeVisible();
  await page.reload();
  await expect(table.getByText('WIPRO',{exact:true})).toBeVisible();
  for (const width of [390,768,1440]) {
    await page.setViewportSize({width,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await page.getByRole('button',{name:'Sign out'}).click();
  await login('bob@example.invalid');
  await expect(page.getByText(/Start with a holding/)).toBeVisible();
  await expect(page.getByText('₹0.00',{exact:true})).toBeVisible();
  await expect(today.getByText('Start your personal briefing',{exact:true})).toBeVisible();
  await expect(today.getByText('INFY',{exact:true})).toHaveCount(0);
  await expect(today.getByText('ABB',{exact:true})).toHaveCount(0);
  await expect(page.getByRole('table',{name:'Holdings',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Sign out'}).click();
  await login('alice@example.invalid');
  await expect(table.getByText('WIPRO',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Remove tracked WIPRO'})).toBeVisible();
});

test('native CSV picker survives focus refresh, handles invalid files and imports selected bytes',async({page,context})=>{
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  await page.goto(origin+'/account');
  await page.getByLabel(/Email address/).fill('bob@example.invalid');
  await page.getByLabel(/Password/).fill('fixture-password');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  const choose=page.getByRole('button',{name:'Choose CSV file'});
  const preview=page.getByRole('button',{name:'Preview import'});
  const select=async(name,buffer)=>{
    const pending=page.waitForEvent('filechooser');
    await choose.click();
    const chooser=await pending;
    // Native dialogs return focus before the change event on some platforms.
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await chooser.setFiles({name,mimeType:'text/csv',buffer:Buffer.from(buffer)});
  };
  await expect(choose).toBeEnabled();
  await select('empty.csv','');
  await expect(page.getByText('The selected CSV file is empty.')).toBeVisible();
  await expect(preview).toBeDisabled();
  await select('portfolio.csv','\uFEFFsymbol,quantity,avgPrice\r\nRELIANCE,10,1250\r\nHDFCBANK,20,950\r\n');
  await expect(page.getByText(/Loaded portfolio.csv/)).toBeVisible();
  await expect(preview).toBeEnabled();
  await preview.click();
  await expect(page.getByRole('table',{name:'Import preview'}).getByText('RELIANCE',{exact:true})).toBeVisible();
  await expect(page.getByRole('table',{name:'Holdings',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Confirm import'}).click();
  await expect(page.getByRole('table',{name:'Holdings',exact:true}).getByText('HDFCBANK',{exact:true})).toBeVisible();
  await expect(page.getByText('Imported 2 holdings.')).toBeVisible();
});

test('synthetic broker connection callback, read-only holdings, and sign-out isolation',async({page,context})=>{
  await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    // A separate status request must not be required for connection UI.
    return url.origin===origin&&url.pathname!=='/api/account/workspace/broker/status'?route.continue():route.abort();
  });
  const login=async email=>{
    await page.getByLabel(/Email address/).fill(email);
    await page.getByLabel(/Password/).fill('fixture-password');
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await expect(page.getByRole('button',{name:'Connect demo broker'})).toBeEnabled();
  };
  await page.goto(origin+'/account');
  await login('alice@example.invalid');
  await page.getByRole('button',{name:'Connect demo broker'}).click();
  await expect(page.getByText('Demo broker connected',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Preview demo holdings'}).click();
  await expect(page.getByRole('table',{name:'Demo broker holdings'}).getByText('INFY',{exact:true})).toBeVisible();
  await expect(page.getByRole('table',{name:'Portfolio reconciliation'}).getByText('Sample only')).toBeVisible();
  await page.getByRole('button',{name:'Sign out'}).click();
  await login('bob@example.invalid');
  await expect(page.getByRole('table',{name:'Demo broker holdings'})).toHaveCount(0);
  await page.getByRole('button',{name:'Connect demo broker'}).click();
  await page.getByRole('button',{name:'Preview demo holdings'}).click();
  await expect(page.getByRole('table',{name:'Demo broker holdings'}).getByText('TCS',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Disconnect demo broker'}).click();
  await expect(page.getByText('Demo broker disconnected',{exact:true})).toBeVisible();
  await expect(page.getByRole('table',{name:'Demo broker holdings'})).toHaveCount(0);
});

test('synthetic administration is visible only to the authorised fixture administrator',async({page,context})=>{
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  await page.goto(origin+'/account');
  const login=async email=>{
    await page.getByLabel(/Email address/).fill(email);
    await page.getByLabel(/Password/).fill('fixture-password');
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Holdings',exact:true})).toBeVisible();
  };
  await login('alice@example.invalid');
  await page.getByRole('button',{name:'Open administration'}).click();
  const roster=page.getByRole('table',{name:'Admin user roster'});
  await expect(roster.getByText('Bob demo',{exact:true})).toBeVisible();
  await expect(page.getByText('Registration: Closed',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Sign out'}).click();
  await login('bob@example.invalid');
  await expect(page.getByRole('heading',{name:'Administration preview'})).toHaveCount(0);
  await expect(roster).toHaveCount(0);
});
