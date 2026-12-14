'use strict';
const express = require('express');
const { db } = require('../lib/db');
const { login, logout, authMiddleware, createAdmin } = require('../lib/auth');

const router = express.Router();

router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'نام کاربری و رمز عبور الزامی است' });
  const result = login(username, password);
  if (!result) return res.status(401).json({ error: 'نام کاربری یا رمز عبور اشتباه است' });
  res.json(result);
});

router.post('/logout', authMiddleware, (req, res) => {
  logout(req.token);
  res.json({ ok: true });
});

router.get('/me', authMiddleware, (req, res) => res.json({ admin: req.admin }));

router.post('/change-password', authMiddleware, (req, res) => {
  const { newPassword } = req.body || {};
  if (!newPassword || newPassword.length < 6) return res.status(400).json({ error: 'رمز جدید باید حداقل ۶ کاراکتر باشد' });
  const { hashPassword } = require('../lib/auth');
  db.prepare('UPDATE admin_users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), req.admin.id);
  res.json({ ok: true });
});

module.exports = router;
