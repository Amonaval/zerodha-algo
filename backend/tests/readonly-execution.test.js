'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function fixture(demo=false,paper=false){
  const calls={kite:0,mock:0,paper:0,writes:0};
  const logger={info(){},warn(){},error(){}};
  const env={ENABLE_LEGACY_BROKER:'true',ENABLE_AUTO_TRADING:'true'};
  const memory={async create(){calls.writes++;return {_id:'trade'};},async update(){calls.writes++;return {_id:'trade'};}};
  const dependencies={
    '../config/kite.config':{getKiteInstance(){calls.kite++;throw Error('Real broker forbidden');},isDemoMode:()=>demo,isDemoModeDb:()=>true},
    './mock.service':{placeOrder(){calls.mock++;return {order_id:'mock'};}},
    '../utils/logger':logger,
    '../utils/helpers':{RateLimiter:class {async throttle(){}},validateOrderParams(){},isMarketOpen:()=>true},
    '../models/Trade.model':{},'./memory-store.service':memory,
    './paper-trading.service':{async placeOrder(){calls.paper++;return {success:true,orderId:'paper'};}},
    './telegram.service':{},'./profile.service':{getProfileConfig:async()=>({trading:{paperTrading:paper}})}
  };
  function load(file,extra={}){
    const module={exports:{}};
    vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../services',file),'utf8'),{
      module,process:{env},require(id){if(Object.hasOwn(extra,id))return extra[id];if(Object.hasOwn(dependencies,id))return dependencies[id];throw Error('Unexpected dependency '+id);}
    });
    return module.exports;
  }
  const service=load('order.service.js');
  return {service,calls,load};
}
const order={tradingsymbol:'INFY',exchange:'NSE',transaction_type:'BUY',quantity:3,order_type:'MARKET',product:'CNC'};
test('all real mutations are denied even with legacy and automation flags enabled',async()=>{
  const {service,calls}=fixture();
  assert.equal((await service.placeOrder(order)).code,'live_execution_disabled');
  assert.equal((await service.placeOrder(order,null,null,'profile')).code,'live_execution_disabled');
  assert.equal((await service.exitPosition('INFY','NSE',3,'BUY')).code,'live_execution_disabled');
  for(const method of ['modifyOrder','cancelOrder','placeBracketOrder'])
    await assert.rejects(service[method](),error=>error.code==='live_execution_disabled');
  assert.deepEqual(calls,{kite:0,mock:0,paper:0,writes:0});
});
test('mock and explicitly configured paper placement remain functional',async()=>{
  const mock=fixture(true),paper=fixture(false,true);
  assert.equal((await mock.service.placeOrder(order)).success,true);
  assert.equal(mock.calls.mock,1);
  assert.equal((await paper.service.placeOrder(order,null,null,'profile')).success,true);
  assert.equal(paper.calls.paper,1);
  assert.equal(mock.calls.kite+paper.calls.kite,0);
});
test('strategy execution cannot reach real broker or save a fictitious live trade',async()=>{
  const {service,calls,load}=fixture();
  const Strategy=load('strategy.service.js',{
    'node-cron':{},'../models/Strategy.model':{},'../models/Stock.model':{},
    './order.service':service,'./vix.service':{getCurrentVIX:()=>20,getMarketCondition:()=> 'fixture'},
    '../config/trading.config':{TRADING_CONFIG:{risk:{atr:{enabled:false}}},applyVIXAdjustment:value=>value},
    './indicators.service':{}
  });
  const engine=new Strategy({emit(){throw Error('Unexpected real trade event');}});
  await engine.executeTrade({tradingSymbol:'INFY',exchange:'NSE',lastPrice:100},
    {_id:'strategy',tradeConfig:{transactionType:'BUY',quantity:3,stopLoss:2,takeProfit:4},async updateStats(){throw Error('Unexpected live trade');}}, {data:{}});
  assert.deepEqual(calls,{kite:0,mock:0,paper:0,writes:0});
});

test('the HTTP order router denies every live mutation with legacy and automation enabled',async t=>{
  const express=require('express');
  process.env.ENABLE_AUTO_TRADING='true';
  process.env.ENABLE_LEGACY_BROKER='true';
  process.env.DEMO_MODE='false';
  const app=express();
  app.use(express.json());
  app.use('/api/orders',require('../routes/order.routes'));
  const server=app.listen(0,'127.0.0.1');
  await require('node:events').once(server,'listening');
  t.after(()=>server.close());
  for(const [method,path] of [['POST','place'],['PUT','123'],['DELETE','123'],['POST','positions/exit']]){
    const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/orders/'+path,{
      method,headers:{'Content-Type':'application/json'},body:JSON.stringify(order)});
    assert.equal(response.status,403);
    assert.equal((await response.json()).success,false);
  }
});
