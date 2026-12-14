'use strict';
const express = require('express');
const { db, get } = require('../lib/db');
const whatsapp = require('../lib/whatsapp');

const router = express.Router();
const count = (sql, ...args) => db.prepare(sql).get(...args).c;

router.get('/', (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const stats = {
    users: count('SELECT COUNT(*) c FROM users'),
    active_users: count("SELECT COUNT(*) c FROM users WHERE status = 'active'"),
    bots: count('SELECT COUNT(*) c FROM bots'),
    channels: count('SELECT COUNT(*) c FROM channels'),
    posts: count('SELECT COUNT(*) c FROM posts'),
    published_posts: count("SELECT COUNT(*) c FROM posts WHERE status = 'published'"),
    campaigns: count('SELECT COUNT(*) c FROM campaigns'),
    landing_pages: count('SELECT COUNT(*) c FROM landing_pages'),
    landing_visits: count('SELECT COUNT(*) c FROM landing_visits'),
    landing_submissions: count('SELECT COUNT(*) c FROM landing_submissions'),
    whatsapp_connected: whatsapp.connectedCount(),
    whatsapp_sessions: count('SELECT COUNT(*) c FROM whatsapp_sessions'),
    messages_today: count("SELECT COUNT(*) c FROM messages WHERE date(created_at) = ?", today),
    new_users_today: count("SELECT COUNT(*) c FROM users WHERE date(created_at) = ?", today),
  };

  const last7 = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    last7.push({
      date: d,
      visitors: db.prepare("SELECT COUNT(*) c FROM landing_visits WHERE date(created_at) = ?").get(d).c,
      submissions: db.prepare("SELECT COUNT(*) c FROM landing_submissions WHERE date(created_at) = ?").get(d).c,
      messages: db.prepare("SELECT COUNT(*) c FROM messages WHERE date(created_at) = ?").get(d).c,
      new_users: db.prepare("SELECT COUNT(*) c FROM users WHERE date(created_at) = ?").get(d).c,
    });
  }

  res.json({
    stats,
    chart: last7,
    recent_users: db.prepare('SELECT id, name, email, phone, status, source, created_at FROM users ORDER BY id DESC LIMIT 6').all(),
    recent_submissions: db.prepare(`SELECT s.id, s.name, s.phone, s.email, s.message, s.created_at, p.title AS page_title, p.slug
      FROM landing_submissions s LEFT JOIN landing_pages p ON p.id = s.page_id ORDER BY s.id DESC LIMIT 6`).all(),
    recent_posts: db.prepare(`SELECT p.id, p.content, p.status, p.created_at, c.title AS channel_title
      FROM posts p LEFT JOIN channels c ON c.id = p.channel_id ORDER BY p.id DESC LIMIT 6`).all(),
    channels: db.prepare('SELECT id, title, username, members_count, type FROM channels ORDER BY id DESC LIMIT 6').all(),
    health: {
      telegram_configured: !!get('telegram_default_bot_token'),
      public_url: get('public_url', ''),
      whatsapp_connected: whatsapp.connectedCount(),
    },
  });
});

module.exports = router;
