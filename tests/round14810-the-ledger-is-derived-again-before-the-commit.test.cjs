// Round ROUNDNUM (w22), from main: the ledger text was derived once, early, and the commit carried that text - so a row that
// landed during the gate, the sample or the round's own test was not in it, and the merge deleted it. That window is the
// longest one in a landing: the gate is 13 s, the sample up to 225 s, the test another 30. The text is now derived again at the
// last moment before the commit is built, and the refresh is checked before it is used: a number the earlier text had that the
// fresh one does not is a loss, and the refresh is refused rather than committed.
//
// This drives the refresh in the shape that cost the rows - a local origin/main that is stale, a bare origin two rows ahead of
// it - and pins both halves: the fresh text carries every row the newest main has plus this round's own, and a text carrying a
// number the newest main has lost comes back unchanged with that number named as lost.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import os, subprocess, sys, tempfile
sys.path.insert(0, 'scripts')
import land
d = tempfile.mkdtemp(prefix='round-refresh-')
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
early = HEAD + ROW_14700
text, changed, lost = land.refresh_ledger_text(work, 14799, 'w22', 'Round 14799 (w22): a probe round', current=early)
sys.stdout.write('--- refreshed ---\\n' + (text or '') + '\\n--- changed %r lost %r ---\\n' % (changed, lost))
doomed = text + '| 14666 | w9 | 2026-12-26 | Round 14666: a row the newest main has lost |\\n'
kept, changed2, lost2 = land.refresh_ledger_text(work, 14799, 'w22', 'Round 14799 (w22): a probe round', current=doomed)
sys.stdout.write('--- kept same %r lost %r ---\\n' % (kept == doomed, lost2))
`;

let out;
try {
  out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 120000, stdio: ['ignore', 'pipe', 'pipe'] });
} catch (e) {
  assert.fail('the ledger refresh could not be driven: ' + (e.stderr || e.message));
}

const text = out.split('--- refreshed ---')[1].split('--- changed')[0];
const row = (n) => new RegExp('^\\| ' + n + ' \\|', 'm');
for (const n of [14700, 14773, 14784, 14799]) {
  assert.match(text, row(n),
    'the text derived at the commit carries the row for ' + n + '. 14773 and 14784 landed after the early derivation, and a '
    + 'commit that misses them deletes them: ' + text);
}
assert.match(out, /changed True lost \[\]/,
  'the refresh reports that it changed the text, and that it lost nothing: ' + out);
assert.match(out, /kept same True lost \['14666'\]/,
  'a text carrying a number the newest main has lost comes back unchanged and names the number, so a refresh never drops a '
  + 'row of its own: ' + out);
console.log('PASS the ledger text is derived again before the commit, and a refresh that would drop a row is refused');
