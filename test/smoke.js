'use strict';
/**
 * End-to-end smoke test: boots the server on a random port with an isolated DB,
 * then exercises the API: auth, users, bots, channels, posts(CRUD), campaigns,
 * auto-replies, landing pages (public visit + submit), analytics, settings.
 */
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const assert = require('node:assert');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'teligram-test-'));
const PORT = 4100 + Math.floor(Math.random() * 400);
const BASE = `http://127.0.0.1:${PORT}`;

const env = { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', DB_PATH: path.join(tmp, 'app.db'), WA_DATA_DIR: path.join(tmp, 'wa'), ADMIN_USERNAME: 'admin', ADMIN_PASSWORD: 'admin123' };

const BASE_PATH = '/telegram';
const PORT2 = PORT + 1;
const BASE2 = `http://127.0.0.1:${PORT2}${BASE_PATH}`;
const env2 = { ...env, PORT: String(PORT2), BASE_PATH, DB_PATH: path.join(tmp, 'app2.db'), WA_DATA_DIR: path.join(tmp, 'wa2') };

const server = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
const server2 = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'server.js')], { env: env2, stdio: ['ignore', 'pipe', 'pipe'] });
let serverLog = '';
server.stdout.on('data', (d) => { serverLog += d; });
server.stderr.on('data', (d) => { serverLog += d; });
server2.stdout.on('data', (d) => { serverLog += '[subpath] ' + d; });
server2.stderr.on('data', (d) => { serverLog += '[subpath] ' + d; });

async function req(method, url, body, token, base = BASE) {
  const res = await fetch(base + url, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty */ }
  return { status: res.status, data };
}

async function waitForServer() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(BASE + '/api/health');
      const r2 = await fetch(BASE2 + '/api/health');
      if (r.ok && r2.ok) return;
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Server did not start:\n' + serverLog);
}

