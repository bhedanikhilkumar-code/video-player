// Round ROUNDNUM (w22), from main and 14792: a landing whose base moved re-applies onto the new base and comes back through
// record_in_ledger, the FIRST ledger writer. That writer rebuilt rounds/NUMBERS.md from the tree the prep made, so a row that
// landed after that tree's base was not in the text and the write deleted it - 14792 did exactly that to 14784's row, with
// 14784's own fix already on main. On a fleet that lands every two minutes most landings re-apply, so this is the commoner of
// the two routes, not an edge case.
//
// This drives record_in_ledger in that situation: a local origin/main that is stale, a bare origin two rows ahead of it, and one
// call. Everything the newest main carries survives, and this round's own row is written beside it.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import os, subprocess, sys, tempfile
sys.path.insert(0, 'scripts')
import land
d = tempfile.mkdtemp(prefix='round-reapply-')
origin = os.path.join(d, 'origin.git')
work = os.path.join(d, 'work')
other = os.path.join(d, 'other')
HEAD = '| number | lane | date | round |\\n| --- | --- | --- | --- |\\n'
ROW_14700 = '| 14700 | w1 | 2026-12-27 | Round 14700: the first row |\\n'
ROW_14773 = '| 14773 | w16 | 2026-12-27 | Round 14773: Check a backup holds the same 10 MB rule as Import backup |\\n'
ROW_14784 = '| 14784 | w22 | 2026-12-27 | Round 14784 (w22): the ledger is read from the tip it is written on |\\n'
def sh(*a, cwd=None):
    return subprocess.run(['git'] + list(a), cwd=cwd or d, capture_output=True, text=True)
sh('init', '-q', '--bare', '-b', 'main', origin)
sh('clone', '-q', origin, work)
sh('config', 'user.email', 'g@example.invalid', cwd=work); sh('config', 'user.name', 'g', cwd=work)
os.makedirs(os.path.join(work, 'rounds'))
open(os.path.join(work, 'rounds', 'NUMBERS.md'), 'w').write(HEAD + ROW_14700)
sh('add', '-A', cwd=work); sh('commit', '-qm', 'Round 14700: the first row', cwd=work)
sh('push', '-q', 'origin', 'HEAD:main', cwd=work)
sh('fetch', '-q', 'origin', 'main', cwd=work)
sh('clone', '-q', origin, other, cwd=d)
sh('config', 'user.email', 'g@example.invalid', cwd=other); sh('config', 'user.name', 'g', cwd=other)
open(os.path.join(other, 'rounds', 'NUMBERS.md'), 'w').write(HEAD + ROW_14700 + ROW_14773 + ROW_14784)
sh('add', '-A', cwd=other)
sh('commit', '-qm', 'Round 14784 (w22): the ledger is read from the tip it is written on', cwd=other)
sh('push', '-q', 'origin', 'HEAD:main', cwd=other)
text = land.record_in_ledger(work, 14799, 'w22', 'Round 14799 (w22): a probe round', write=False)
sys.stdout.write('--- reapply write ---\\n' + (text or ''))
`;

let out;
try {
  out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 120000, stdio: ['ignore', 'pipe', 'pipe'] });
} catch (e) {
  assert.fail('the re-apply writer could not be driven: ' + (e.stderr || e.message));
}

const text = out.split('--- reapply write ---')[1];
const row = (n) => new RegExp('^\\| ' + n + ' \\|', 'm');
for (const n of [14700, 14773, 14784, 14799]) {
  assert.match(text, row(n),
    'the re-apply write keeps the row for ' + n + '. 14773 and 14784 landed after the stale ref this landing already had, and '
    + 'dropping them is what 14792 did to 14784 on main: ' + text);
}
assert.equal((text.match(new RegExp('^\\| 14784 \\|', 'gm')) || []).length, 1,
  'a row is written once, even when the floor and the tree both carried it: ' + text);
assert.match(out, /origin main is at [0-9a-f]{8}/,
  'the landing says which sha of main it read the record from: ' + out);
console.log('PASS the re-apply writer keeps the rows the newest main carries, and writes its own');
