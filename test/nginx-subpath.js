'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'telegram-nginx-test-'));
try {
  const bin = path.join(tmp, 'bin'); const snippets = path.join(tmp, 'snippets');
  fs.mkdirSync(bin); fs.writeFileSync(path.join(bin, 'id'), '#!/bin/sh\necho 0\n', { mode: 0o755 });
  const run = (base = '/telegram') => spawnSync('bash', [path.join(__dirname, '../scripts/setup-nginx.sh'), 'example.com', 'test@example.com', base], {
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, NGINX_SNIPPETS_DIR: snippets }, encoding: 'utf8',
  });
  assert.equal(run().status, 0);
  const file = path.join(snippets, 'teligram-suite-subpath.conf');
  const content = fs.readFileSync(file, 'utf8');
  assert.match(content, /location \^~ \/telegram\//);
  assert.match(content, /proxy_pass http:\/\/127\.0\.0\.1:3000;/);
  assert.doesNotMatch(content, /server\s*\{/);
  const mtime = fs.statSync(file).mtimeMs;
  const again = run();
  assert.equal(again.status, 0, 'identical snippet is reusable');
  assert.match(again.stdout, /already exists and matches/);
  assert.equal(fs.readFileSync(file, 'utf8'), content);
  assert.equal(fs.statSync(file).mtimeMs, mtime, 'identical file is not rewritten');
  fs.writeFileSync(file, '# custom configuration\n');
  assert.notEqual(run().status, 0, 'different snippet is not overwritten');
  assert.equal(fs.readFileSync(file, 'utf8'), '# custom configuration\n');
  fs.unlinkSync(file);
  fs.symlinkSync(path.join(tmp, 'missing'), file);
  assert.notEqual(run().status, 0, 'symlink including dangling symlink is refused');
  assert.notEqual(run('/bad;path').status, 0, 'invalid path is rejected');
  console.log('✅ Nginx sub-path snippet tests passed!');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
