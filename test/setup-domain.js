'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'domain-setup-'));
try {
  const bin = path.join(tmp, 'bin'), app = path.join(tmp, 'app'), scripts = path.join(app, 'scripts');
  fs.mkdirSync(bin); fs.mkdirSync(scripts, { recursive: true });
  for (const [name, data] of Object.entries({
    id: '#!/bin/sh\necho 0\n', nginx: '#!/bin/sh\nexit 0\n',
    systemctl: '#!/bin/sh\nexit 0\n', curl: '#!/bin/sh\nprintf \'{"ok":true,"base_path":"/telegram"}\'\n',
  })) fs.writeFileSync(path.join(bin, name), data, { mode: 0o755 });
  fs.writeFileSync(path.join(scripts, 'setup-nginx.sh'), '#!/bin/sh\nexit 0\n');
  fs.writeFileSync(path.join(scripts, 'check-webhook.sh'), '#!/bin/sh\nexit 0\n');
  fs.writeFileSync(path.join(scripts, 'apply-existing-nginx.js'), 'process.exit(process.env.FAIL_EDITOR === "1" ? 1 : 0);');
  const envFile = path.join(app, '.env'), initial = 'PORT=3000\nBASE_PATH=/old\nADMIN_PASSWORD=keep\n';
  const run = (extra = {}) => spawnSync('bash', [path.join(__dirname, '../scripts/setup-domain.sh')], { env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, APP_DIR: app, ...extra }, encoding: 'utf8' });
  fs.writeFileSync(envFile, initial);
  assert.equal(run({ FAIL_EDITOR: '1' }).status, 1, 'failed nginx configuration fails');
  assert.equal(fs.readFileSync(envFile, 'utf8'), initial, 'original env restored');
  assert.equal(run().status, 0, 'successful setup completes');
  assert.equal(fs.readFileSync(envFile, 'utf8'), 'PORT=3000\nBASE_PATH=/telegram\nADMIN_PASSWORD=keep\n');
  console.log('✅ Domain setup and rollback tests passed!');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
