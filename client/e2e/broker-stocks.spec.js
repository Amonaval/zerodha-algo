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
    const writes=[];
    await context.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin)return route.abort();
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
    await nav('Today');
    await nav('My Stocks');
    await expect(page.getByText(/Zerodha · NSE · Qty 3/)).toBeVisible();
    active=false;
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await expect(page.getByText(/connection could not be confirmed/)).toBeVisible();
    await expect(page.getByText(/CEINSYS/)).toHaveCount(0);
    expect(reads).toBe(1);
    expect(writes).toEqual([]);
    expect(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))).not.toContain('CEINSYS');
  });
}
