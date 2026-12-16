'use strict';
// Demo only, no real data or network providers. Restart clears synthetic data.
const { createHostedAuthApp } = require('../backend/hosted-auth/app');
const { createWorkspaceFixture } = require('../backend/tests/fixtures/workspace-fixture');
const { provider, repository } = createWorkspaceFixture();
const { createBrokerPreview } = require('../backend/broker-preview/session');
const {createAdminFixture}=require('../backend/tests/fixtures/admin-fixture');
const {createMarketFixture}=require('../backend/tests/fixtures/market-fixture');
const canonical=process.argv.includes('--canonical');
const port=canonical?5000:5191;
const origin='http://127.0.0.1:'+port;
const devOrigin=canonical?'http://127.0.0.1:3000':null;
createHostedAuthApp({origin,provider,workspaceRepository:repository,brokerPreview:createBrokerPreview(),adminPreview:createAdminFixture(),marketPreview:createMarketFixture(),canonical,devOrigin}).listen(port,'127.0.0.1',()=>console.info('Synthetic workspace fixture: '+(devOrigin||origin)+(canonical?'/':'/account')+' (data resets on restart)'));
