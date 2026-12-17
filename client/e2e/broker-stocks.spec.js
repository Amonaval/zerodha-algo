import {test,expect} from '@playwright/test';

const origin='http://127.0.0.1:3000';
for(const verified of [true,false]){
  test((verified?'Account':'Named profile')+' shows reviewed broker rows in My Stocks without saving or following them',async({page,context})=>{
    let reads=0,active=true;
    const connection={connectedAt:Date.now()-1000,expiresAt:Date.now()+600000};
    const status=verified?{available:true,synthetic:false,state:'connected',...connection}:
      {success:true,enabled:true,state:'saved',...connection};
    const holdings=['NSE','BSE'].map(exchange=>({exchange,symbol:'CEINSYS',quantity:3,t1Quantity:0,averagePrice:100.25}));
    const prefix=verified?'/api/account/workspace/broker':'/api/broker';
    holdings.push({exchange:'NSE',symbol:'CMSINFO',quantity:7,t1Quantity:0,lastPrice:412.25});
    holdings.push({exchange:'BSE',symbol:'ONLYBSE',quantity:1,t1Quantity:0,lastPrice:987.65});
    const writes=[],requests=[];
    await context.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname==='/api/account/observations')return route.fulfill({
        headers:verified?{'X-EquitySaar-Symbol-Research':'personal'}:{},body:'null',contentType:'application/json'
      });
      if(url.pathname==='/api/account/observations/symbols'){
        requests.push(url.searchParams.get('symbols'));
        const stocks=requests.at(-1).split(',').includes('CMSINFO')?[{
          symbol:'CMSINFO',close:'408.75',observedPreviousClose:'400',comparable:false,
          evidence:{summary:'Fixture daily evidence',technicals:{rsi:55},priceHistory:[
            {date:'2026-12-15',close:400},{date:'2026-12-16',close:408.75}]}
        }]:[];
        return route.fulfill({json:{synthetic:false,source:'Yahoo Finance daily',session:'2026-12-16',
          stale:false,indices:[],stocks}});
      }
      if(verified&&url.pathname==='/api/account/workspace'){
        const response=await route.fetch();
        return route.fulfill({response,json:{...await response.json(),brokerStatus:status}});
      }
      if(url.pathname===prefix+'/status')return route.fulfill({json:active?status:{state:'disconnected'}});
      if(url.pathname===prefix+'/holdings'){
        reads++;
        return route.fulfill({json:verified?{synthetic:false,holdings,...connection}:{success:true,data:holdings,...connection}});
      }
      if(/watchlist|holdings/.test(url.pathname)&&req.method()!=='GET')writes.push(url.pathname);
      return route.continue();
    });
    await page.addInitScript(()=>localStorage.setItem('signedOut','1'));
    await page.goto(origin);
    const button=name=>page.getByRole('button',{name,exact:true});
    const nav=name=>page.getByRole('navigation').getByRole('link',{name,exact:true}).click();
    if(verified){
      await page.getByRole('link',{name:/Sign in or create/}).click();
      await page.getByLabel(/^Email address\s*\*?$/).fill('eve@example.invalid');
      await page.getByLabel(/^Password\s*\*?$/).fill('fixture-password');
      await button('Sign in').click();
    }else{
      await page.getByLabel(/Your name/).fill('reviewstocks');
      await page.getByLabel(/Invite code/i).fill('fixture-invite');
      await button('Continue').click();
    }
    await nav('Settings');
    await button(verified?'Preview Zerodha holdings':'Read holdings').click();
    await button('Show in My Stocks').click();
    await expect(page).toHaveURL(origin+'/my-stocks');
    await expect(page.getByText(/Zerodha · NSE · Qty 3/)).toBeVisible();
    await expect(page.getByText('BSE:CEINSYS',{exact:true})).toBeVisible();
    await expect(button('Remove CEINSYS')).toHaveCount(0);
    const cms=page.getByRole('row').filter({hasText:'CMSINFO'});
    await expect(cms).toContainText('Qty 7');
    await expect(page.getByRole('row').filter({hasText:'ONLYBSE'})).toContainText('987.65');
    if(verified){
      await expect(cms).toContainText('408.75');
      await expect(cms).toContainText('2.19%');
      await cms.getByRole('button',{name:'Why?'}).click();
      await expect(page.getByText('Fixture daily evidence')).toBeVisible();
      await expect(page.getByRole('img',{name:'CMSINFO historical daily close chart'})).toBeVisible();
      expect(requests.filter(Boolean).length).toBeGreaterThan(0);
      expect(requests.filter(Boolean).every(symbols=>symbols==='CEINSYS,CMSINFO')).toBe(true);
    }else{
      await expect(cms).toContainText('412.25');
      await expect(cms).toContainText('Zerodha last price');
      expect(requests).toEqual([]);
    }
    const beforeNavigation=requests.length;
    await nav('Today');
    await nav('My Stocks');
    await expect(page.getByText(/Zerodha · NSE · Qty 3/)).toBeVisible();
    if(verified){await expect(cms).toContainText('408.75');expect(requests.length).toBe(beforeNavigation);}
    active=false;
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await expect(page.getByText(/connection or refresh could not be confirmed/)).toBeVisible();
    await expect(page.getByText(/CEINSYS/)).toHaveCount(0);
    expect(reads).toBe(1);
    expect(writes).toEqual([]);
    expect(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))).not.toContain('CEINSYS');
  });
}

