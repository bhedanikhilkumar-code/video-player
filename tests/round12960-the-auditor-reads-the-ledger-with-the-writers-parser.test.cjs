// GUARD-BUDGET: 20 s - it builds one throwaway repo with four subjects and reads them back through the auditor.
//
// Round 12960 (w4): the auditor reads the ledger with the writer's parser.
//
// scripts/repair-ledger.py finds the rounds that landed by reading merge subjects, and it used to read them with its own
// regex that required the word "Round". land.py, which writes the rows, treats the word as optional. So a subject like
// "10037 (worker 8): the mini dock gets out of the way" wrote a row the auditor could not see, and five rows on main
// looked like rounds that never landed.
//
// This drives the auditor's own landed_rounds against a throwaway repo whose subjects are the four shapes that matter, and
// holds both halves: the number without the word IS a landing, and a repair commit that names a round it is not landing
// is NOT. The second half is the one a careless sharing of parsers would break - the repair subject names a real round
// number, and reading it as a landing would move that round's date and lane to the repair's commit.
//
// It has to fail on the tree before the change, where the two number-without-the-word subjects parse as nothing.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

const PY = String.raw`
import importlib.util, io, json, os, subprocess, sys, tempfile

root = sys.argv[1]
work = tempfile.mkdtemp(prefix='audit-')
def git(*args):
    out = subprocess.run(['git'] + list(args), cwd=work, capture_output=True, text=True)
    if out.returncode != 0:
        raise SystemExit('git %s failed: %s' % (' '.join(args), out.stderr[-300:]))
    return out.stdout

git('init', '-q', '-b', 'main')
git('config', 'user.email', 'guard@example.invalid')
git('config', 'user.name', 'guard')
os.makedirs(os.path.join(work, 'rounds'), exist_ok=True)
io.open(os.path.join(work, 'rounds', 'NUMBERS.md'), 'w', encoding='utf-8', newline='\n').write(
    '# Round numbers\n\n| number | lane | date | round |\n| --- | --- | --- | --- |\n| 10037 | worker 8 | 2026-12-19 | one |\n')
git('add', '-A'); git('commit', '-q', '-m', 'base')
# the four shapes, each as its own commit, oldest first
for subject in [
    '10037 (worker 8): the mini dock gets out of the way while the gesture pad is on screen',
    'Merge pull request: 12663: each half of the gesture pad sits on the side it names',
    'Round 12945 (w4): the ledger keeps one row per number',
    'The ledger did not record round 12666, and this repairs it',
    'The sweep found the guard red, failing inside its own claims: "9017: 1 toast(s) not guarded by plOk7430d". The',
]:
    io.open(os.path.join(work, 'stamp.txt'), 'a', encoding='utf-8').write(subject + '\n')
    git('add', '-A'); git('commit', '-q', '-m', subject)
git('update-ref', 'refs/remotes/origin/main', git('rev-parse', 'HEAD').strip())

spec = importlib.util.spec_from_file_location('repairmod', os.path.join(root, 'scripts', 'repair-ledger.py'))
repair = importlib.util.module_from_spec(spec)
spec.loader.exec_module(repair)

was = os.getcwd()
os.chdir(work)
try:
    landed = repair.landed_rounds()
finally:
    os.chdir(was)
print(json.dumps({'numbers': sorted(landed.keys(), key=lambda n: int(n)),
                  'lane_10037': landed.get('10037', ['', '', ''])[0],
                  'title_12663': landed.get('12663', ['', '', ''])[1]}))
`;

const run = spawnSync('python3', ['-c', PY, ROOT], { encoding: 'utf8', timeout: 15000 });
assert.equal(run.status, 0, 'the auditor read a throwaway repo: ' + (run.stderr || '').slice(-600));
const out = JSON.parse(run.stdout.trim().split('\n').pop());

// the number without the word is a landing, and the merge prefix does not hide it
assert.ok(out.numbers.includes('10037'),
  'a subject that writes the number without the word is read as a landing: ' + JSON.stringify(out.numbers));
assert.ok(out.numbers.includes('12663'),
  'a merge subject that writes the number without the word is read as a landing: ' + JSON.stringify(out.numbers));
assert.ok(out.numbers.includes('12945'),
  'the ordinary shape still reads: ' + JSON.stringify(out.numbers));

// the distinction the audit depends on: a repair commit names a round it is not landing
assert.ok(!out.numbers.includes('12666'),
  'a repair subject that names a round is not read as a landing of it: ' + JSON.stringify(out.numbers));
assert.ok(!out.numbers.includes('9017'),
  'a subject that quotes an error message with a number in it is not a landing: ' + JSON.stringify(out.numbers));

// and the row the auditor writes keeps the lane the subject gave
assert.equal(out.lane_10037, 'worker 8', 'the lane comes from the subject: ' + JSON.stringify(out.lane_10037));
assert.equal(out.title_12663, 'Round 12663: each half of the gesture pad sits on the side it names',
  'a subject with no lane produces a row with no empty brackets: ' + JSON.stringify(out.title_12663));

console.log('round 12960: the auditor reads every subject shape land.py writes, and still does not read a repair as a landing');
