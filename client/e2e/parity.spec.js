import {readFile} from 'node:fs/promises';
import { test, expect } from '@playwright/test';

const origin = 'http://127.0.0.1:3000';
for (const identity of ['guest', 'named', 'browser', 'carol', 'dave']) {
  test(`${identity} uses the same daily evidence, private tools and SPA`, async ({page,context}) => {
    const documents = [], external = [], errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await context.route('**/*', route => {
      const request = route.request();
      if (new URL(request.url()).origin !== origin) {
        external.push(request.url());
        return route.abort();
      }
      if (request.resourceType() === 'document') documents.push(request.url());
      return route.continue();
    });
    await page.addInitScript(() => localStorage.setItem('signedOut','1'));
    await page.goto(origin);
    const button = name => page.getByRole('button',{name,exact:true});
    const nav = name => page.getByRole('navigation').getByRole('link',{name,exact:true}).click();
    const field = (name,value) => page.getByLabel(name,{exact:['Quantity','NSE symbol'].includes(name)}).fill(value);
    let started;
    const enter=async control=>{
      started=performance.now();
      await control.click();
    };
    if (identity === 'guest') await enter(page.getByRole('button',{name:/Just let me explore/}));
    else if (identity === 'named') {
      await page.getByLabel(/Your name/).fill('parity');
      await page.getByLabel(/Invite code/i).fill('fixture-invite');
      await enter(button('Continue'));
    } else if (identity === 'browser') {
      await button('Use browser profiles').click();
      await field('New browser profile name','Parity');
      await enter(button('Create browser profile'));
    } else {
      await page.getByRole('link',{name:/Sign in or create/}).click();
      await page.getByLabel(/^Email address\s*\*?$/).fill(identity+'@example.invalid');
      await page.getByLabel(/^Password\s*\*?$/).fill('fixture-password');
      await enter(button('Sign in'));
    }
    await expect(page.getByRole('heading',{name:'Today',exact:true})).toBeVisible();
    await page.getByText('Data coverage and review details',{exact:true}).click();
    await expect(page.getByText(/Shared feed covers 4.*4 stocks/)).toBeVisible();
    console.log(identity,'entry to Today with observations (ms)',Math.round(performance.now()-started));
    await nav('Watchlist');
    if (['guest','named'].includes(identity)) {
      for (const symbol of ['RELIANCE','TCS','HDFCBANK','SBIN']) {
        await button('Remove '+symbol).click();
        await expect(button('Remove '+symbol)).toHaveCount(0);
      }
    } else {
      await page.getByLabel(/Add NSE symbol/).fill('INFY');
      await button('Add').click();
    }
    await expect(button('Remove INFY')).toBeVisible();
    await button('Why?').click();
    await expect(page.getByText(/Source: Synthetic EOD fixture/)).toBeVisible();
    if(['carol','dave'].includes(identity)){
      const draft=page.getByLabel(/Add NSE symbol/);
      await draft.fill('TCS');
      const checked=page.waitForResponse(response=>response.url().endsWith('/api/account/identity'));
      await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
      await checked;
      await expect(draft).toHaveValue('TCS');
      await expect(page.getByText(/Source: Synthetic EOD fixture/)).toBeVisible();
      await draft.clear();
    }
    await nav('Portfolio');
    await page.getByText('Manage saved manual and CSV holdings',{exact:true}).click();
    await field('NSE symbol','INFY');
    await field('Quantity','3');
    await page.getByLabel(/Avg buy price/).fill('100.25');
    await button('Add / update').click();
    for (const amount of ['₹300.75','₹3,600.00','+₹3,299.25']) await expect(page.getByText(amount,{exact:true}).first()).toBeVisible();
    await field('Virtual portfolio name','Same basket');
    await button('Create virtual portfolio').click();
    await expect(page.getByRole('heading',{name:'Same basket'})).toBeVisible();
    await nav('Watchlist');
    await expect(button('Remove INFY')).toBeVisible();
    await button('Remove INFY').click();
    await expect(button('Remove INFY')).toHaveCount(0);
    await nav('My Stocks');
    await expect(page.getByText('Manually entered',{exact:true})).toBeVisible();
    await expect(button('Remove manual holding INFY')).toBeVisible();
    await expect(button('Remove INFY')).toHaveCount(0);
    await button('Why?').click();
    await expect(page.getByText(/Source: Synthetic EOD fixture/)).toBeVisible();
    started=performance.now();
    await nav('Today');
    await expect(page.getByText('Close-to-close move: -4.00%.')).toBeVisible();
    console.log(identity,'return to Today with movement (ms)',Math.round(performance.now()-started));
    await page.getByText('Data coverage and review details',{exact:true}).click();
    await expect(page.getByText('Sample business disclosure for review')).toBeVisible();
    await page.getByRole('button',{name:/More market detail/}).click();
    await expect(page.getByText('Owned or followed',{exact:true})).toBeVisible();
    await nav('Scanner');
    await expect(page.getByText('1 of 1 stocks checked · 1 matches')).toBeVisible();
    await expect(page.getByRole('table',{name:'Observed scanner matches'})).toContainText('INFY');
    await nav('Stock Filter');
    await button('Search saved stocks').click();
    await expect(page.getByText('Evaluated 1 / 1 selected stocks · 1 matches')).toBeVisible();
    await nav('Sector Heatmap');
    await expect(page.getByText('Comparable sector indices: 2 / 3 supplied')).toBeVisible();
    await nav('Research Priority');
    await expect(page.getByText('1 stock crossed at least one threshold.')).toBeVisible();
    await nav('Order Radar');
    await field('Snapshot source and timestamp','Synthetic fixture');
    await field('Order-book depth CSV','symbol,buyQty,sellQty\nINFY,80,20');
    await button('Review supplied snapshot').click();
    await expect(page.getByRole('table',{name:'Supplied order-book matches'})).toContainText('INFY');
    await nav('Alerts');
    await field('Alert name','Review');
    await field('Rule symbol','INFY');
    await field('Rule threshold','1200');
    await button('Save alert definition').click();
    await expect(button('Edit Review')).toBeVisible();
    if(identity==='carol'){
      await button('Advanced').click();
      await nav('Strategies');
      await field('Strategy name','INFY close');
      await field('Rule symbol','INFY');
      await field('Rule threshold','100');
      await field('Planned quantity','2.0000');
      await button('Save strategy draft').click();
      await expect(button('Edit INFY close')).toBeVisible();
      await nav('Backtest');
      await page.getByRole('combobox',{name:'Backtest strategy draft'}).click();
      await page.getByRole('option',{name:/INFY close/}).click();
      await field('Daily OHLCV CSV','date,open,high,low,close,volume\n2026-01-01,100,102,99,101,100\n2026-01-02,110,112,109,111,100\n2026-01-03,100,125,90,105,100');
      await button('Run local backtest').click();
      await expect(page.getByRole('table',{name:'Simulated trades'})).toContainText('Stop gap');
    }
    await nav('Settings');
    await field('Paper NSE symbol','INFY');
    await field('Paper quantity','3');
    await page.getByLabel(/Paper entry price/).fill('100.25');
    await button('Record paper trade').click();
    await field('Exit price for INFY','110.25');
    await button('Close trade').click();
    await expect(page.getByText('₹30.00',{exact:true}).first()).toBeVisible();
    await nav('Portfolio');
    await page.getByText('Manage saved manual and CSV holdings',{exact:true}).click();
    await field('CSV contents','symbol,quantity,avgPrice\nINFY,5,2');
    await button('Preview import').click();
    await expect(page.getByText(/Holding already exists/)).toBeVisible();
    await expect(button('Confirm import')).toBeDisabled();
    await field('CSV contents','symbol,quantity,avgPrice\nTCS,1.125,9.75');
    await button('Preview import').click();
    await button('Confirm import').click();
    await expect(page.getByText('Imported 1 holdings.')).toBeVisible();
    await nav('Settings');
    const download=page.waitForEvent('download');
    await button(identity==='browser'?'Export browser backup':'Export workspace JSON').click();
    const json=await readFile(await (await download).path(),'utf8');
    const backup=JSON.parse(json);
    expect(backup.version).toBe(4);
    expect(backup.holdings).toHaveLength(2);
    expect(backup.virtual[0].name).toBe('Same basket');
    expect(backup.paper[0].exitPrice).toBe('110.25');
    expect(backup.rules.find(row=>row.kind==='alert').name).toBe('Review');
    if(identity==='carol')expect(backup.rules.find(row=>row.kind==='strategy')).toMatchObject({name:'INFY close',quantity:'2.0000'});
    expect(json).not.toMatch(/token|password|revision|sessionKey|brokerUserId/i);
    await button('Sign out').click();
    await expect(page.getByRole('navigation')).toHaveCount(0);
    await expect(page.getByText('₹30.00',{exact:true})).toHaveCount(0);
    expect(documents).toEqual([origin+'/']);
    expect(external).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('an explicit copy preserves the browser source and prevents account replay',async({page,context,browser})=>{
  const documents=[];
  await context.route('**/*',route=>{
    if(new URL(route.request().url()).origin!==origin)return route.abort();
    if(route.request().resourceType()==='document')documents.push(route.request().url());
    return route.continue();
  });
  await page.addInitScript(()=>localStorage.setItem('signedOut','1'));
  await page.goto(origin);
  const button=name=>page.getByRole('button',{name,exact:true});
  const nav=name=>page.getByRole('navigation').getByRole('link',{name,exact:true}).click();
  await button('Use browser profiles').click();
  await page.getByLabel('New browser profile name').fill('Copy source');
  await button('Create browser profile').click();
  await page.getByLabel('First NSE stock').fill('WIPRO');
  await button('Track first stock').click();
  await expect(page.getByRole('region',{name:'What matters today'})).toBeVisible();
  await nav('My account');
  await page.getByLabel(/^Email address\s*\*?$/).fill('eve@example.invalid');
  await page.getByLabel(/^Password\s*\*?$/).fill('fixture-password');
  await button('Sign in').click();
  await nav('Watchlist');
  await expect(page.getByText('Your watchlist is empty')).toBeVisible();
  await nav('Settings');
  await button('Find browser profiles').click();
  await button('Copy source').click();
  await expect(page.getByText(/1 tracked stocks/)).toBeVisible();
  await button('Confirm copy to my account').click();
  await expect(page.getByText(/Workspace copied to your account/)).toBeVisible();
  await button('Copy source').click();
  await expect(page.getByText(/previously transferred/)).toBeVisible();
  await nav('Watchlist');
  await expect(button('Remove WIPRO')).toBeVisible();
  // Fresh cookies, storage and login. Check the server copy before deleting
  // it from the first session, without sharing the original browser profile.
  const second=await browser.newContext({serviceWorkers:'block'});
  try{
    await second.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
    const other=await second.newPage();
    await other.goto(origin+'/account');
    await other.getByLabel(/^Email address\s*\*?$/).fill('eve@example.invalid');
    await other.getByLabel(/^Password\s*\*?$/).fill('fixture-password');
    await other.getByRole('button',{name:'Sign in',exact:true}).click();
    await other.getByRole('navigation').getByRole('link',{name:'Watchlist',exact:true}).click();
    await expect(other.getByRole('button',{name:'Remove WIPRO'})).toBeVisible();
    const firstView=await (await context.request.get(origin+'/api/account/identity')).json();
    const wrongView=await second.request.get(origin+'/api/account/workspace',{
      headers:{'x-workspace-session':firstView.sessionKey}
    });
    expect(wrongView.status()).toBe(409);
    await other.getByRole('button',{name:'Sign out',exact:true}).click();
    await expect(other.getByRole('navigation')).toHaveCount(0);
  }finally{await second.close();}
  await button('Remove WIPRO').click();
  await expect(page.getByText('Your watchlist is empty')).toBeVisible();
  await button('Sign out').click();
  await button('Back to guest or local profile access').click();
  await nav('Watchlist');
  await expect(button('Remove WIPRO')).toBeVisible();
  expect(documents).toEqual([origin+'/']);
});

test('sample profile edit and reset stay inside the browser workspace',async({page,context})=>{
 const external=[];
 await context.route('**/*',route=>{if(new URL(route.request().url()).origin!==origin){external.push(route.request().url());return route.abort();}return route.continue();});
 await page.addInitScript(()=>localStorage.setItem('signedOut','1'));
 await page.goto(origin);
 await page.getByRole('button',{name:'Explore The beginner',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Today',exact:true})).toBeVisible();
 await page.getByRole('navigation').getByRole('link',{name:'Watchlist',exact:true}).click();
 await expect(page.getByRole('button',{name:'Remove INFY'})).toBeVisible();
 await page.getByRole('button',{name:'Remove INFY'}).click();
 await expect(page.getByRole('button',{name:'Remove INFY'})).toHaveCount(0);
 await page.getByRole('navigation').getByRole('link',{name:'Settings',exact:true}).click();
 await page.getByRole('button',{name:'Reset',exact:true}).first().click();
 await page.getByRole('button',{name:'Confirm reset'}).click();
 await expect(page.getByRole('heading',{name:'Today',exact:true})).toBeVisible();
 await page.getByRole('navigation').getByRole('link',{name:'Watchlist',exact:true}).click();
 await expect(page.getByRole('button',{name:'Remove INFY'})).toBeVisible();
 expect(external).toEqual([]);
});