test('reviewed INFY flows through investment views, failed refresh, activity and disconnect',async({page,context})=>{
  const prefix='/api/account/workspace/broker';
  let active=true,reads=0,research=0;
  const connection={connectedAt:Date.now()-1000,expiresAt:Date.now()+600000,synthetic:false};
  const status=()=>({...connection,available:true,state:active?'connected':'disconnected'});
  const infy={symbol:'INFY',exchange:'NSE',quantity:3,realisedQuantity:3,t1Quantity:0,averagePrice:100.25,
    product:'CNC',isin:'INE009A01021',instrumentToken:408065,usedQuantity:0,collateralQuantity:0,mtfQuantity:0,discrepancy:false};
  await context.route('**/*',async route=>{
    const url=new URL(route.request().url()),path=url.pathname;
    if(url.origin!==origin)return route.abort();
    if(path==='/api/account/workspace'){
      const response=await route.fetch();
      return route.fulfill({response,json:{...await response.json(),brokerStatus:status()}});
    }
    if(path===prefix+'/status')return route.fulfill({json:status()});
    if(path===prefix+'/holdings')return route.fulfill({json:{...connection,holdings:++reads===2?[]:[infy]}});
    if(path===prefix+'/activity')return route.fulfill({json:{...connection,orders:[{symbol:'ORDERONLY'}],positions:[{symbol:'NETONLY'}]}});
    if(path===prefix+'/disconnect'){active=false;return route.fulfill({json:status()});}
    if(path==='/api/account/observations')return route.fulfill({headers:{'X-EquitySaar-Symbol-Research':'personal'},body:'null',contentType:'application/json'});
    if(path==='/api/account/observations/symbols'){
      research++;
      expect(url.searchParams.get('symbols')).toBe('INFY');
      return route.fulfill({json:{synthetic:false,source:'Offline fixture',stale:false,session:'2026-12-16',
        previousSession:'2026-12-15',indices:[],stocks:[{symbol:'INFY',close:'1200',previousClose:'1250',comparable:true}]}});
    }
    return route.continue();
  });
  await page.addInitScript(()=>localStorage.setItem('signedOut','1'));
  await page.goto(origin);
  const button=name=>page.getByRole('button',{name,exact:true});
  const nav=name=>page.getByRole('navigation').getByRole('link',{name,exact:true}).click();
  await page.getByRole('link',{name:/Sign in or create/}).click();
  await page.getByLabel(/^Email address\s*\*?$/).fill('eve@example.invalid');
  await page.getByLabel(/^Password\s*\*?$/).fill('fixture-password');
  await button('Sign in').click();
  await nav('Settings');
  await button('Preview Zerodha holdings').click();
  await button('Show in My Stocks').click();
  await expect(page.getByText(/Zerodha · NSE · Qty 3/)).toBeVisible();
  await nav('Today');
  for(const value of ['₹300.75','₹3,600.00','+₹3,299.25','−₹150.00','-4.00%'])
    await expect(page.getByText(value).first()).toBeVisible();
  await nav('Portfolio');
  await expect(page.getByText(/Daily comparable close movement: −₹150.00 \(-4.00%\)/)).toBeVisible();
  await nav('Scanner');
  await expect(page.getByText('1 of 1 stocks checked · 1 matches')).toBeVisible();
  expect(research).toBe(1);
  await nav('My Stocks');
  await button('Refresh holdings').click();
  await expect(page.getByText(/connection or refresh could not be confirmed/)).toBeVisible();
  await expect(page.getByText(/Zerodha · NSE · Qty 3/)).toBeVisible();
  await button('Refresh holdings').click();
  await expect(page.getByText(/connection or refresh could not be confirmed/)).toHaveCount(0);
  await expect.poll(()=>research).toBe(2);
  await page.getByRole('button',{name:/Advanced/}).first().click();
  await nav('Dashboard');
  await button('Open broker activity').click();
  await button('Read orders and net positions').click();
  await expect(page.getByRole('table',{name:'Broker orders'})).toContainText('ORDERONLY');
  await expect(page.getByRole('table',{name:'Broker net positions'})).toContainText('NETONLY');
  await nav('Settings');
  await button('Disconnect Zerodha').click();
  await expect(page.getByText('Zerodha disconnected',{exact:true})).toBeVisible();
  await nav('My Stocks');
  await expect(button('Broker')).toBeVisible();
  await expect(page.getByText('No investments in this view')).toBeVisible();
  await expect(page.getByRole('row').filter({hasText:/INFY|ORDERONLY|NETONLY/})).toHaveCount(0);
  await expect(page.getByText(/Zerodha · NSE · Qty/)).toHaveCount(0);
  expect(research).toBe(2);
});
