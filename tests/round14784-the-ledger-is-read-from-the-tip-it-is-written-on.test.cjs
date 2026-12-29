// Round ROUNDNUM (w22), from main: rounds/NUMBERS.md is written as the tip's copy plus this round's row, and the tip it read was
// origin/main as this landing's own fetch had left it. A round that merged after that fetch was not in the copy, so the write
// deleted its row - seven times in the half hour before this round, once per landing (14760 deleted 14773's and 14781's rows at
// 03:15:24). The next landing's gap fill restored most of them, which is why it looked self-healing; the tail of a quiet fleet
// kept its holes.
//
// This drives the writer in the shape that cost the rows: a local origin/main that is stale, a bare origin two rows ahead of it,
// and one write. Everything it read survives - the row that was already there, the two that landed after the stale ref, and this
// round's own - and a declared deletion still removes exactly the row it names and nothing else.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import os, subprocess, sys, tempfile
sys.path.insert(0, 'scripts')
import land
d = tempfile.mkdtemp(prefix='round-tipfloor-')
origin = os.path.join(d, 'origin.git')
work = os.path.join(d, 'work')
other = os.path.join(d, 'other')
HEAD = '| number | lane | date | round |\\n| --- | --- | --- | --- |\\n'
ROW_14700 = '| 14700 | w1 | 2026-12-27 | Round 14700: the first row |\\n'
ROW_14773 = '| 14773 | w16 | 2026-12-27 | Round 14773: Check a backup holds the same 10 MB rule as Import backup |\\n'
ROW_14781 = '| 14781 | w22 | 2026-12-27 | Round 14781 (w22): a failing guard says how long it has been failing |\\n'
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
open(os.path.join(other, 'rounds', 'NUMBERS.md'), 'w').write(HEAD + ROW_14700 + ROW_14773 + ROW_14781)
sh('add', '-A', cwd=other)
sh('commit', '-qm', 'Round 14781 (w22): a failing guard says how long it has been failing', cwd=other)
sh('push', '-q', 'origin', 'HEAD:main', cwd=other)
first = land.merge_ledger_with_tip(work, 14799, 'w22', 'Round 14799 (w22): a probe round', write=False)
sys.stdout.write('--- first write ---\\n' + (first or ''))
second = land.merge_ledger_with_tip(work, 14799, 'w22', 'Round 14799 (w22): a probe round', write=False,
                                    deletions=('14700',))
sys.stdout.write('\\n--- declared deletion ---\\n' + (second or ''))
`;

let out;
try {
  out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 120000, stdio: ['ignore', 'pipe', 'pipe'] });
} catch (e) {
  assert.fail('the ledger writer could not be driven: ' + (e.stderr || e.message));
}

const first = out.split('--- first write ---')[1].split('--- declared deletion ---')[0];
const second = out.split('--- declared deletion ---')[1];
const row = (n) => new RegExp('^\\| ' + n + ' \\|', 'm');

for (const n of [14700, 14773, 14781, 14799]) {
  assert.match(first, row(n),
    'the write keeps the row for ' + n + '. Two of these landed after the stale ref this landing already had, and dropping them is '
    + 'what deleted 14773 and 14781 on 14760: ' + first);
}
assert.equal((first.match(/^\| 14700 \|/gm) || []).length, 1,
  'a row is written once, even when the floor and the tree both carried it: ' + first);
assert.match(second, row(14773), 'a declared deletion does not take another row with it: ' + second);
assert.match(second, row(14781), 'a declared deletion does not take another row with it: ' + second);
assert.match(second, row(14799), 'the round still gets its own row: ' + second);
assert.doesNotMatch(second, row(14700), 'a declared deletion removes exactly the row it names: ' + second);
assert.match(out, /origin main is at [0-9a-f]{8}/,
  'the landing says which sha of main it read the record from, so its log names the copy it wrote: ' + out);
console.log('PASS the ledger is read from the newest main, and the write keeps every row it read');
