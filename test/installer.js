// Exercise the installer's real Git update block against an isolated local repository.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'teligram-installer-'));
const source = path.join(tmp, 'source');
const dest = path.join(tmp, 'install');
const git = (...args) => execFileSync('git', args, { stdio: 'pipe' });
try {
  git('init', '-b', 'main', source);
  git('-C', source, 'config', 'user.name', 'Test');
  git('-C', source, 'config', 'user.email', 'test@example.com');
  fs.writeFileSync(path.join(source, 'package.json'), '{"version":"1"}');
  git('-C', source, 'add', '.');
  git('-C', source, 'commit', '-m', 'first');
  const script = fs.readFileSync(path.join(__dirname, '../scripts/install.sh'), 'utf8');
  const block = script.slice(script.indexOf('mkdir -p "$APP_DIR"\nif [ -d "$APP_DIR/.git" ]'), script.indexOf('# ---------- 4. dependencies ----------'));
  assert.ok(block.startsWith('mkdir -p') && block.includes('FETCH_HEAD'));
  const run = (repo = source) => spawnSync('bash', ['-c', 'set -euo pipefail\nlog() { :; }; ok() { :; }; die() { echo "$*" >&2; exit 1; }\n' + block], {
    env: { ...process.env, APP_DIR: dest, REPO_URL: repo, REPO_BRANCH: 'main' }, encoding: 'utf8',
  });
  assert.equal(run().status, 0, 'fresh clone succeeds');
  fs.mkdirSync(path.join(dest, 'data'));
  fs.writeFileSync(path.join(dest, 'data', 'app.db'), 'keep data');
  fs.writeFileSync(path.join(dest, '.env'), 'keep settings');
  fs.writeFileSync(path.join(source, 'package.json'), '{"version":"2"}');
  git('-C', source, 'commit', '-am', 'second');
  assert.equal(run().status, 0, 'existing install updates');
  assert.equal(fs.readFileSync(path.join(dest, 'package.json'), 'utf8'), '{"version":"2"}');
  assert.equal(fs.readFileSync(path.join(dest, 'data', 'app.db'), 'utf8'), 'keep data');
  assert.equal(fs.readFileSync(path.join(dest, '.env'), 'utf8'), 'keep settings');
  assert.notEqual(run(path.join(tmp, 'missing')).status, 0, 'fetch failures are not hidden');
  fs.writeFileSync(path.join(dest, 'package.json'), 'local changes');
  assert.notEqual(run().status, 0, 'tracked local changes are not overwritten');
  assert.equal(fs.readFileSync(path.join(dest, 'package.json'), 'utf8'), 'local changes');
  console.log('✅ Installer clone and update tests passed!');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
