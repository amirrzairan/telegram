'use strict';
const express = require('express');
const { db, get, set, event } = require('../lib/db');
const tg = require('../lib/telegram');

const router = express.Router();

function publicBot(bot, mask = true) {
  if (!bot) return bot;
  return { ...bot, token: mask ? `${String(bot.token).slice(0, 8)}…${String(bot.token).slice(-4)}` : bot.token };
}

router.get('/', (req, res) => {
  const bots = db.prepare('SELECT * FROM bots ORDER BY id DESC').all().map((b) => publicBot(b));
  res.json({ items: bots, default_bot_id: get('default_bot_id', null), public_url: get('public_url', '') });
});

router.post('/', async (req, res) => {
  const { name, token } = req.body || {};
  if (!name || !token) return res.status(400).json({ error: 'نام و توکن ربات الزامی است' });
  let username = '';
  try { const me = await tg.getMe(token); username = me.username || ''; }
  catch (err) { return res.status(400).json({ error: `توکن نامعتبر است: ${err.message}` }); }
  try {
    const info = db.prepare('INSERT INTO bots (name, token, username) VALUES (?, ?, ?)').run(name, token, username);
    const bot = db.prepare('SELECT * FROM bots WHERE id = ?').get(info.lastInsertRowid);
    if (!get('default_bot_id')) set('default_bot_id', bot.id);
    event('bot_created', 'bot', bot.id);
    res.status(201).json(publicBot(bot));
  } catch { res.status(400).json({ error: 'این توکن قبلاً ثبت شده است' }); }
});

router.put('/:id', async (req, res) => {
  const bot = db.prepare('SELECT * FROM bots WHERE id = ?').get(req.params.id);
  if (!bot) return res.status(404).json({ error: 'ربات یافت نشد' });
  const { name = bot.name, enabled = bot.enabled } = req.body || {};
  db.prepare("UPDATE bots SET name = ?, enabled = ?, updated_at = datetime('now') WHERE id = ?").run(name, enabled ? 1 : 0, bot.id);
  res.json(publicBot(db.prepare('SELECT * FROM bots WHERE id = ?').get(bot.id)));
});

router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM bots WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'ربات یافت نشد' });
  if (get('default_bot_id') === Number(req.params.id)) set('default_bot_id', null);
  res.json({ ok: true });
});

router.post('/:id/test', async (req, res) => {
  const bot = db.prepare('SELECT * FROM bots WHERE id = ?').get(req.params.id);
  if (!bot) return res.status(404).json({ error: 'ربات یافت نشد' });
  try {
    const me = await tg.getMe(bot.token);
    db.prepare("UPDATE bots SET username = ?, updated_at = datetime('now') WHERE id = ?").run(me.username || '', bot.id);
    res.json({ ok: true, me });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.get('/:id/delivery-status', async (req, res) => {
  const bot = db.prepare('SELECT id, token, enabled, webhook_set FROM bots WHERE id = ?').get(req.params.id);
  if (!bot) return res.status(404).json({ error: 'ربات یافت نشد' });
  try {
    const info = await tg.getWebhookInfo(bot.token);
    const poller = req.app.locals.telegramPoller;
    res.json({ enabled: !!bot.enabled, webhook_configured: !!bot.webhook_set,
      telegram_webhook_active: !!info.url, pending_updates: info.pending_update_count || 0,
      webhook_last_error: info.last_error_message || '',
      polling_enabled: !!poller?.enabled, polling: poller?.status(bot.id) || null });
  } catch (err) { res.status(502).json({ error: 'بررسی وضعیت تلگرام ناموفق بود؛ اتصال سرور به تلگرام را بررسی کنید.' }); }
});

router.post('/:id/webhook', async (req, res) => {
  const bot = db.prepare('SELECT * FROM bots WHERE id = ?').get(req.params.id);
  if (!bot) return res.status(404).json({ error: 'ربات یافت نشد' });
  const reqBase = `${req.protocol}://${req.get('host')}${req.app.locals.basePath || ''}`;
  const base = (req.body?.public_url || get('public_url', '') || reqBase).replace(/\/$/, '');
  if (!/^https:\/\//.test(base)) return res.status(400).json({ error: 'آدرس عمومی باید با https شروع شود (مثلاً از دامنه یا تونل استفاده کنید)' });
  try {
    const url = `${base}/api/webhook/telegram/${bot.id}`;
    const secret = require('node:crypto').randomBytes(16).toString('hex');
    set(`webhook_secret_${bot.id}`, secret);
    await tg.setWebhook(bot.token, url, secret);
    db.prepare("UPDATE bots SET webhook_set = 1, updated_at = datetime('now') WHERE id = ?").run(bot.id);
    event('webhook_set', 'bot', bot.id);
    res.json({ ok: true, url });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.post('/:id/webhook/delete', async (req, res) => {
  const bot = db.prepare('SELECT * FROM bots WHERE id = ?').get(req.params.id);
  if (!bot) return res.status(404).json({ error: 'ربات یافت نشد' });
  try {
    await tg.deleteWebhook(bot.token);
    db.prepare("UPDATE bots SET webhook_set = 0, updated_at = datetime('now') WHERE id = ?").run(bot.id);
    res.json({ ok: true });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.post('/:id/set-default', (req, res) => {
  const bot = db.prepare('SELECT id FROM bots WHERE id = ?').get(req.params.id);
  if (!bot) return res.status(404).json({ error: 'ربات یافت نشد' });
  set('default_bot_id', bot.id);
  res.json({ ok: true, default_bot_id: bot.id });
});

router.get('/:id/messages', (req, res) => {
  const messages = db.prepare('SELECT * FROM messages WHERE bot_id = ? ORDER BY id DESC LIMIT 100').all(req.params.id);
  res.json({ items: messages });
});

module.exports = { router, publicBot };
