'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'setup-deps-'));
try {
  const bin = path.join(tmp, 'bin'); fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'id'), '#!/bin/sh\necho 0\n', { mode: 0o755 });
  fs.writeFileSync(path.join(tmp, '.env'), 'PORT=3000\nBASE_PATH=/telegram\n');
  for (const missing of ['node', 'nginx', 'curl']) {
    // Simulate one missing program regardless of the host machine's packages.
    const script = `command() { if [ "$1" = -v ] && [ "$2" = "$MISSING" ]; then return 1; fi; if [ "$1" = -v ]; then echo /usr/bin/fake; return 0; fi; builtin command "$@"; }; source "$SCRIPT"`;
    const r = spawnSync('bash', ['-c', script], { env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, APP_DIR: tmp, MISSING: missing, SCRIPT: path.join(__dirname, '../scripts/setup-domain.sh') }, encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.ok(r.stderr.includes(`✗ ${missing}`), `reports ${missing}`);
    assert.ok(r.stderr.includes('هیچ تغییری'), 'reports no changes');
    assert.equal(fs.readFileSync(path.join(tmp, '.env'), 'utf8'), 'PORT=3000\nBASE_PATH=/telegram\n');
  }
  console.log('✅ Separate dependency diagnostics tests passed!');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
