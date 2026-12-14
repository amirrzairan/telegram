'use strict';
const express = require('express');
const { db } = require('../lib/db');

const router = express.Router();

router.get('/overview', (req, res) => {
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 14, 1), 90);
  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    series.push({
      date: d,
      visits: db.prepare('SELECT COUNT(*) c FROM landing_visits WHERE date(created_at) = ?').get(d).c,
      submissions: db.prepare('SELECT COUNT(*) c FROM landing_submissions WHERE date(created_at) = ?').get(d).c,
      new_users: db.prepare('SELECT COUNT(*) c FROM users WHERE date(created_at) = ?').get(d).c,
      telegram_messages: db.prepare("SELECT COUNT(*) c FROM messages WHERE direction = 'in' AND date(created_at) = ?").get(d).c,
      whatsapp_messages: db.prepare("SELECT COUNT(*) c FROM whatsapp_messages WHERE direction = 'out' AND date(created_at) = ?").get(d).c,
    });
  }
  const topEvents = db.prepare('SELECT event, COUNT(*) c FROM analytics_events GROUP BY event ORDER BY c DESC LIMIT 12').all();
  const topPages = db.prepare('SELECT slug, title, visits, submissions FROM landing_pages ORDER BY visits DESC LIMIT 10').all();
  const sources = db.prepare('SELECT source, COUNT(*) c FROM users GROUP BY source ORDER BY c DESC LIMIT 10').all();
  res.json({ series, topEvents, topPages, sources });
});

router.get('/events', (req, res) => {
  const items = db.prepare('SELECT * FROM analytics_events ORDER BY id DESC LIMIT 200').all();
  res.json({ items });
});

module.exports = router;
