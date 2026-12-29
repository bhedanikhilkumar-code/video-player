// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main, w24's and w3's bundle aborts: a relinked bundle keeps its slot.
//
// The in-lock prep relinks a bundle and writes a new name for the same slot, while the file list still names the old one - so
// commit_additions found no such file and stopped with "the commit cannot carry app-1.X.js because the tree does not have it",
// after the round had paid the gate, the sample and the lock (700+ s per attempt). app-N is one slot and the hash is only the
// content, so the bundle the tree holds in that slot is the file the commit carries.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-slot-'));
fs.writeFileSync(path.join(dir, 'app-1.aaaaaaaaaa.js'), 'window.ONE = 1;\n');
fs.writeFileSync(path.join(dir, 'app-2.bbbbbbbbbb.js'), 'window.TWO = 2;\n');

const probe = `
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location('land_under_test', 'scripts/land.py')
mod = importlib.util.module_from_spec(spec)
sys.modules['land_under_test'] = mod
try:
    spec.loader.exec_module(mod)
except SystemExit:
    pass
except Exception as e:
    print(json.dumps({'error': '%s: %s' % (type(e).__name__, e)}))
    raise SystemExit(0)
fn = getattr(mod, 'commit_additions', None)
if fn is None:
    print(json.dumps({'exists': False}))
    raise SystemExit(0)
out = {}
try:
    # the file list names the OLD name of slot 1; the tree holds the relinked one
    got = fn(sys.argv[1], ['app-1.cccccccccc.js'], [])
    out['paths'] = [a['path'] for a in got]
except SystemExit as e:
    out['stopped'] = str(e.code)
print(json.dumps(out))
`;

let out;
try {
  out = execFileSync('python3', ['-c', probe, dir], { cwd: root, encoding: 'utf8', timeout: 45000 });
} catch (e) {
  assert.fail('commit_additions could not be read out of scripts/land.py: ' + String(e.stderr || e.message).slice(-1200));
}
const res = JSON.parse(String(out).trim().split('\n').pop());
assert.equal(res.stopped, undefined,
  'the commit must not stop on a name the relink replaced: app-N is one slot and the hash is only the content, and stopping here '
  + 'spends a whole landing on a name: ' + JSON.stringify(res).slice(0, 400));
assert.deepEqual(res.paths, ['app-1.aaaaaaaaaa.js'],
  'and it must carry the bundle the tree actually holds in that slot: ' + JSON.stringify(res).slice(0, 400));

console.log('ok - a relinked bundle keeps its slot: the commit carries the name the tree has');
