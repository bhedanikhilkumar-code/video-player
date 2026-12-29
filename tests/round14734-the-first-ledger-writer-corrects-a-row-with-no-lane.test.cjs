// Round ROUNDNUM (w22), from main: the ledger has two writers, and only one of them corrected a "?" row. merge_ledger_with_tip
// unions the tip and fills the holes; record_in_ledger is the FIRST writer, which puts the round's own row in before the gate.
// A landing whose base moves re-applies onto the new base, rebuilds rounds/NUMBERS.md from the tree the prep made, and comes back
// through that first writer - so every correction the other writer made died with the tree, which is exactly what happened to
// 14576, 14605, 14642 and 14712 on the round that added the correction.
//
// This drives record_in_ledger in a throwaway repository, which is the re-apply writer's own situation: the file on disk carries
// the "?" row and nothing else, and the round it belongs to is on the branch. Two things come out of it - the row corrected to
// the lane its round names, and this round's own row written beside it.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import os, subprocess, sys, tempfile
sys.path.insert(0, 'scripts')
import land
d = tempfile.mkdtemp(prefix='round-writer-')
def sh(*a):
    return subprocess.run(['git'] + list(a), cwd=d, capture_output=True, text=True)
sh('init', '-q')
sh('config', 'user.email', 'g@example.invalid')
sh('config', 'user.name', 'g')
os.makedirs(os.path.join(d, 'docs', 'lane-notes'))
os.makedirs(os.path.join(d, 'rounds'))
open(os.path.join(d, 'docs', 'lane-notes', 'w15.md'), 'w').write('a lane note\\n')
open(os.path.join(d, 'rounds', 'NUMBERS.md'), 'w').write(
    '| number | lane | date | round |\\n| --- | --- | --- | --- |\\n'
    '| 14692 | ? | 2026-12-27 | Round 14692: the practice loop box says the repeat finished |\\n')
sh('add', '-A')
sh('commit', '-qm', 'Round 14692: the practice loop box says the repeat finished')
sh('update-ref', 'refs/remotes/origin/main', 'HEAD')
land.record_in_ledger(d, 14799, 'w22', 'Round 14799 (w22): a probe round')
print(open(os.path.join(d, 'rounds', 'NUMBERS.md'), encoding='utf-8').read())
`;

let out;
try {
  out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] });
} catch (e) {
  assert.fail('the first ledger writer could not be driven: ' + (e.stderr || e.message));
}
assert.match(out, /^\| 14692 \| w15 \| 2026-12-27 \|/m,
  'the first writer corrects the "?" row to the lane the round names, which is what a landing that re-applied onto a moved base '
  + 'comes back through: ' + out);
assert.match(out, /^\| 14799 \| w22 \|/m, 'and it still writes this round\'s own row: ' + out);
console.log('PASS the first ledger writer corrects a "?" row and still writes its own');
