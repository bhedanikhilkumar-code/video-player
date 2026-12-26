// GUARD-BUDGET: 25 s - one python driver, two throwaway git repos, and it finishes in about 2 s.
//
// Round 12826 (w4): a ledger row can be corrected, not only removed.
//
// 12774 landed a two-round stack as one commit, so its row names one round and the second round has no number anywhere on
// main. merge_ledger_with_tip could not fix that row: without a declaration the tip's row won and the corrected text was
// dropped as already seen; with DELETED_ROWS the corrected text was dropped as deleted. So the record of a landing stayed
// wrong and there was no round that could make it right. This guard drives the whole path against real git repos: the
// same correction that is dropped without a declaration must land with one.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import importlib.util, json, os, subprocess, tempfile
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

TIP = ('# Round numbers\\n\\n'
       '| 12774 | w4 | 2026-12-19 | Round 12774 (w4): the favourite button says whether it is one |\\n'
       '| 12790 | w4 | 2026-12-19 | Round 12790 (w4): the page load follows the tree the gate reads |\\n')
CORRECTED = '| 12774 | w4 | 2026-12-19 | Round 12774 (w4): the favourite button says whether it is one, and the ledger\\'s failing_holes filter beside it |'

def repo():
    root = tempfile.mkdtemp()
    os.makedirs(os.path.join(root, 'rounds'))
    with open(os.path.join(root, 'rounds', 'NUMBERS.md'), 'w') as fh:
        fh.write(TIP)
    run = lambda *a: subprocess.run(['git'] + list(a), cwd=root, capture_output=True, text=True)
    run('init', '-q')
    run('add', '-A')
    run('-c', 'user.email=g@example.com', '-c', 'user.name=g', 'commit', '-q', '-m', 'tip')
    run('update-ref', 'refs/remotes/origin/main', 'HEAD')
    return root

def worktree_edit(root, text):
    with open(os.path.join(root, 'rounds', 'NUMBERS.md'), 'w') as fh:
        fh.write(TIP.replace(TIP.splitlines()[2], text))

out = {}

# without a declaration the correction is dropped: this is the fault the round exists for
old = repo()
worktree_edit(old, CORRECTED)
land.merge_ledger_with_tip(old, 13020, 'w4', 'Round 13020 (w4): the row under test')
out['old'] = open(os.path.join(old, 'rounds', 'NUMBERS.md')).read()

# with one it lands
new = repo()
worktree_edit(new, CORRECTED)
land.merge_ledger_with_tip(new, 13020, 'w4', 'Round 13020 (w4): the row under test',
                          replacements={'12774': CORRECTED})
out['new'] = open(os.path.join(new, 'rounds', 'NUMBERS.md')).read()

# a replacement for a number the ledger does not have invents nothing
none = repo()
land.merge_ledger_with_tip(none, 13020, 'w4', 'Round 13020 (w4): the row under test',
                           replacements={'13099': '| 13099 | w4 | 2026-12-19 | invented |'})
out['none'] = open(os.path.join(none, 'rounds', 'NUMBERS.md')).read()

# a deletion still removes, and a replacement of a deleted number does not put it back
both = repo()
land.merge_ledger_with_tip(both, 13020, 'w4', 'Round 13020 (w4): the row under test',
                           deletions=['12790'], replacements={'12774': CORRECTED})
out['both'] = open(os.path.join(both, 'rounds', 'NUMBERS.md')).read()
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

const rows = (t) => t.split('\n').filter((l) => l.startsWith('|'));
const num = (l) => l.split('|')[1].trim();

// the fault: the tip's row wins and the correction is dropped
assert.ok(!r.old.includes('failing_holes filter beside it'),
  'without a declaration the correction is dropped, which is the fault this round exists for: ' + r.old);
assert.equal(rows(r.old).filter((l) => num(l) === '12774').length, 1, 'and the old row stays once');

// the fix: the corrected row is the one in the file, once
assert.ok(r.new.includes('failing_holes filter beside it'), 'a declared replacement is written: ' + r.new);
assert.equal(rows(r.new).filter((l) => num(l) === '12774').length, 1,
  'the corrected row replaces the old one rather than joining it: ' + r.new);
assert.ok(!r.new.includes('| Round 12774 (w4): the favourite button says whether it is one |'),
  'the old text is gone, not left beside the new: ' + r.new);
// the rest of the ledger is untouched, and this landing's own row is still added
assert.ok(r.new.includes('Round 12790 (w4): the page load follows the tree the gate reads'), 'other rows survive: ' + r.new);
assert.ok(r.new.includes('| 13020 | w4 |'), 'this landing still records its own row: ' + r.new);

// a replacement for a number that is not in the ledger invents nothing
assert.ok(!r.none.includes('invented'), 'a replacement for a number the ledger does not have is ignored: ' + r.none);
assert.equal(rows(r.none).length, 3, 'and it adds no row: ' + r.none);

// a deletion still removes, and the replacement of a different number still applies beside it
assert.ok(!r.both.includes('Round 12790'), 'a declared deletion still removes its row: ' + r.both);
assert.ok(r.both.includes('failing_holes filter beside it'), 'and a replacement beside a deletion still lands: ' + r.both);

console.log('round 12826: a ledger row can be corrected, not only removed');
