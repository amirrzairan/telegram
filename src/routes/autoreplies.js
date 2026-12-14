'use strict';
const express = require('express');
const { db } = require('../lib/db');

const router = express.Router();

router.get('/', (req, res) => {
  const items = db.prepare(`SELECT a.*, b.name AS bot_name FROM auto_replies a
    LEFT JOIN bots b ON b.id = a.bot_id ORDER BY a.id DESC`).all();
  res.json({ items });
});

router.post('/', (req, res) => {
  const { bot_id = null, trigger_text, match_type = 'contains', reply_text, enabled = 1 } = req.body || {};
  if (!trigger_text || !reply_text) return res.status(400).json({ error: 'کلمه کلیدی و پاسخ الزامی است' });
  if (!['contains', 'exact', 'starts'].includes(match_type)) return res.status(400).json({ error: 'نوع تطبیق نامعتبر است' });
  const info = db.prepare('INSERT INTO auto_replies (bot_id, trigger_text, match_type, reply_text, enabled) VALUES (?, ?, ?, ?, ?)')
    .run(bot_id, trigger_text, match_type, reply_text, enabled ? 1 : 0);
  res.status(201).json(db.prepare('SELECT * FROM auto_replies WHERE id = ?').get(info.lastInsertRowid));
});

router.put('/:id', (req, res) => {
  const r = db.prepare('SELECT * FROM auto_replies WHERE id = ?').get(req.params.id);
  if (!r) return res.status(404).json({ error: 'قانون یافت نشد' });
  const { bot_id = r.bot_id, trigger_text = r.trigger_text, match_type = r.match_type, reply_text = r.reply_text, enabled = r.enabled } = req.body || {};
  db.prepare('UPDATE auto_replies SET bot_id = ?, trigger_text = ?, match_type = ?, reply_text = ?, enabled = ? WHERE id = ?')
    .run(bot_id, trigger_text, match_type, reply_text, enabled ? 1 : 0, r.id);
  res.json(db.prepare('SELECT * FROM auto_replies WHERE id = ?').get(r.id));
});

router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM auto_replies WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'قانون یافت نشد' });
  res.json({ ok: true });
});

module.exports = router;
