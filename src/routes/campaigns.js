'use strict';
const express = require('express');
const { db } = require('../lib/db');
const { runCampaign } = require('../lib/scheduler');

const router = express.Router();

router.get('/', (req, res) => {
  const items = db.prepare('SELECT * FROM campaigns ORDER BY id DESC').all();
  res.json({ items });
});

router.get('/:id', (req, res) => {
  const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(req.params.id);
  if (!campaign) return res.status(404).json({ error: 'کمپین یافت نشد' });
  const logs = db.prepare(`SELECT l.*, u.name AS user_name FROM broadcast_logs l
    LEFT JOIN users u ON u.id = l.user_id WHERE l.campaign_id = ? ORDER BY l.id DESC LIMIT 100`).all(campaign.id);
  res.json({ campaign, logs });
});

router.post('/', (req, res) => {
  const { name, channel = 'telegram', audience = 'all', message, status = 'draft', scheduled_at = null } = req.body || {};
  if (!name || !message) return res.status(400).json({ error: 'نام و متن پیام الزامی است' });
  if (!['telegram', 'whatsapp', 'sms'].includes(channel)) return res.status(400).json({ error: 'کانال نامعتبر است' });
  const info = db.prepare('INSERT INTO campaigns (name, channel, audience, message, status, scheduled_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(name, channel, audience, message, status === 'scheduled' ? 'scheduled' : 'draft', scheduled_at);
  res.status(201).json(db.prepare('SELECT * FROM campaigns WHERE id = ?').get(info.lastInsertRowid));
});

router.put('/:id', (req, res) => {
  const c = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'کمپین یافت نشد' });
  const { name = c.name, channel = c.channel, audience = c.audience, message = c.message, status = c.status, scheduled_at = c.scheduled_at } = req.body || {};
  db.prepare("UPDATE campaigns SET name = ?, channel = ?, audience = ?, message = ?, status = ?, scheduled_at = ?, updated_at = datetime('now') WHERE id = ?")
    .run(name, channel, audience, message, status, scheduled_at, c.id);
  res.json(db.prepare('SELECT * FROM campaigns WHERE id = ?').get(c.id));
});

router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM campaigns WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'کمپین یافت نشد' });
  res.json({ ok: true });
});

router.post('/:id/send', async (req, res) => {
  const c = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'کمپین یافت نشد' });
  if (c.status === 'sending') return res.status(409).json({ error: 'کمپین در حال ارسال است' });
  try {
    const result = await runCampaign(c.id);
    res.json(result);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

module.exports = router;
