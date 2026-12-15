'use strict';
const { exactObject, holding, symbol, revision } = require('./contract');
function mountWorkspaceRoutes(app, authorized) {
  const prefix = '/api/account/workspace';
  const get = (suffix, action) => app.get(prefix + suffix, (req,res) => authorized(req,res,action));
  const post = (suffix, action) => app.post(prefix + suffix, (req,res) => authorized(req,res,action));
  get('', repo => repo.read());
  post('/holdings/add', async (repo, body) => {
    const row = holding(body);
    await repo.addHoldings([row], 'manual');
    return { saved: true };
  });
  post('/holdings/update', async (repo, body) => {
    exactObject(body, ['symbol','quantity','avgPrice','revision']);
    const { revision: old, ...data } = body;
    await repo.updateHolding(holding(data), revision(old));
    return { saved: true };
  });
  post('/holdings/remove', async (repo, body) => {
    exactObject(body, ['symbol','revision']);
    await repo.removeHolding(symbol(body.symbol), revision(body.revision));
    return { saved: true };
  });
  post('/watchlist/add', async (repo, body) => {
    exactObject(body, ['symbol']);
    await repo.addWatch(symbol(body.symbol));
    return { saved: true };
  });
  post('/watchlist/remove', async (repo, body) => {
    exactObject(body, ['symbol','revision']);
    await repo.removeWatch(symbol(body.symbol), revision(body.revision));
    return { saved: true };
  });
}
module.exports = { mountWorkspaceRoutes };
