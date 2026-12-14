'use strict';
const assert = require('node:assert/strict');
const express = require('express');
process.env.DB_PATH = ':memory:';
const { db, migrate } = require('../src/lib/db');
const tg = require('../src/lib/telegram');
let captured;
tg.setWebhook = async (_token, url) => { captured = url; };
const { router } = require('../src/routes/bots');
(async () => {
  migrate();
  db.prepare("INSERT INTO bots (name, token) VALUES ('test', 'test-token')").run();
  const app = express(); app.set('trust proxy', 1); app.locals.basePath = '/telegram'; app.use(express.json()); app.use('/telegram/api/bots', router);
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/telegram/api/bots/1/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-Proto': 'https', 'X-Forwarded-Host': 'example.com', Host: 'example.com' }, body: '{}' });
    assert.equal(res.status, 200);
    assert.equal(new URL(captured).protocol, 'https:');
    assert.equal(new URL(captured).pathname, '/telegram/api/webhook/telegram/1');
    console.log('✅ Webhook sub-path URL test passed!');
  } finally { server.close(); db.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
