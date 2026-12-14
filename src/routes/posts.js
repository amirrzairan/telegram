'use strict';
const express = require('express');
const { db, event } = require('../lib/db');
const tg = require('../lib/telegram');
const { publishPost } = require('../lib/scheduler');

const router = express.Router();

router.get('/', (req, res) => {
  const { status = '', channel_id = '' } = req.query;
  const where = [];
  const params = [];
  if (status) { where.push('p.status = ?'); params.push(status); }
  if (channel_id) { where.push('p.channel_id = ?'); params.push(channel_id); }
  const items = db.prepare(`SELECT p.*, c.title AS channel_title, c.chat_id AS channel_chat_id, b.name AS bot_name
    FROM posts p LEFT JOIN channels c ON c.id = p.channel_id LEFT JOIN bots b ON b.id = p.bot_id
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY p.id DESC LIMIT 200`).all(...params);
  res.json({ items });
});

router.post('/', (req, res) => {
  const { channel_id, bot_id = null, content, media_url = '', status = 'draft', scheduled_at = null } = req.body || {};
  if (!channel_id || !content) return res.status(400).json({ error: 'کانال و متن پست الزامی است' });
  const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(channel_id);
  if (!channel) return res.status(404).json({ error: 'کانال یافت نشد' });
  const finalBot = bot_id || channel.bot_id || null;
  const info = db.prepare('INSERT INTO posts (channel_id, bot_id, content, media_url, status, scheduled_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(channel_id, finalBot, content, media_url, status === 'scheduled' ? 'scheduled' : (status === 'published' ? 'draft' : 'draft'), scheduled_at);
  let post = db.prepare('SELECT * FROM posts WHERE id = ?').get(info.lastInsertRowid);
  if (status === 'published') {
    publishPost(post.id).then((p) => { post = p; res.status(201).json(post); })
      .catch((err) => res.status(400).json({ error: err.message, post }));
    return;
  }
  event('post_created', 'post', post.id);
  res.status(201).json(post);
});

router.put('/:id', (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'پست یافت نشد' });
  const { content = post.content, media_url = post.media_url, status = post.status, scheduled_at = post.scheduled_at, channel_id = post.channel_id, bot_id = post.bot_id } = req.body || {};
  db.prepare(`UPDATE posts SET content = ?, media_url = ?, status = ?, scheduled_at = ?, channel_id = ?, bot_id = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(content, media_url, status, scheduled_at, channel_id, bot_id, post.id);
  res.json(db.prepare('SELECT * FROM posts WHERE id = ?').get(post.id));
});

router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM posts WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'پست یافت نشد' });
  res.json({ ok: true });
});

router.post('/:id/publish', async (req, res) => {
  try {
    const post = await publishPost(Number(req.params.id));
    res.json(post);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.post('/:id/delete-telegram', async (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'پست یافت نشد' });
  const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(post.channel_id);
  const bot = db.prepare('SELECT * FROM bots WHERE id = ?').get(post.bot_id || channel?.bot_id);
  if (!bot || !post.telegram_message_id) return res.status(400).json({ error: 'پست منتشر نشده است' });
  try {
    await tg.call(bot.token, 'deleteMessage', { chat_id: channel.chat_id, message_id: post.telegram_message_id });
    db.prepare("UPDATE posts SET status = 'deleted', updated_at = datetime('now') WHERE id = ?").run(post.id);
    res.json({ ok: true });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

module.exports = router;
