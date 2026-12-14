'use strict';
const express = require('express');
const { db, event } = require('../lib/db');

const router = express.Router();

function parseBlocks(blocks) {
  if (Array.isArray(blocks)) return blocks;
  try { return JSON.parse(blocks || '[]'); } catch { return []; }
}

router.get('/', (req, res) => {
  const items = db.prepare('SELECT * FROM landing_pages ORDER BY id DESC').all()
    .map((p) => ({ ...p, blocks: parseBlocks(p.blocks) }));
  res.json({ items });
});

router.get('/:id', (req, res) => {
  const page = db.prepare('SELECT * FROM landing_pages WHERE id = ?').get(req.params.id);
  if (!page) return res.status(404).json({ error: 'لندینگ یافت نشد' });
  const visits = db.prepare("SELECT date(created_at) d, COUNT(*) c FROM landing_visits WHERE page_id = ? GROUP BY d ORDER BY d DESC LIMIT 14").all(page.id);
  const submissions = db.prepare('SELECT * FROM landing_submissions WHERE page_id = ? ORDER BY id DESC LIMIT 50').all(page.id);
  res.json({ page: { ...page, blocks: parseBlocks(page.blocks) }, visits, submissions });
});

router.post('/', (req, res) => {
  const { slug, title, description = '', blocks = [], published = 0 } = req.body || {};
  if (!slug || !title) return res.status(400).json({ error: 'اسلاگ و عنوان الزامی است' });
  if (!/^[a-z0-9-]+$/i.test(slug)) return res.status(400).json({ error: 'اسلاگ فقط می‌تواند شامل حروف، اعداد و خط تیره باشد' });
  try {
    const info = db.prepare('INSERT INTO landing_pages (slug, title, description, blocks, published) VALUES (?, ?, ?, ?, ?)')
      .run(slug.toLowerCase(), title, description, JSON.stringify(parseBlocks(blocks)), published ? 1 : 0);
    const page = db.prepare('SELECT * FROM landing_pages WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ ...page, blocks: parseBlocks(page.blocks) });
  } catch { res.status(400).json({ error: 'این اسلاگ قبلاً استفاده شده است' }); }
});

router.put('/:id', (req, res) => {
  const page = db.prepare('SELECT * FROM landing_pages WHERE id = ?').get(req.params.id);
  if (!page) return res.status(404).json({ error: 'لندینگ یافت نشد' });
  const { slug = page.slug, title = page.title, description = page.description, blocks = parseBlocks(page.blocks), published = page.published } = req.body || {};
  try {
    db.prepare("UPDATE landing_pages SET slug = ?, title = ?, description = ?, blocks = ?, published = ?, updated_at = datetime('now') WHERE id = ?")
      .run(String(slug).toLowerCase(), title, description, JSON.stringify(parseBlocks(blocks)), published ? 1 : 0, page.id);
  } catch { return res.status(400).json({ error: 'این اسلاگ قبلاً استفاده شده است' }); }
  const updated = db.prepare('SELECT * FROM landing_pages WHERE id = ?').get(page.id);
  res.json({ ...updated, blocks: parseBlocks(updated.blocks) });
});

router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM landing_pages WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'لندینگ یافت نشد' });
  res.json({ ok: true });
});

router.post('/:id/publish', (req, res) => {
  const page = db.prepare('SELECT * FROM landing_pages WHERE id = ?').get(req.params.id);
  if (!page) return res.status(404).json({ error: 'لندینگ یافت نشد' });
  const next = page.published ? 0 : 1;
  db.prepare("UPDATE landing_pages SET published = ?, updated_at = datetime('now') WHERE id = ?").run(next, page.id);
  res.json({ ok: true, published: !!next });
});

module.exports = { router, parseBlocks };
