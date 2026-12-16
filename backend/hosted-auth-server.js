'use strict';
const { createProvider } = require('./hosted-auth/provider');
const { createHostedAuthApp } = require('./hosted-auth/app');
const { configurePersonalBroker } = require('./broker-preview/personal');
const { configureMarketPreview } = require('./market-preview/service');
const { configureWorkspace } = require('./workspace/config');

if (process.env.APP_AUTH_MODE !== 'supabase') throw new Error('Set APP_AUTH_MODE=supabase for the isolated account preview.');
const port = Number(process.env.HOSTED_AUTH_PORT || 5000);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid account preview port.');
const origin = 'http://127.0.0.1:' + port;
const provider = createProvider();
const workspaceRepository = configureWorkspace(process.env,provider);
const brokerPreview = configurePersonalBroker(process.env,workspaceRepository);
const marketPreview = configureMarketPreview(process.env);
const canonical=process.env.HOSTED_CANONICAL_APP==='true';
const devOrigin=process.env.HOSTED_DEV_ORIGIN||null;
const app = createHostedAuthApp({ provider, origin, workspaceRepository, brokerPreview, marketPreview, canonical, devOrigin });
app.listen(port, '127.0.0.1', () => {
  console.info(canonical?'EquitySaar canonical app: '+(devOrigin||origin)+'/':'Isolated account test preview: '+origin+'/account');
  console.info('Personal Zerodha preview: ' + (brokerPreview ? 'enabled (bound owner only)' : 'disabled'));
});
