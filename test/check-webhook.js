'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'webhook-health-test-'));
try {
  const bin = path.join(tmp, 'bin'); fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'systemctl'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  fs.writeFileSync(path.join(bin, 'curl'), `#!/bin/sh
out=''
while [ "$#" -gt 0 ]; do
  if [ "$1" = '-o' ]; then out="$2"; shift 2; continue; fi
  shift
done
printf '%s' "$FAKE_BODY" > "$out"
printf '%s' "\${FAKE_CODE:-200}"
`, { mode: 0o755 });
  const run = (extra = {}, args = []) => spawnSync('bash', [path.join(__dirname, '../scripts/check-webhook.sh'), ...args], {
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, FAKE_BODY: '{"ok":true,"base_path":"/telegram"}', ...extra }, encoding: 'utf8',
  });
  assert.equal(run().status, 0, 'valid local and public health succeeds');
  assert.notEqual(run({ FAKE_CODE: '503' }).status, 0, 'HTTP 503 fails');
  assert.notEqual(run({ FAKE_BODY: '{"ok":true,"base_path":""}' }).status, 0, 'wrong base path fails');
  assert.equal(run({}, ['bad;host']).status, 2, 'invalid domain rejected');
  console.log('✅ Webhook health diagnostic tests passed!');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
