'use strict';
const express = require('express');
const { db } = require('../lib/db');
const whatsapp = require('../lib/whatsapp');

const router = express.Router();

router.get('/status', (req, res) => {
  res.json({ items: whatsapp.listSessions() });
});

router.get('/sessions', (req, res) => {
  res.json({ items: whatsapp.listSessions() });
});

router.post('/sessions', (req, res) => {
  const { name } = req.body || {};
  if (!name) return res.status(400).json({ error: 'نام سشن الزامی است' });
  res.status(201).json(whatsapp.createSession(name));
});

router.get('/sessions/:id', (req, res) => {
  const row = whatsapp.getSession(req.params.id);
  if (!row) return res.status(404).json({ error: 'سشن یافت نشد' });
  const messages = db.prepare('SELECT * FROM whatsapp_messages WHERE session_id = ? ORDER BY id DESC LIMIT 100').all(row.id);
  res.json({ session: row, messages });
});

router.post('/sessions/:id/start', async (req, res) => {
  try {
    await whatsapp.startSession(Number(req.params.id));
    res.json({ ok: true, message: 'در حال اتصال؛ QR را اسکن کنید' });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.post('/sessions/:id/stop', (req, res) => {
  whatsapp.stopSession(Number(req.params.id));
  res.json({ ok: true });
});

router.post('/sessions/:id/logout', async (req, res) => {
  await whatsapp.logoutSession(Number(req.params.id));
  res.json({ ok: true });
});

router.delete('/sessions/:id', (req, res) => {
  whatsapp.stopSession(Number(req.params.id));
  const info = db.prepare('DELETE FROM whatsapp_sessions WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'سشن یافت نشد' });
  res.json({ ok: true });
});

router.post('/send', async (req, res) => {
  const { session_id, to, text } = req.body || {};
  if (!to || !text) return res.status(400).json({ error: 'شماره و متن الزامی است' });
  let sid = session_id;
  if (!sid) {
    const active = whatsapp.activeSession();
    if (!active) return res.status(400).json({ error: 'هیچ سشن متصلی وجود ندارد' });
    sid = active.id;
  }
  try {
    const result = await whatsapp.sendText(Number(sid), to, String(text));
    res.json({ ok: true, ...result });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.get('/messages', (req, res) => {
  const items = db.prepare(`SELECT m.*, s.name AS session_name FROM whatsapp_messages m
    LEFT JOIN whatsapp_sessions s ON s.id = m.session_id ORDER BY m.id DESC LIMIT 150`).all();
  res.json({ items });
});

module.exports = router;
