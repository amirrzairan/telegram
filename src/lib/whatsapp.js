'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { db, event, DB_PATH } = require('./db');

const WA_DATA_DIR = process.env.WA_DATA_DIR || path.join(path.dirname(DB_PATH === ':memory:' ? path.join(__dirname, '..', '..', 'data', 'x') : DB_PATH), 'wa');

const sessions = new Map(); // id -> { sock, status, qr, starting }
let baileys = null;

async function loadBaileys() {
  if (!baileys) baileys = await import('baileys');
  return baileys;
}

function updateSession(id, patch) {
  const fields = Object.keys(patch);
  if (!fields.length) return;
  const sets = fields.map((f) => `${f} = ?`).join(', ');
  db.prepare(`UPDATE whatsapp_sessions SET ${sets}, updated_at = datetime('now') WHERE id = ?`)
    .run(...fields.map((f) => patch[f]), id);
}

function listSessions() {
  return db.prepare('SELECT id, name, phone, status, qr, last_error, created_at, updated_at FROM whatsapp_sessions ORDER BY id DESC').all();
}

function getSession(id) {
  return db.prepare('SELECT * FROM whatsapp_sessions WHERE id = ?').get(id);
}

function createSession(name) {
  const info = db.prepare('INSERT INTO whatsapp_sessions (name) VALUES (?)').run(name);
  return getSession(info.lastInsertRowid);
}

async function startSession(id) {
  const row = getSession(id);
  if (!row) throw new Error('Session not found');
  if (sessions.get(id)?.sock) return sessions.get(id);
  const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, Browsers } = await loadBaileys();
  const dir = path.join(WA_DATA_DIR, String(id));
  fs.mkdirSync(dir, { recursive: true });
  const { state, saveCreds } = await useMultiFileAuthState(dir);
  let version;
  try { ({ version } = await fetchLatestBaileysVersion()); } catch { version = undefined; }

  const entry = { sock: null, status: 'connecting', qr: '', reconnect: true, id };
  sessions.set(id, entry);
  updateSession(id, { status: 'connecting', qr: '', last_error: '' });

  const sock = makeWASocket({
    auth: state, version, browser: Browsers.ubuntu('Chrome'),
    printQRInTerminal: false, syncFullHistory: false,
    markOnlineOnConnect: false,
  });
  entry.sock = sock;
  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      entry.qr = qr;
      let dataUrl = '';
      try { dataUrl = await require('qrcode').toDataURL(qr, { width: 320, margin: 1 }); } catch { /* ignore */ }
      updateSession(id, { status: 'qr', qr: dataUrl || qr });
      event('whatsapp_qr', 'session', id);
    }
    if (connection === 'open') {
      entry.qr = '';
      const me = sock.user;
      const phone = me?.id ? String(me.id).split(':')[0] : '';
      updateSession(id, { status: 'connected', qr: '', phone, last_error: '' });
      entry.status = 'connected';
      event('whatsapp_connected', 'session', id, { phone });
      console.log(`[whatsapp] session ${id} connected (${phone})`);
    }
    if (connection === 'close') {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const loggedOut = statusCode === DisconnectReason.loggedOut;
      entry.sock = null;
      entry.status = 'disconnected';
      updateSession(id, { status: 'disconnected', qr: '', last_error: loggedOut ? 'Logged out from phone' : String(lastDisconnect?.error?.message || 'Connection closed') });
      if (loggedOut) {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
        sessions.delete(id);
      } else if (entry.reconnect) {
        setTimeout(() => { if (sessions.get(id)?.reconnect) startSession(id).catch(() => {}); }, 4000);
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe) continue;
      const text = msg.message.conversation || msg.message.extendedTextMessage?.text || msg.message.imageMessage?.caption || '';
      const from = msg.key.remoteJid || '';
      db.prepare('INSERT INTO whatsapp_messages (session_id, direction, from_number, text, status) VALUES (?, ?, ?, ?, ?)')
        .run(id, 'in', String(from).replace(/@.*/, ''), text, 'received');
      event('whatsapp_message_in', 'session', id);
    }
  });

  return entry;
}

function stopSession(id) {
  const entry = sessions.get(id);
  if (entry) {
    entry.reconnect = false;
    try { entry.sock?.end?.(undefined); } catch { /* ignore */ }
    sessions.delete(id);
  }
  const row = getSession(id);
  if (row) updateSession(id, { status: 'disconnected', qr: '' });
}

async function logoutSession(id) {
  const entry = sessions.get(id);
  try { await entry?.sock?.logout?.(); } catch { /* ignore */ }
  stopSession(id);
  const dir = path.join(WA_DATA_DIR, String(id));
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
  updateSession(id, { status: 'disconnected', qr: '', phone: '', last_error: '' });
}

function normalizeJid(number) {
  const clean = String(number).replace(/[^\d]/g, '');
  return `${clean}@s.whatsapp.net`;
}

async function sendText(id, toNumber, text) {
  const entry = sessions.get(id);
  if (!entry?.sock || entry.status !== 'connected') throw new Error('واتساپ متصل نیست؛ ابتدا QR را اسکن کنید');
  const jid = String(toNumber).includes('@') ? String(toNumber) : normalizeJid(toNumber);
  const result = await entry.sock.sendMessage(jid, { text });
  db.prepare('INSERT INTO whatsapp_messages (session_id, direction, to_number, text, status) VALUES (?, ?, ?, ?, ?)')
    .run(id, 'out', String(jid).replace(/@.*/, ''), text, 'sent');
  event('whatsapp_message_out', 'session', id);
  return { id: result?.key?.id || null, to: jid };
}

function activeSession() {
  for (const [id, entry] of sessions) if (entry.status === 'connected') return { id, sock: entry.sock };
  return null;
}

function connectedCount() {
  let n = 0;
  for (const entry of sessions.values()) if (entry.status === 'connected') n++;
  return n;
}

function restoreOnBoot() {
  const rows = db.prepare("SELECT id FROM whatsapp_sessions WHERE status IN ('connected','connecting','qr')").all();
  for (const r of rows) startSession(r.id).catch((e) => console.error('[whatsapp restore]', e.message));
}

module.exports = { listSessions, getSession, createSession, startSession, stopSession, logoutSession, sendText, activeSession, connectedCount, restoreOnBoot, updateSession, sessions };