(async () => {
  try {
    await waitForServer();

    // --- auth ---
    let r = await req('GET', '/api/dashboard');
    assert.strictEqual(r.status, 401, 'dashboard should require auth');
    r = await req('POST', '/api/auth/login', { username: 'admin', password: 'wrong' });
    assert.strictEqual(r.status, 401, 'wrong password rejected');
    r = await req('POST', '/api/auth/login', { username: 'admin', password: 'admin123' });
    assert.strictEqual(r.status, 200, 'login ok');
    const token = r.data.token;
    assert.ok(token, 'got token');
    r = await req('GET', '/api/auth/me', null, token);
    assert.strictEqual(r.data.admin.username, 'admin');

    // Inbox requires authentication and only sends to known conversations.
    r = await req('GET', '/api/inbox');
    assert.strictEqual(r.status, 401);
    r = await req('GET', '/api/inbox', null, token);
    assert.strictEqual(r.status, 200);
    assert.deepStrictEqual(r.data.items, []);
    r = await req('POST', '/api/inbox/1/123', { text: 'hello' }, token);
    assert.strictEqual(r.status, 404);
    r = await req('POST', '/api/inbox/1/123', { text: '' }, token);
    assert.strictEqual(r.status, 400);

    // --- users CRUD ---
    r = await req('POST', '/api/users', { name: 'علی رضایی', phone: '989121234567', email: 'ali@example.com', tags: 'vip, customer' }, token);
    assert.strictEqual(r.status, 201, 'create user');
    const userId = r.data.id;
    r = await req('GET', '/api/users?q=علی', null, token);
    assert.strictEqual(r.data.total, 1, 'search user');
    r = await req('PUT', `/api/users/${userId}`, { name: 'علی رضایی', status: 'active', tags: 'vip' }, token);
    assert.strictEqual(r.status, 200);
    r = await req('PATCH', `/api/users/${userId}/status`, { status: 'blocked' }, token);
    assert.strictEqual(r.data.status, 'blocked');
    await req('PATCH', `/api/users/${userId}/status`, { status: 'active' }, token);
    r = await req('POST', '/api/users/import', { rows: [{ name: 'سارا', phone: '989121112222' }, { name: 'رضا', phone: '989123334444' }] }, token);
    assert.strictEqual(r.data.inserted, 2, 'import users');

    // --- channels + posts ---
    r = await req('POST', '/api/channels', { chat_id: '@test_channel', title: 'کانال تست', type: 'channel' }, token);
    assert.strictEqual(r.status, 201, 'create channel');
    const channelId = r.data.id;
    r = await req('GET', '/api/channels', null, token);
    assert.strictEqual(r.data.items.length, 1);

    r = await req('POST', '/api/posts', { channel_id: channelId, content: 'سلام دنیا', status: 'draft' }, token);
    assert.strictEqual(r.status, 201, 'create draft post');
    const postId = r.data.id;
    r = await req('POST', '/api/posts', { channel_id: channelId, content: 'پست زمان‌بندی', status: 'scheduled', scheduled_at: '2030-01-01 10:00:00' }, token);
    assert.strictEqual(r.data.status, 'scheduled', 'scheduled post');
    r = await req('PUT', `/api/posts/${postId}`, { content: 'ویرایش شد' }, token);
    assert.strictEqual(r.data.content, 'ویرایش شد');
    r = await req('GET', '/api/posts', null, token);
    assert.strictEqual(r.data.items.length, 2);

    // --- campaigns ---
    r = await req('POST', '/api/campaigns', { name: 'کمپین تست', channel: 'sms', audience: 'all', message: 'سلام {{name}}' }, token);
    assert.strictEqual(r.status, 201, 'create campaign');
    const campId = r.data.id;
    r = await req('POST', `/api/campaigns/${campId}/send`, {}, token);
    assert.strictEqual(r.data.status, 'sent', 'campaign sent (sms queue)');
    assert.strictEqual(r.data.sent, 3, 'campaign reached 3 active users');
    r = await req('GET', `/api/campaigns/${campId}`, null, token);
    assert.strictEqual(r.data.logs.length, 3, 'broadcast logs written');

    // --- auto replies ---
    r = await req('POST', '/api/auto-replies', { trigger_text: 'قیمت', match_type: 'contains', reply_text: 'لیست قیمت...' }, token);
    assert.strictEqual(r.status, 201);
    const arId = r.data.id;
    r = await req('GET', '/api/auto-replies', null, token);
    assert.strictEqual(r.data.items.length, 1);
    r = await req('PUT', `/api/auto-replies/${arId}`, { trigger_text: 'هزینه', match_type: 'exact', reply_text: 'پاسخ جدید' }, token);
    assert.strictEqual(r.status, 200, 'edit auto reply');
    assert.strictEqual(r.data.trigger_text, 'هزینه');
    r = await req('PUT', `/api/auto-replies/${arId}`, { match_type: 'invalid' }, token);
    assert.strictEqual(r.status, 400, 'invalid rule rejected');
    r = await req('PUT', `/api/auto-replies/${arId}`, { trigger_text: '   ' }, token);
    assert.strictEqual(r.status, 400, 'empty trigger rejected');

    // --- landing pages + public flow ---
    r = await req('POST', '/api/landing', { slug: 'course', title: 'دوره رایگان', blocks: [{ type: 'hero', title: 'سلام', subtitle: 'تست' }, { type: 'form', title: 'ثبت‌نام', fields: 'name,phone' }] }, token);
    assert.strictEqual(r.status, 201, 'create landing');
    const pageId = r.data.id;
    r = await req('GET', '/api/public/landing/course');
    assert.strictEqual(r.status, 404, 'unpublished page hidden');
    r = await req('POST', `/api/landing/${pageId}/publish`, {}, token);
    assert.strictEqual(r.data.published, true, 'published landing');
    r = await req('GET', '/api/public/landing/course');
    assert.strictEqual(r.status, 200, 'public landing visible');
    assert.strictEqual(r.data.blocks.length, 2);
    r = await req('POST', '/api/public/landing/course/submit', { name: 'مریم', phone: '989120000000', message: 'سلام' });
    assert.strictEqual(r.status, 201, 'landing submission created');
    r = await req('GET', `/api/landing/${pageId}`, null, token);
    assert.strictEqual(r.data.page.visits, 1, 'visit counted');
    assert.strictEqual(r.data.submissions.length, 1, 'submission listed');
    r = await req('GET', '/api/users?q=مریم', null, token);
    assert.strictEqual(r.data.total, 1, 'landing lead saved as user');
    assert.strictEqual(r.data.items[0].source, 'landing:course');

    // --- whatsapp sessions (no QR needed) ---
    r = await req('POST', '/api/whatsapp/sessions', { name: 'پشتیبانی' }, token);
    assert.strictEqual(r.status, 201);
    r = await req('GET', '/api/whatsapp/status', null, token);
    assert.strictEqual(r.data.items.length, 1);

    // --- analytics + dashboard + settings ---
    r = await req('GET', '/api/analytics/overview?days=7', null, token);
    assert.strictEqual(r.data.series.length, 7);
    assert.ok(r.data.topPages.length >= 1);
    r = await req('GET', '/api/dashboard', null, token);
    assert.strictEqual(r.data.stats.users, 4, 'dashboard user count (3 + 1 lead)');
    r = await req('PUT', '/api/settings', { public_url: 'http://example.com' }, token);
    assert.strictEqual(r.status, 400, 'public URL requires HTTPS');
    r = await req('PUT', '/api/settings', { public_url: 'https://example.com/telegram?test=1' }, token);
    assert.strictEqual(r.status, 400, 'public URL rejects query parameters');
    r = await req('PUT', '/api/settings', { site_name: 'پنل من', public_url: 'https://example.com' }, token);
    assert.strictEqual(r.data.settings.site_name, 'پنل من');

    // --- static files ---
    r = await fetch(BASE + '/');
    assert.strictEqual(r.status, 200, 'admin html served');
    r = await fetch(BASE + '/p/course');
    assert.strictEqual(r.status, 200, 'public landing html served');
    r = await fetch(BASE + '/css/app.css');
    assert.strictEqual(r.status, 200);
    r = await fetch(BASE + '/js/pages2.js');
    assert.strictEqual(r.status, 200);

    // --- cleanup checks ---
    r = await req('DELETE', `/api/auto-replies/${arId}`, null, token);
    assert.strictEqual(r.status, 200);
    r = await req('DELETE', `/api/users/${userId}`, null, token);
    assert.strictEqual(r.status, 200);

    // --- sub-path mode (BASE_PATH=/telegram) ---
    r = await req('GET', '/api/health', null, null, BASE2);
    assert.strictEqual(r.status, 200, 'subpath health ok');
    assert.strictEqual(r.data.base_path, BASE_PATH, 'health reports base_path');
    r = await req('POST', '/api/auth/login', { username: 'admin', password: 'admin123' }, null, BASE2);
    assert.strictEqual(r.status, 200, 'subpath login ok');
    const token2 = r.data.token;
    r = await req('GET', '/api/dashboard', null, token2, BASE2);
    assert.strictEqual(r.status, 200, 'subpath dashboard ok');
    // API should NOT be available at root when BASE_PATH is set
    r = await req('GET', '/api/dashboard', null, token2, `http://127.0.0.1:${PORT2}`);
    assert.strictEqual(r.status, 404, 'root api disabled in subpath mode');
    // HTML references the base path
    let htmlRes = await fetch(`http://127.0.0.1:${PORT2}${BASE_PATH}/`);
    assert.strictEqual(htmlRes.status, 200, 'subpath admin html served');
    let html = await htmlRes.text();
    assert.ok(html.includes(`window.__BASE_PATH__ = "${BASE_PATH}"`), 'base path injected in admin html');
    assert.ok(!html.includes('__BASE__'), 'no leftover __BASE__ placeholder');
    r = await fetch(`http://127.0.0.1:${PORT2}${BASE_PATH}/assets/workspace-illustration.png`);
    assert.strictEqual(r.status, 200, 'illustration available under subpath');
    assert.match(r.headers.get('content-type'), /^image\/png/);
    // assets + landing under subpath
    r = await fetch(`http://127.0.0.1:${PORT2}${BASE_PATH}/css/app.css`);
    assert.strictEqual(r.status, 200, 'subpath asset ok');
    r = await fetch(`http://127.0.0.1:${PORT2}${BASE_PATH}/js/api.js`);
    assert.strictEqual(r.status, 200, 'subpath js ok');
    r = await req('POST', '/api/landing', { slug: 'course', title: 'دوره زیرمسیر' }, token2, BASE2);
    assert.strictEqual(r.status, 201, 'subpath landing created');
    const pageId2 = r.data.id;
    r = await req('POST', `/api/landing/${pageId2}/publish`, {}, token2, BASE2);
    assert.strictEqual(r.data.published, true, 'subpath landing published');
    r = await fetch(`http://127.0.0.1:${PORT2}${BASE_PATH}/p/course`);
    assert.strictEqual(r.status, 200, 'subpath landing html served');
    html = await r.text();
    assert.ok(html.includes(`const BASE = "${BASE_PATH}"`), 'base path injected in landing html');
    r = await req('GET', '/api/public/landing/course', null, null, BASE2);
    assert.strictEqual(r.status, 200, 'subpath public landing api ok');
    r = await req('POST', '/api/public/landing/course/submit', { name: 'تست زیرمسیر', phone: '989120000001' }, null, BASE2);
    assert.strictEqual(r.status, 201, 'subpath landing submit ok', BASE2);
    // root redirects to base path
    r = await fetch(`http://127.0.0.1:${PORT2}/`, { redirect: 'manual' });
    assert.strictEqual(r.status, 302, 'root redirects to base path');
    assert.strictEqual(r.headers.get('location'), BASE_PATH, 'redirect target is base path');

    console.log('✅ All smoke tests passed (root + /telegram sub-path)!');
    server.kill();
    server2.kill();
    process.exit(0);
  } catch (err) {
    console.error('❌ Test failed:', err.message);
    console.error('--- server log ---\n' + serverLog.slice(-2000));
    server.kill();
    if (typeof server2 !== 'undefined') server2.kill();
    process.exit(1);
  }
})();
