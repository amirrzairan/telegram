'use strict';
const crypto = require('node:crypto');
const { db } = require('./db');

const SESSION_DAYS = 7;

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

function createAdmin(username, password, role = 'admin') {
  const info = db.prepare('INSERT INTO admin_users (username, password_hash, role) VALUES (?, ?, ?)')
    .run(username, hashPassword(password), role);
  return db.prepare('SELECT id, username, role, created_at FROM admin_users WHERE id = ?').get(info.lastInsertRowid);
}

function login(username, password) {
  const admin = db.prepare('SELECT * FROM admin_users WHERE username = ?').get(username);
  if (!admin || !verifyPassword(password, admin.password_hash)) return null;
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  db.prepare('INSERT INTO sessions (token, admin_id, expires_at) VALUES (?, ?, ?)').run(token, admin.id, expires);
  return { token, expires_at: expires, admin: { id: admin.id, username: admin.username, role: admin.role } };
}

function logout(token) {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

function getAdminByToken(token) {
  if (!token) return null;
  const row = db.prepare(`
    SELECT a.id, a.username, a.role, s.expires_at FROM sessions s
    JOIN admin_users a ON a.id = s.admin_id WHERE s.token = ?`).get(token);
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  return { id: row.id, username: row.username, role: row.role };
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : (req.cookies?.token || req.query.token);
  const admin = getAdminByToken(token);
  if (!admin) return res.status(401).json({ error: 'Unauthorized', message: 'وارد حساب خود شوید' });
  req.admin = admin;
  req.token = token;
  next();
}

module.exports = { hashPassword, verifyPassword, createAdmin, login, logout, getAdminByToken, authMiddleware };
