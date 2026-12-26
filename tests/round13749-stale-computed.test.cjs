// Round 13749 (w4): the stale-sample allowance is computed, not asserted.
//
// From main: a re-applied tree may keep the sample's verdicts only when every file that differs between the sampled tree and the
// commit tree is a file no guard in the sample names. This drives sample_tree_refusal() against real trees in a fixture and
// asserts: a differing file that the round's own list names is stale even when a lane asked for the allowance; a differing file
// the list does not name is allowed, with the files printed; two equal trees are untouched; and when the difference cannot be
// computed, or the round does not say which files it writes, no allowance is given. On the base the first case is allowed,
// because there the flag was the lane's assertion.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

function git(cwd, args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error('git ' + args.join(' ') + ' failed: ' + (r.stderr || ''));
  return (r.stdout || '').trim();
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-stalecompute-'));
git(dir, ['init', '-q']);
const write = (rel, text) => {
  fs.mkdirSync(path.join(dir, path.dirname(rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), text);
};
const commit = (msg) => {
  git(dir, ['add', '-A']);
  git(dir, ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', msg]);
  return git(dir, ['rev-parse', 'HEAD^{tree}']);
};
write('scripts/land.py', 'print(1)\n');
write('rounds/NUMBERS.md', '| 1 | w4 |\n');
const t0 = commit('base');
const t0commit = git(dir, ['rev-parse', 'HEAD']);
// The ledger-only tree comes off the base, so it differs from it in that file alone.
write('rounds/NUMBERS.md', '| 1 | w4 |\n| 2 | w4 |\n');
const t2 = commit('only the ledger moved');
git(dir, ['reset', '-q', '--hard', t0commit]);
write('scripts/land.py', 'print(2)\n');
const t1 = commit('a named file moved');

const probe = `
import importlib.util, io, json, os
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
root = ${JSON.stringify(dir)}
class Tee(object):
    def __init__(self, real):
        self.real = real
        self.buf = io.StringIO()
    def write(self, s):
        self.buf.write(s)
        self.real.write(s)
        return len(s)
    def flush(self):
        self.real.flush()
import sys
tee = Tee(sys.stdout)
sys.stdout = tee
r = {}
import inspect
HAS_FILES = 'files' in inspect.signature(m.sample_tree_refusal).parameters
def call(name, **kw):
    before = len(tee.buf.getvalue())
    if HAS_FILES:
        r[name] = m.sample_tree_refusal(root, kw['sample'], kw['now'], ['a', 'b'], kw.get('allowed', False),
                                        files=kw.get('files'))
    else:
        # The base has no computed verdict at all: it is called the way it can be, so the red is the behaviour and not a
        # missing keyword.
        r[name] = m.sample_tree_refusal(root, kw['sample'], kw['now'], ['a', 'b'], kw.get('allowed', False))
    r[name + '_said'] = tee.buf.getvalue()[before:]
call('stale', sample=${JSON.stringify(t0)}, now=${JSON.stringify(t1)}, allowed=True, files=['scripts/land.py'])
call('allowed', sample=${JSON.stringify(t0)}, now=${JSON.stringify(t2)}, allowed=False, files=['scripts/land.py'])
call('same', sample=${JSON.stringify(t0)}, now=${JSON.stringify(t0)}, allowed=True, files=['scripts/land.py'])
call('unknown', sample='aaaa1111', now='bbbb2222', allowed=True, files=['scripts/land.py'])
call('nolist', sample=${JSON.stringify(t0)}, now=${JSON.stringify(t2)}, allowed=True, files=None)
# The mechanic the whole verdict rests on: the tree id must be a real git tree, and two of them must diff.
r['has_tree_id'] = hasattr(m, 'sample_tree_id')
if r['has_tree_id']:
    r['tid'] = m.sample_tree_id(root)
    fh = open(os.path.join(root, 'scripts', 'land.py'), 'a')
    fh.write('# moved again' + chr(10))
    fh.close()
    r['tid2'] = m.sample_tree_id(root)
    r['moved'] = m._differing_files(root, r['tid'], r['tid2'])
print('PROBE' + json.dumps(r))
`;
const p = spawnSync('python3', ['-c', probe], { cwd: dir, encoding: 'utf8', timeout: 30000 });
const line = (p.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
assert.ok(line, 'the probe printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
const r = JSON.parse(line.slice(5));

// A. A differing file the round's own list names: stale, whatever the lane asked for, and the refusal names the file.
assert.ok(typeof r.stale === 'string' && r.stale.length > 40,
  'a named file that moved was allowed when a lane asked for the allowance: ' + JSON.stringify(r.stale));
assert.match(r.stale, /land\.py/, 'the refusal does not name the file that made it stale: ' + r.stale);

// B. Only a file the list does not name moved: allowed, and the log says which files differ and that no guard names them.
assert.equal(r.allowed, null, 'a re-apply that touched nothing a guard names was refused: ' + JSON.stringify(r.allowed));
assert.match(r.allowed_said || '', /NUMBERS\.md/, 'the allowed line does not name the files that differ: ' + (r.allowed_said || ''));
assert.match(r.allowed_said || '', /no guard in the sample names any of them/,
  'the allowed line does not say why it is sound: ' + (r.allowed_said || ''));

// C. Two equal trees: nothing to say.
assert.equal(r.same, null, 'an identical tree was refused: ' + JSON.stringify(r.same));

// D. The difference cannot be computed: no allowance, and the refusal says so.
assert.ok(typeof r.unknown === 'string' && /could not be computed/.test(r.unknown),
  'an uncomputable difference was treated as an allowance: ' + JSON.stringify(r.unknown));

// E. The round did not say which files it writes: no allowance either.
assert.ok(typeof r.nolist === 'string' && r.nolist.length > 40,
  'a round that names no files was given an allowance it cannot be computed for: ' + JSON.stringify(r.nolist));

// F. The mechanic: the recorded id is a real git tree, and a difference between two of them is computable at all - which is
// what 13733's sha256 could never be.
assert.equal(r.has_tree_id, true, 'the tool has no git tree id for the sample, so a difference cannot be computed');
const kind = spawnSync('git', ['cat-file', '-t', r.tid], { cwd: dir, encoding: 'utf8' }).stdout.trim();
assert.equal(kind, 'tree', 'the recorded sample id is not a git tree: ' + kind);
assert.ok(Array.isArray(r.moved) && r.moved.some((f) => f.endsWith('land.py')),
  'a difference between two recorded trees did not name the file that moved: ' + JSON.stringify(r.moved));

console.log('PASS a named file that moved is stale even when a lane asks, a file no guard names is allowed with the files '
  + 'printed, equal trees pass, and an uncomputable difference or an unnamed file list gets no allowance');
