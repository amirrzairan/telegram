'use strict';
const express = require('express');
const { db } = require('../lib/db');
const tg = require('../lib/telegram');
const router = express.Router();

// Only conversations already seen by a bot can be opened or messaged.
router.get('/', (req, res) => {
  const items = db.prepare(`SELECT m.bot_id, m.chat_id, b.name AS bot_name, m.text AS last_text,
    m.direction, m.created_at, (SELECT COUNT(*) FROM messages x WHERE x.bot_id=m.bot_id AND x.chat_id=m.chat_id AND x.direction='in') AS incoming
    FROM messages m JOIN bots b ON b.id=m.bot_id
    WHERE m.id = (SELECT MAX(x.id) FROM messages x WHERE x.bot_id=m.bot_id AND x.chat_id=m.chat_id)
    ORDER BY m.id DESC LIMIT 200`).all();
  res.json({ items });
});
router.get('/:botId/:chatId', (req, res) => {
  const items = db.prepare('SELECT id, direction, text, created_at FROM messages WHERE bot_id = ? AND chat_id = ? ORDER BY id DESC LIMIT 100')
    .all(req.params.botId, req.params.chatId).reverse();
  res.json({ items });
});
router.post('/:botId/:chatId', async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text || text.length > 4096) return res.status(400).json({ error: 'متن پیام باید بین ۱ تا ۴۰۹۶ نویسه باشد' });
  const bot = db.prepare('SELECT * FROM bots WHERE id = ? AND enabled = 1').get(req.params.botId);
  if (!bot || !db.prepare('SELECT 1 FROM messages WHERE bot_id = ? AND chat_id = ? LIMIT 1').get(req.params.botId, req.params.chatId)) return res.status(404).json({ error: 'گفتگو یا ربات فعال یافت نشد' });
  try {
    await tg.sendMessage(bot.token, req.params.chatId, text, { parse_mode: null });
    const result = db.prepare("INSERT INTO messages (bot_id, chat_id, direction, text) VALUES (?, ?, 'out', ?)").run(bot.id, req.params.chatId, text);
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  } catch (err) { console.error('[inbox send]', err.message); res.status(502).json({ error: 'ارسال پیام به تلگرام ناموفق بود.' }); }
});
module.exports = router;
