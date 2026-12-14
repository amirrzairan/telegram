'use strict';
const express = require('express');
const { db, event } = require('../lib/db');

const router = express.Router();

function parseTags(tags) {
  if (Array.isArray(tags)) return tags.join(',');
  return String(tags || '').split(',').map((t) => t.trim()).filter(Boolean).join(',');
}

router.get('/', (req, res) => {
  const { q = '', status = '', role = '', page = 1, limit = 20, sort = 'id', order = 'desc' } = req.query;
  const where = [];
  const params = [];
  if (q) { where.push('(name LIKE ? OR email LIKE ? OR phone LIKE ?)'); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  if (status) { where.push('status = ?'); params.push(status); }
  if (role) { where.push('role = ?'); params.push(role); }
  const sqlWhere = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const allowedSort = ['id', 'name', 'created_at', 'updated_at', 'last_seen_at', 'status'];
  const sortCol = allowedSort.includes(sort) ? sort : 'id';
  const dir = String(order).toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  const lim = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 200);
  const off = Math.max((parseInt(page, 10) || 1) - 1, 0) * lim;
  const total = db.prepare(`SELECT COUNT(*) c FROM users ${sqlWhere}`).get(...params).c;
  const items = db.prepare(`SELECT * FROM users ${sqlWhere} ORDER BY ${sortCol} ${dir} LIMIT ? OFFSET ?`).all(...params, lim, off);
  res.json({ items, total, page: Number(page) || 1, limit: lim, pages: Math.ceil(total / lim) || 1 });
});

router.get('/export', (req, res) => {
  const rows = db.prepare('SELECT id, name, email, phone, role, status, tags, source, created_at FROM users ORDER BY id DESC').all();
  const header = 'id,name,email,phone,role,status,tags,source,created_at';
  const csv = [header, ...rows.map((r) => [r.id, r.name, r.email, r.phone, r.role, r.status, r.tags, r.source, r.created_at]
    .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="users.csv"');
  res.send('\uFEFF' + csv);
});

router.get('/:id', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'کاربر یافت نشد' });
  const messages = db.prepare('SELECT * FROM messages WHERE chat_id = ? ORDER BY id DESC LIMIT 20').all(user.phone || '');
  res.json({ user, messages });
});

router.post('/', (req, res) => {
  const { name, email = '', phone = '', role = 'user', status = 'active', tags = '', source = 'admin' } = req.body || {};
  if (!name) return res.status(400).json({ error: 'نام کاربر الزامی است' });
  try {
    const info = db.prepare('INSERT INTO users (name, email, phone, role, status, tags, source) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(name, email || null, phone, role, status, parseTags(tags), source);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
    event('user_created', 'user', user.id);
    res.status(201).json(user);
  } catch (err) {
    res.status(400).json({ error: 'ایمیل تکراری است' });
  }
});

router.put('/:id', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'کاربر یافت نشد' });
  const { name = user.name, email = user.email, phone = user.phone, role = user.role, status = user.status, tags = user.tags } = req.body || {};
  try {
    db.prepare(`UPDATE users SET name = ?, email = ?, phone = ?, role = ?, status = ?, tags = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(name, email || null, phone, role, status, parseTags(tags), user.id);
    res.json(db.prepare('SELECT * FROM users WHERE id = ?').get(user.id));
  } catch { res.status(400).json({ error: 'ایمیل تکراری است' }); }
});

router.patch('/:id/status', (req, res) => {
  const { status } = req.body || {};
  if (!['active', 'inactive', 'blocked'].includes(status)) return res.status(400).json({ error: 'وضعیت نامعتبر است' });
  const info = db.prepare("UPDATE users SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'کاربر یافت نشد' });
  event('user_status_changed', 'user', Number(req.params.id), { status });
  res.json(db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'کاربر یافت نشد' });
  res.json({ ok: true });
});

router.post('/import', (req, res) => {
  const { rows = [] } = req.body || {};
  let inserted = 0, skipped = 0;
  const stmt = db.prepare('INSERT OR IGNORE INTO users (name, email, phone, tags, source) VALUES (?, ?, ?, ?, ?)');
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r?.name && !r?.phone && !r?.email) { skipped++; continue; }
    const info = stmt.run(r.name || r.phone || r.email, r.email || null, r.phone || '', parseTags(r.tags), r.source || 'import');
    if (info.changes) inserted++; else skipped++;
  }
  res.json({ inserted, skipped });
});

module.exports = router;
