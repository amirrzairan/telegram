'use strict';
// Conservative nginx config editor: changes only one explicit existing TLS
// server block, with a backup, nginx -t and rollback on reload failure.
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');

function tokens(text) {
  const result = [];
  const re = /\s+|#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[{};]|[^\s{};#]+/gy;
  for (let i = 0; i < text.length;) {
    re.lastIndex = i; const m = re.exec(text);
    if (!m) throw Error('تنظیمات Nginx قابل تجزیه نیست');
    i = re.lastIndex;
    if (/^\s|^#/.test(m[0])) continue;
    result.push({ value: m[0], start: m.index, end: i });
  }
  return result;
}
function findServers(text, domain, base, includePath) {
  const ts = tokens(text); const stack = []; let directive = []; const servers = [];
  for (const t of ts) {
    if (t.value === ';') {
      const server = stack[stack.length - 1];
      if (server && server.kind === 'server' && directive.length) {
        const vals = directive.map(x => x.value.replace(/^['"]|['"]$/g, ''));
        if (vals[0] === 'server_name') server.names.push(...vals.slice(1));
        if (vals[0] === 'listen') server.listens.push(vals.slice(1));
        if (vals[0] === 'include' && vals[1] === includePath) server.included = true;
      }
      directive = [];
    } else if (t.value === '{') {
      const vals = directive.map(x => x.value.replace(/^['"]|['"]$/g, ''));
      const parent = stack[stack.length - 1];
      if (vals[0] === 'server') stack.push({ kind: 'server', names: [], listens: [], included: false, conflicts: false });
      else {
        if (parent?.kind === 'server' && vals[0] === 'location') {
          const loc = vals[1] === '=' || vals[1] === '^~' ? vals[2] : vals[1];
          if (loc === base || loc === `${base}/`) parent.conflicts = true;
        }
        stack.push({ kind: 'other' });
      }
      directive = [];
    } else if (t.value === '}') {
      if (directive.length || !stack.length) throw Error('ساختار Nginx پشتیبانی نمی‌شود');
      const block = stack.pop();
      if (block.kind === 'server') {
        const tls = block.listens.some(v => v.some(x => /^(?:\[.*\]:|[^:]+:)?443$/.test(x)) && v.includes('ssl'));
        if (tls && block.names.includes(domain)) servers.push({ ...block, close: t.start });
      }
      directive = [];
    } else directive.push(t);
  }
  if (stack.length || directive.length) throw Error('ساختار Nginx ناقص است');
  return servers;
}

function apply({ domain, base, includePath, root = '/etc/nginx', run = (cmd, args) => cp.execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }) {
  if (!/^[a-zA-Z0-9.-]+$/.test(domain) || !/^\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(base)) throw Error('دامنه یا مسیر نامعتبر است');
  const rootReal = fs.realpathSync(root);
  const dump = run('nginx', ['-T']);
  const files = [...new Set([...dump.matchAll(/^# configuration file (.+):\s*$/gm)].map(m => m[1]))];
  const candidates = [];
  const seen = new Set();
  for (const f of files) {
    const real = fs.realpathSync(f);
    if (!real.startsWith(rootReal + path.sep) || seen.has(real)) continue;
    seen.add(real);
    const text = fs.readFileSync(real, 'utf8');
    for (const server of findServers(text, domain, base, includePath)) candidates.push({ real, text, server });
  }
  if (candidates.length !== 1) throw Error(`تعداد بلوک HTTPS صریح برای دامنه ${candidates.length} است؛ برای جلوگیری از تغییر اشتباه، تنظیمات را دستی بررسی کنید`);
  const { real, text, server } = candidates[0];
  if (server.conflicts) throw Error('این بلوک از قبل location مربوط به مسیر دارد؛ ابتدا تعارض را دستی بررسی کنید');
  if (server.included) { run('nginx', ['-t']); return { file: real, already: true }; }
  if (fs.readFileSync(real, 'utf8') !== text) throw Error('فایل Nginx هم‌زمان تغییر کرد؛ مجدداً تلاش کنید');
  const backup = `${real}.teligram-backup-${Date.now()}`;
  fs.copyFileSync(real, backup, fs.constants.COPYFILE_EXCL);
  const stat = fs.statSync(real);
  function replace(contents) {
    const temp = `${real}.teligram-tmp-${process.pid}`;
    try { fs.writeFileSync(temp, contents, { mode: stat.mode, flag: 'wx' }); fs.chownSync(temp, stat.uid, stat.gid); fs.renameSync(temp, real); }
    finally { try { fs.unlinkSync(temp); } catch {} }
  }
  try {
    replace(text.slice(0, server.close) + `\n    include ${includePath};\n` + text.slice(server.close));
    run('nginx', ['-t']);
    run('systemctl', ['reload', 'nginx']);
  } catch (err) {
    replace(text);
    try { run('nginx', ['-t']); run('systemctl', ['reload', 'nginx']); } catch {}
    throw Error(`تغییر Nginx ناموفق بود؛ فایل قبلی بازگردانده شد. نسخه پشتیبان: ${backup}`);
  }
  return { file: real, backup, already: false };
}
if (require.main === module) {
  try {
    if (process.getuid?.() !== 0) throw Error('این دستور باید با sudo اجرا شود');
    const r = apply({ domain: 'insta.amirrezasalehi.ir', base: '/telegram', includePath: '/etc/nginx/snippets/teligram-suite-subpath.conf' });
    console.log(r.already ? `تنظیم از قبل وجود دارد: ${r.file}` : `تنظیم اعمال و Nginx reload شد: ${r.file}\nنسخه پشتیبان: ${r.backup}`);
  } catch (err) { console.error(`خطا: ${err.message}`); process.exitCode = 1; }
}
module.exports = { tokens, findServers, apply };
