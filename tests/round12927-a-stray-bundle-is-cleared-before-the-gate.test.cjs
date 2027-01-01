// GUARD-BUDGET: 20 s - builds a real git repo in a scratch directory, three files and one git status, no network.
//
// Round 12927 (w4): a stray bundle an earlier relink left behind is cleared before the gate.
//
// w19's 12917 aborted because check-bundles named an untracked app-1.06031b3ce6.js that its own previous round's relink wrote
// and did not commit. index.html did not name it, nothing had committed it, and the round was lost to it.
//
// The cases that must hold, and the third is the one that matters: an untracked bundle the tree does not name is cleared; one
// the tree DOES name is left alone, because that is work somebody is about to commit; a tracked file is never touched even if
// the tree does not name it; and a tree with no strays is untouched and says nothing.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'stray-'));
const sh = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, encoding: 'utf8' });
sh('git', ['init', '-q', '.'], scratch);
sh('git', ['config', 'user.email', 'g@example.invalid'], scratch);
sh('git', ['config', 'user.name', 'guard'], scratch);
fs.writeFileSync(path.join(scratch, 'index.html'),
  '<script src="app-1.aaaa1111.js"></script>\n');
fs.mkdirSync(path.join(scratch, 'scripts'));
fs.writeFileSync(path.join(scratch, 'scripts', 'bundles.manifest'), 'app-1.aaaa1111.js aaaa1111\n');
fs.writeFileSync(path.join(scratch, 'app-1.aaaa1111.js'), '// the named bundle\n');
fs.writeFileSync(path.join(scratch, 'app-1.bbbb2222.js'), '// the stray the relink left behind\n');
fs.writeFileSync(path.join(scratch, 'app-1.cccc3333.js'), '// a named one, not yet committed\n');
sh('git', ['add', 'index.html', 'scripts/bundles.manifest', 'app-1.aaaa1111.js'], scratch);
sh('git', ['commit', '-qm', 'base'], scratch);
// cccc3333 is named by the tree but untracked: it must survive
fs.writeFileSync(path.join(scratch, 'index.html'),
  '<script src="app-1.aaaa1111.js"></script>\n<script src="app-1.cccc3333.js"></script>\n');
fs.writeFileSync(path.join(scratch, 'scripts', 'bundles.manifest'),
  'app-1.aaaa1111.js aaaa1111\napp-1.cccc3333.js cccc3333\n');
// a tracked file the tree does not name must survive too
fs.writeFileSync(path.join(scratch, 'app-1.dddd4444.js'), '// tracked and unnamed\n');
sh('git', ['add', 'app-1.dddd4444.js'], scratch);
sh('git', ['commit', '-qm', 'tracked unnamed'], scratch);
fs.writeFileSync(path.join(scratch, 'notes.txt'), 'not a bundle\n');

const DRIVER = `
import importlib.util, io, json, sys

LAND = ${JSON.stringify(LAND)}
ROOT = ${JSON.stringify(scratch)}
spec = importlib.util.spec_from_file_location('land', LAND)
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
out = {}
out['has_function'] = hasattr(land, 'clear_stray_bundles')
if out['has_function']:
    buf = io.StringIO()
    old = sys.stdout
    sys.stdout = buf
    try:
        out['cleared'] = land.clear_stray_bundles(ROOT)
    finally:
        sys.stdout = old
    out['said'] = buf.getvalue()
    import os
    out['survived'] = sorted(n for n in os.listdir(ROOT) if n.startswith('app-1.'))
    # a tree with no strays says nothing and clears nothing
    buf2 = io.StringIO()
    old = sys.stdout
    sys.stdout = buf2
    try:
        out['again'] = land.clear_stray_bundles(ROOT)
    finally:
        sys.stdout = old
    out['said_again'] = buf2.getvalue()
print('RESULT ' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer: ' + said.slice(-700));
const r = JSON.parse(line.slice('RESULT '.length));

assert.equal(r.has_function, true, 'clear_stray_bundles exists, so the cleanup is one function a guard can drive');
assert.deepEqual(r.cleared, ['app-1.bbbb2222.js'], 'the untracked bundle the tree does not name is the one cleared: ' + JSON.stringify(r.cleared));
assert.deepEqual(r.survived, ['app-1.aaaa1111.js', 'app-1.cccc3333.js', 'app-1.dddd4444.js'],
  'the named bundle, the named-but-uncommitted bundle and the tracked unnamed one all survive: ' + JSON.stringify(r.survived));
assert.match(r.said, /cleared 1 stray bundle/, 'and it says what it cleared: ' + r.said);
assert.deepEqual(r.again, [], 'a second pass finds nothing to clear');
assert.equal(r.said_again.trim(), '', 'and says nothing when there is nothing to say: ' + JSON.stringify(r.said_again));

fs.rmSync(scratch, { recursive: true, force: true });
console.log('round 12927: a stray bundle an earlier relink left behind is cleared before the gate');
