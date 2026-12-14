'use strict';
require('./lib/env').load();

const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const { db, migrate, get, set, event } = require('./lib/db');
const { authMiddleware, createAdmin } = require('./lib/auth');
const tg = require('./lib/telegram');
const whatsapp = require('./lib/whatsapp');
const scheduler = require('./lib/scheduler');

migrate();

// Seed default admin if none exists
if (!db.prepare('SELECT COUNT(*) c FROM admin_users').get().c) {
  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'admin123';
  try {
    createAdmin(username, password);
    console.log(`[init] default admin created: ${username} / ${password}  (please change it)`);
  } catch (err) {
    if (!/UNIQUE/i.test(String(err.message))) throw err;
  }
}
if (!get('site_name')) set('site_name', 'Teligram Suite');

// BASE_PATH lets the panel live under a sub-path behind a reverse proxy, e.g. BASE_PATH=/telegram
const BASE_PATH = (() => {
  const raw = String(process.env.BASE_PATH || '').trim().replace(/\/+$/, '');
  if (!raw || raw === '/') return '';
  return raw.startsWith('/') ? raw : `/${raw}`;
})();

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

// Tiny cookie parser
app.use((req, res, next) => {
  const raw = req.headers.cookie || '';
  req.cookies = {};
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k) req.cookies[decodeURIComponent(k)] = decodeURIComponent(v.join('=') || '');
  }
  next();
});

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});

// ---------- API (mounted under BASE_PATH) ----------
const api = express.Router();
api.get('/health', (req, res) => res.json({ ok: true, time: new Date().toISOString(), version: '1.0.0', base_path: BASE_PATH }));
api.use('/public', require('./routes/public'));

// Telegram webhook (public, verified by secret token header)
api.post('/webhook/telegram/:botId', async (req, res) => {
  const bot = db.prepare('SELECT * FROM bots WHERE id = ? AND enabled = 1').get(req.params.botId);
  if (!bot) return res.sendStatus(404);
  const secret = get(`webhook_secret_${bot.id}`, '');
  const header = req.headers['x-telegram-bot-api-secret-token'];
  if (secret && header !== secret) return res.sendStatus(401);
  res.json({ ok: true });
  try { await tg.handleUpdate(bot, req.body); }
  catch (err) { console.error('[webhook]', err.message); }
});

// ---------- Auth ----------
api.use('/auth', require('./routes/auth'));

// ---------- Protected API ----------
const protectedApi = express.Router();
protectedApi.use(authMiddleware);
protectedApi.use('/dashboard', require('./routes/dashboard'));
protectedApi.use('/users', require('./routes/users'));
protectedApi.use('/bots', require('./routes/bots').router);
protectedApi.use('/inbox', require('./routes/inbox'));
protectedApi.use('/channels', require('./routes/channels'));
protectedApi.use('/posts', require('./routes/posts'));
protectedApi.use('/campaigns', require('./routes/campaigns'));
protectedApi.use('/auto-replies', require('./routes/autoreplies'));
protectedApi.use('/whatsapp', require('./routes/whatsapp'));
protectedApi.use('/landing', require('./routes/landing').router);
protectedApi.use('/analytics', require('./routes/analytics'));
protectedApi.use('/settings', require('./routes/settings'));
api.use('/', protectedApi);

api.use((req, res) => res.status(404).json({ error: 'API route not found' }));
app.use(BASE_PATH ? `${BASE_PATH}/api` : '/api', api);

// ---------- Static frontend ----------
const PUBLIC_DIR = path.join(__dirname, 'public');
const indexTemplate = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
const landingTemplate = fs.readFileSync(path.join(PUBLIC_DIR, 'landing.html'), 'utf8');
const renderIndex = (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.type('html').send(indexTemplate.replace(/__BASE__/g, BASE_PATH));
};
const renderLanding = (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.type('html').send(landingTemplate.replace(/__BASE__/g, BASE_PATH));
};

const site = express.Router();
site.use(express.static(PUBLIC_DIR, { extensions: ['html'], index: false }));
// Public landing renderer: /p/:slug
site.get('/p/:slug', renderLanding);
// Admin panel entry
site.get('/', renderIndex);
// SPA fallback for admin panel
site.get(/^(?!\/api\/).*/, renderIndex);

if (BASE_PATH) {
  // Keep health check reachable at the root too (useful for uptime monitors)
  app.get('/api/health', (req, res) => res.json({ ok: true, time: new Date().toISOString(), version: '1.0.0', base_path: BASE_PATH }));
  app.get('/', (req, res) => res.redirect(302, BASE_PATH));
  app.use(BASE_PATH, site);
  // Root-level API is only kept for the public landing endpoints used by older links
  app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found', hint: `use ${BASE_PATH}/api` }));
} else {
  app.use('/', site);
}

// Error handler
app.use((err, req, res, next) => {
  console.error('[error]', err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'خطای داخلی سرور', detail: process.env.NODE_ENV === 'development' ? err.message : undefined });
});

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';

// For local testing / webhook-less mode: optional polling for bots
if (process.env.TELEGRAM_POLLING === '1') {
  let offset = 0;
  setInterval(async () => {
    const bots = db.prepare('SELECT * FROM bots WHERE enabled = 1 AND webhook_set = 0').all();
    for (const bot of bots) {
      try {
        const updates = await tg.getUpdates(bot.token, offset);
        for (const u of updates) { offset = Math.max(offset, u.update_id + 1); await tg.handleUpdate(bot, u); }
      } catch { /* ignore */ }
    }
  }, 3000).unref?.();
}

const server = app.listen(PORT, HOST, () => {
  const publicBase = BASE_PATH;
  console.log(`\n  ⚡ Teligram Suite running at http://${HOST}:${PORT}`);
  console.log(`  📊 Admin panel: http://localhost:${PORT}${publicBase}`);
  console.log(`  🔌 API:         http://localhost:${PORT}${publicBase}/api\n`);
  scheduler.start();
  whatsapp.restoreOnBoot();
});

process.on('SIGTERM', () => { server.close(() => process.exit(0)); });
process.on('SIGINT', () => { server.close(() => process.exit(0)); });

module.exports = app;
