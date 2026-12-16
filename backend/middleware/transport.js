const express = require('express');
const cors = require('cors');
const compression = require('compression');
const helmet = require('helmet');
const { Server } = require('socket.io');
const safeError = require('../utils/safe-error');
const { hasAccountCookie } = require('../hosted-auth/account-cookie');

function allowedOrigin(req, env) {
  const origin = req.headers.origin;
  if (!origin) return true; // native clients and same-origin GETs
  let url;
  try { url = new URL(origin); } catch { return false; }
  if (url.origin !== origin || !['http:', 'https:'].includes(url.protocol)) return false;
  if (origin === env.PUBLIC_APP_ORIGIN || origin === env.CLIENT_URL) return true;
  if (env.NODE_ENV !== 'production' &&
      ['http://localhost:3000', 'http://127.0.0.1:3000'].includes(origin)) return true;
  // TLS may terminate at the public reverse proxy. Never use forwarded host.
  return url.host === req.headers.host &&
    (url.protocol === 'https:' || !req.socket.encrypted);
}

function configureHttp(app, env = process.env) {
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUSTED_PROXY_CIDRS?.trim() || false);
  // Preserve Axios bracket arrays (market quotes) and reject non-scalar
  // identities in profile-auth. Express 5 exposes req.query as a getter.
  app.set('query parser', 'extended');
  app.use(helmet({
    contentSecurityPolicy: { directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'http://localhost:5000', 'http://localhost:3000'],
    } },
  }));
  app.use(compression());
  app.use('/api', (req, res, next) => {
    if (!allowedOrigin(req, env)) return res.status(403).json({ success: false, message: 'Origin denied' });
    next();
  }, cors({ origin: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb', parameterLimit: 1000 }));
  app.use((req, _res, next) => {
    // Express 4 supplied {} when no parser consumed a body.
    req.body ??= {};
    next();
  });
}

function handleError(logger) {
  return (err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
    // Body parser errors may contain the entire request including credentials.
    logger.error('Request failed: ' + safeError(err));
    const message = status === 413 ? 'Request too large' : status < 500 ? 'Invalid request' : 'Internal server error';
    res.status(status).set('Cache-Control', 'no-store').json({ error: { message } });
  };
}

function createSockets(server, env = process.env) {
  return new Server(server, {
    maxHttpBufferSize: 100_000,
    cors: (req, cb) => cb(null, { origin: allowedOrigin(req, env), methods: ['GET', 'POST'] }),
    // CORS alone does not cover WebSocket upgrades.
    allowRequest: (req, cb) => cb(null, allowedOrigin(req, env) && !hasAccountCookie(req)),
  });
}

// The legacy feed has exactly one operator entitlement. A browser account
// cookie or a second profile can never inherit that entitlement.
function authorizeTicker(socket,next){
  const {profile,token}=socket.handshake.auth||{};
  if(hasAccountCookie(socket.request)||!profile||profile!==process.env.OWNER_PROFILE||
    !require('./profile-auth').verify(profile,token)||
    (!require('../config/kite.config').isDemoMode()&&process.env.ENABLE_LEGACY_BROKER!=='true'))
    return next(Error('Ticker access denied'));
  next();
}

const subscriptionLimit = 3000;
function bindTicker(socket, ticker) {
  const subscribed = new Set();
  for (const event of ['subscribe', 'unsubscribe']) {
    socket.on(event, input => {
      const values = Array.isArray(input) ? input : [input];
      if (!values.length || values.length > subscriptionLimit ||
          !values.every(t => (typeof t === 'number' || (typeof t === 'string' && /^\d+$/.test(t))) &&
            Number.isSafeInteger(Number(t)) && Number(t) > 0)) return;
      const adding = event === 'subscribe';
      const tokens = [...new Set(values.map(Number))].filter(t => subscribed.has(t) !== adding);
      if (!tokens.length || (adding && subscribed.size + tokens.length > subscriptionLimit)) return;
      if (adding) ticker.addSubscription(socket.id, tokens);
      else ticker.removeSubscription(socket.id, tokens);
      for (const t of tokens) adding ? subscribed.add(t) : subscribed.delete(t);
    });
  }
  socket.on('disconnect', () => ticker.removeClient(socket.id));
}

module.exports = { configureHttp, handleError, createSockets, bindTicker, authorizeTicker };
