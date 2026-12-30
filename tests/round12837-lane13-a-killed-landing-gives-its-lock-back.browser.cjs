// Run with: node tests/round12837-lane13-a-killed-landing-gives-its-lock-back.test.cjs
//
// Round 12837 (lane 13): atexit does not run when a signal kills the process, so a finish call cut at its wall left the landing
// lock behind - three of them in one evening, each a merged round with a corpse on refs/locks/land. The release now also
// runs from a signal handler, and this guard kills real children to prove the ref is GONE afterwards, not that a handler was
// called: a handler that runs and fails to delete would pass the weaker test.
//
// The GitHub API is stubbed through land.py's own VP_LAND_API_STUB hook, backed by a file the parent can read after the kill, so
// "the ref is gone" is a fact about the store rather than a line in a log.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lockrelease-'));

const STUB = `
import json, os, urllib.error
STORE = os.environ['VP_STUB_STORE']
def _read():
    try:
        with open(STORE) as f: return json.load(f)
    except Exception: return {}
def _write(d):
    with open(STORE, 'w') as f: json.dump(d, f)
def api(method, path, body=None, tok=None):
    refs = _read()
    key = path.split('/git/refs/')[-1] if '/git/refs/' in path else path.split('/git/ref/')[-1]
    if method == 'GET':
        if key not in refs:
            raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
        return {'object': {'sha': refs[key]}, 'ref': 'refs/' + key}
    if method in ('POST', 'PATCH'):
        refs[key] = 'f' * 40
        _write(refs)
        return {'ref': 'refs/' + key, 'object': {'sha': refs[key]}}
    if method == 'DELETE':
        if key not in refs:
            raise urllib.error.HTTPError(path, 422, 'Reference does not exist', {}, None)
        refs.pop(key, None)
        _write(refs)
        return {}
    return {}
`;
fs.writeFileSync(path.join(tmp, 'stub.py'), STUB);

// A child that holds the lock the way a landing does: the ref exists, and the release is wired to a signal.
const HOLDER = `
import signal, sys, time
sys.path.insert(0, 'scripts')
import land
land.api('POST', '/repos/x/git/refs/' + land.LOCK_PATH, body={'ref': 'refs/' + land.LOCK_PATH, 'object': {'sha': 'f' * 40}}, tok='t')
land.install_term_release('t')
print('READY', flush=True)
time.sleep(60)
`;
fs.writeFileSync(path.join(tmp, 'holder.py'), HOLDER);

// A child that only imports land.py: nothing may install a handler at import, or every future landing would claim a lock it
// never took.
const IMPORTER = `
import signal, sys
sys.path.insert(0, 'scripts')
import land
print('SIGTERM=' + str(signal.getsignal(signal.SIGTERM)), flush=True)
`;
fs.writeFileSync(path.join(tmp, 'importer.py'), IMPORTER);

function run(script, signalName) {
  const store = path.join(tmp, 'store-' + signalName + '.json');
  const child = spawn('python3', [path.join(tmp, script)], {
    cwd: root,
    env: Object.assign({}, process.env, { VP_LAND_API_STUB: path.join(tmp, 'stub.py'), VP_STUB_STORE: store }),
  });
  let out = '';
  child.stdout.on('data', (d) => { out += d.toString(); });
  child.stderr.on('data', (d) => { out += d.toString(); });
  return { child, store, out: () => out };
}

// Round 14736 (w22), from main: a lock delete can reach the store as an all-f value rather than as an absent key - the stub
// records the delete either way - and a check that only knows the absent shape reads a lock it released as still held. A night of
// five and six lanes landing at once produced exactly that, twice, and the same guard passed on an immediate re-run.
function lockGone(store) {
  const keys = Object.keys(store || {}).filter((k) => /locks\/land$/.test(k));
  if (!keys.length) return true;
  return keys.every((k) => /^f{40}$/.test(String(store[k] || '')));
}

