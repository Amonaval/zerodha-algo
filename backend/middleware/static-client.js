const express = require('express');
const fs = require('node:fs');
const path = require('node:path');

// Register after API and health routes, before the error handler. Never use an
// SPA shell as a successful response to a missing API or static asset request.
function mountClientRoutes(app, clientBuild) {
  app.use('/api', (_req, res) => {
    res.status(404).set('Cache-Control', 'no-store').json({ success: false, message: 'API route not found' });
  });
  if (!fs.existsSync(clientBuild)) return;
  // The normal server must never serve the historical isolated account HTML.
  app.get('/account.html',(req,res)=>res.set('Cache-Control','no-store').redirect(302,'/account'+(req.originalUrl.includes('?')?'?'+req.originalUrl.split('?').slice(1).join('?'):'')));
  app.get('/account',(req,res,next)=>req.accepts('html')?res.sendFile(path.join(clientBuild,'index.html')):next());
  app.use(express.static(clientBuild));
  app.get(/^\/(?!api\/|health|socket\.io).*/, (req, res, next) => {
    if (/^\/(?:api|health|socket\.io|assets|static)(?:\/|$)/i.test(req.path) ||
        path.posix.extname(req.path) || !req.accepts('html')) return next();
    return res.sendFile(path.join(clientBuild, 'index.html'));
  });
}

module.exports = { mountClientRoutes };
