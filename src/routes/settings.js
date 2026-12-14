'use strict';
const express = require('express');
const { get, set, db } = require('../lib/db');
const { hashPassword } = require('../lib/auth');

const router = express.Router();

router.get('/', (req, res) => {
  const keys = ['site_name', 'public_url', 'default_bot_id', 'timezone', 'support_phone'];
  const data = {};
  for (const k of keys) data[k] = get(k, '');
  res.json({ settings: data });
});

router.put('/', (req, res) => {
  const allowed = ['site_name', 'public_url', 'default_bot_id', 'timezone', 'support_phone'];
  const body = req.body || {};
  if ('public_url' in body && body.public_url !== '') {
    try {
      if (typeof body.public_url !== 'string') throw new Error('invalid');
      const url = new URL(body.public_url);
      if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw new Error('invalid');
      body.public_url = body.public_url.replace(/\/+$/, '');
    } catch { return res.status(400).json({ error: 'آدرس عمومی باید HTTPS و بدون نام کاربری، رمز، پارامتر یا # باشد' }); }
  }
  for (const k of allowed) if (k in body) set(k, body[k]);
  const data = {};
  for (const k of allowed) data[k] = get(k, '');
  res.json({ ok: true, settings: data });
});

router.get('/admins', (req, res) => {
  const items = db.prepare('SELECT id, username, role, created_at FROM admin_users ORDER BY id').all();
  res.json({ items });
});

router.post('/admins', (req, res) => {
  const { username, password, role = 'admin' } = req.body || {};
  if (!username || !password || password.length < 6) return res.status(400).json({ error: 'نام کاربری و رمز حداقل ۶ کاراکتری الزامی است' });
  try {
    const info = db.prepare('INSERT INTO admin_users (username, password_hash, role) VALUES (?, ?, ?)').run(username, hashPassword(password), role);
    res.status(201).json(db.prepare('SELECT id, username, role, created_at FROM admin_users WHERE id = ?').get(info.lastInsertRowid));
  } catch { res.status(400).json({ error: 'این نام کاربری قبلاً ثبت شده است' }); }
});

router.delete('/admins/:id', (req, res) => {
  if (Number(req.params.id) === req.admin.id) return res.status(400).json({ error: 'نمی‌توانید حساب فعلی خود را حذف کنید' });
  const info = db.prepare('DELETE FROM admin_users WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'ادمین یافت نشد' });
  res.json({ ok: true });
});

module.exports = router;