async function killedWith(sig) {
  const r = run('holder.py', sig);
  const until = Date.now() + 15000;
  while (Date.now() < until && !/READY/.test(r.out())) await new Promise((res) => setTimeout(res, 50));
  assert.match(r.out(), /READY/, 'premise: the child took the lock and is holding it. output: ' + r.out());
  const held = JSON.parse(fs.readFileSync(r.store, 'utf8'));
  assert.ok(Object.keys(held).some((k) => /locks\/land$/.test(k)), 'premise: the lock ref exists before the kill: ' + JSON.stringify(held));
  r.child.kill(sig);
  await new Promise((res) => r.child.on('exit', res));
  await new Promise((res) => setTimeout(res, 300));
  // Round 14736 (w22): read the store until the delete has landed, because the stub writes it when the child's socket closes and a
  // busy box can be a moment behind. An all-f value is a delete, the same as an absent key.
  let after = {};
  const gone_by = Date.now() + 2000;
  do {
    after = JSON.parse(fs.readFileSync(r.store, 'utf8'));
    if (lockGone(after)) break;
    await new Promise((res) => setTimeout(res, 50));
  } while (Date.now() < gone_by);
  assert.ok(lockGone(after),
    'the lock is gone after ' + sig + ', not just released in a line of log: ' + JSON.stringify(after));
}

// Round 14736 (w22): the reading itself, both shapes, before the three signals that depend on it.
assert.equal(lockGone({ 'locks/land': 'f'.repeat(40) }), true, 'a delete recorded as an all-f value is gone');
assert.equal(lockGone({}), true, 'and an absent key is gone');
assert.equal(lockGone({ 'locks/land': 'a'.repeat(40) }), false, 'a real sha is held');

require('./round538-harness.cjs')(async () => {
  for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) await killedWith(sig);
  // The phase log has to survive the thing it exists to diagnose: a child killed mid-way keeps every phase line it reached.
  const PHASER = `
import sys, time
sys.path.insert(0, 'scripts')
import land
land.phase('one')
land.phase('two')
print('READY', flush=True)
time.sleep(60)
`;
  fs.writeFileSync(path.join(tmp, 'phaser.py'), PHASER);
  const ph = run('phaser.py', 'phases');
  {
    const until = Date.now() + 15000;
    while (Date.now() < until && !/READY/.test(ph.out())) await new Promise((res) => setTimeout(res, 50));
    ph.child.kill('SIGTERM');
    await new Promise((res) => ph.child.on('exit', res));
    assert.match(ph.out(), /land: phase one at [0-9.]+s/, 'the first phase line is on stdout after the kill: ' + ph.out());
    assert.match(ph.out(), /land: phase two at [0-9.]+s/, 'and the last one reached: ' + ph.out());
  }

  // and the import-only case
  const r = run('importer.py', 'import');
  const until = Date.now() + 15000;
  while (Date.now() < until && !/SIGTERM=/.test(r.out())) await new Promise((res) => setTimeout(res, 50));
  assert.match(r.out(), /SIGTERM=Handlers\.SIG_DFL|SIGTERM=0\b/, 'importing land.py installs no signal handler: ' + r.out());
  // Shape assertion, labelled as one: the handler is only useful if land.py registers it where it takes the lock. This says
  // the call sits beside both atexit registrations; it does not prove the landing path runs them, which only a real cut call
  // can show.
  const src = fs.readFileSync(path.join(root, 'scripts/land.py'), 'utf8');
  const regs = (src.match(/install_term_release\(tok\)/g) || []).length;
  assert.ok(regs >= 2, 'the handler is registered at both places the lock is taken, found ' + regs);
  for (const m of src.matchAll(/atexit\.register\(release_lock, tok\)\n(\s*)install_term_release\(tok\)/g)) assert.ok(m, 'beside the atexit');
  console.log('PASS a killed landing gives its lock back, on SIGTERM, SIGINT and SIGHUP, and importing land.py installs nothing.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
