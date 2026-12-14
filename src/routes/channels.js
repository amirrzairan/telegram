'use strict';
const express = require('express');
const { db, event } = require('../lib/db');
const tg = require('../lib/telegram');

const router = express.Router();

router.get('/', (req, res) => {
  const items = db.prepare(`SELECT c.*, b.name AS bot_name FROM channels c
    LEFT JOIN bots b ON b.id = c.bot_id ORDER BY c.id DESC`).all();
  res.json({ items });
});

router.post('/', async (req, res) => {
  const { chat_id, title, username = '', type = 'channel', description = '', bot_id = null } = req.body || {};
  if (!chat_id || !title) return res.status(400).json({ error: 'شناسه کانال و عنوان الزامی است' });
  let members = 0;
  const bot = bot_id ? db.prepare('SELECT * FROM bots WHERE id = ?').get(bot_id) : null;
  if (bot) {
    try { members = await tg.getChatMemberCount(bot.token, chat_id); } catch { /* ignore */ }
  }
  try {
    const info = db.prepare('INSERT INTO channels (chat_id, title, username, type, description, bot_id, members_count) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(String(chat_id), title, username, type, description, bot_id, members);
    event('channel_created', 'channel', info.lastInsertRowid);
    res.status(201).json(db.prepare('SELECT * FROM channels WHERE id = ?').get(info.lastInsertRowid));
  } catch { res.status(400).json({ error: 'این کانال قبلاً ثبت شده است' }); }
});

router.put('/:id', (req, res) => {
  const ch = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
  if (!ch) return res.status(404).json({ error: 'کانال یافت نشد' });
  const { title = ch.title, username = ch.username, type = ch.type, description = ch.description, bot_id = ch.bot_id } = req.body || {};
  db.prepare("UPDATE channels SET title = ?, username = ?, type = ?, description = ?, bot_id = ?, updated_at = datetime('now') WHERE id = ?")
    .run(title, username, type, description, bot_id, ch.id);
  res.json(db.prepare('SELECT * FROM channels WHERE id = ?').get(ch.id));
});

router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM channels WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'کانال یافت نشد' });
  res.json({ ok: true });
});

router.post('/:id/sync', async (req, res) => {
  const ch = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
  if (!ch) return res.status(404).json({ error: 'کانال یافت نشد' });
  const bot = ch.bot_id ? db.prepare('SELECT * FROM bots WHERE id = ?').get(ch.bot_id) : null;
  if (!bot) return res.status(400).json({ error: 'رباتی به این کانال متصل نیست' });
  try {
    const [chat, members] = await Promise.all([
      tg.getChat(bot.token, ch.chat_id),
      tg.getChatMemberCount(bot.token, ch.chat_id).catch(() => ch.members_count),
    ]);
    db.prepare("UPDATE channels SET title = ?, username = ?, description = ?, members_count = ?, updated_at = datetime('now') WHERE id = ?")
      .run(chat.title || ch.title, chat.username || ch.username || '', chat.description || ch.description || '', members, ch.id);
    res.json(db.prepare('SELECT * FROM channels WHERE id = ?').get(ch.id));
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// Posts inside channel
router.get('/:id/posts', (req, res) => {
  const items = db.prepare('SELECT * FROM posts WHERE channel_id = ? ORDER BY id DESC LIMIT 100').all(req.params.id);
  res.json({ items });
});

module.exports = router;
