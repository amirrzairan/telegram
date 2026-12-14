'use strict';
const express = require('express');
const { db } = require('../lib/db');

const router = express.Router();

function validateRule(rule) {
  if (typeof rule.trigger_text !== 'string' || !rule.trigger_text.trim() || rule.trigger_text.length > 500 ||
      typeof rule.reply_text !== 'string' || !rule.reply_text.trim() || rule.reply_text.length > 4096)
    return 'کلمه کلیدی و پاسخ معتبر الزامی است (حداکثر ۵۰۰ و ۴۰۹۶ نویسه)';
  if (!['contains', 'exact', 'starts'].includes(rule.match_type)) return 'نوع تطبیق نامعتبر است';
  if (rule.bot_id !== null && (!Number.isSafeInteger(Number(rule.bot_id)) || Number(rule.bot_id) < 1 || !db.prepare('SELECT id FROM bots WHERE id = ?').get(Number(rule.bot_id)))) return 'ربات انتخاب‌شده یافت نشد';
  return null;
}


router.get('/', (req, res) => {
  const items = db.prepare(`SELECT a.*, b.name AS bot_name FROM auto_replies a
    LEFT JOIN bots b ON b.id = a.bot_id ORDER BY a.id DESC`).all();
  res.json({ items });
});

router.post('/', (req, res) => {
  const { bot_id = null, trigger_text, match_type = 'contains', reply_text, enabled = 1 } = req.body || {};
  const error = validateRule({ bot_id, trigger_text, match_type, reply_text });
  if (error) return res.status(400).json({ error });
  const info = db.prepare('INSERT INTO auto_replies (bot_id, trigger_text, match_type, reply_text, enabled) VALUES (?, ?, ?, ?, ?)')
    .run(bot_id, trigger_text, match_type, reply_text, enabled ? 1 : 0);
  res.status(201).json(db.prepare('SELECT * FROM auto_replies WHERE id = ?').get(info.lastInsertRowid));
});

router.put('/:id', (req, res) => {
  const r = db.prepare('SELECT * FROM auto_replies WHERE id = ?').get(req.params.id);
  if (!r) return res.status(404).json({ error: 'قانون یافت نشد' });
  const { bot_id = r.bot_id, trigger_text = r.trigger_text, match_type = r.match_type, reply_text = r.reply_text, enabled = r.enabled } = req.body || {};
  const error = validateRule({ bot_id, trigger_text, match_type, reply_text });
  if (error) return res.status(400).json({ error });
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
