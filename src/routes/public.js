'use strict';
const express = require('express');
const { db, event } = require('../lib/db');
const { clientIp } = require('../lib/http');
const { parseBlocks } = require('./landing');

const router = express.Router();

// Public landing page config (JSON) used by the public renderer
router.get('/landing/:slug', (req, res) => {
  const page = db.prepare('SELECT * FROM landing_pages WHERE slug = ? AND published = 1').get(req.params.slug);
  if (!page) return res.status(404).json({ error: 'صفحه یافت نشد' });
  db.prepare('UPDATE landing_pages SET visits = visits + 1 WHERE id = ?').run(page.id);
  db.prepare('INSERT INTO landing_visits (page_id, ip, user_agent, referrer) VALUES (?, ?, ?, ?)')
    .run(page.id, clientIp(req), String(req.headers['user-agent'] || '').slice(0, 300), String(req.headers.referer || '').slice(0, 300));
  event('landing_visit', 'landing', page.id);
  res.json({
    slug: page.slug, title: page.title, description: page.description,
    blocks: parseBlocks(page.blocks),
  });
});

router.post('/landing/:slug/submit', (req, res) => {
  const page = db.prepare('SELECT * FROM landing_pages WHERE slug = ? AND published = 1').get(req.params.slug);
  if (!page) return res.status(404).json({ error: 'صفحه یافت نشد' });
  const { name = '', phone = '', email = '', message = '', ...rest } = req.body || {};
  if (!name && !phone && !email) return res.status(400).json({ error: 'حداقل نام یا شماره تماس را وارد کنید' });
  const info = db.prepare('INSERT INTO landing_submissions (page_id, name, phone, email, message, data) VALUES (?, ?, ?, ?, ?, ?)')
    .run(page.id, name, phone, email, message, JSON.stringify(rest));
  db.prepare('UPDATE landing_pages SET submissions = submissions + 1 WHERE id = ?').run(page.id);

  // Also store lead as a user with source=landing
  const existing = phone ? db.prepare('SELECT id FROM users WHERE phone = ?').get(phone) : null;
  if (!existing) {
    db.prepare('INSERT INTO users (name, email, phone, source, tags) VALUES (?, ?, ?, ?, ?)')
      .run(name || phone || email || 'لید جدید', email || null, phone || '', `landing:${page.slug}`, 'lead,landing');
  }
  event('landing_submission', 'landing', page.id, { name, phone });
  res.status(201).json({ ok: true, id: info.lastInsertRowid, message: 'اطلاعات شما با موفقیت ثبت شد' });
});

module.exports = router;
