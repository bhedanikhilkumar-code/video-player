// GUARD-BUDGET: 30 s - it builds a throwaway repo once and runs land.py's two ledger writers against it.
//
// Round 12945 (w4): the ledger keeps one row per number.
//
// Eight rounds on main carry two rows each - 12744, 12852, 12853, 12866, 12894, 12922, 12930, 12931 - and both rows of a
// pair came from one landing. The number is written twice because the two writers spell the lane differently: record_in_ledger
// takes the lane the call named, and the gap fill takes the lane the merge subject spelled, and neither knew about the other.
// record_in_ledger refused only a line it had already written, so a second spelling of the same number went straight in.
//
// This guard does not read land.py's source. It imports land.py and calls the two writers that write the file, against a
// throwaway git repo whose tip carries a duplicated pair, so what it measures is the state on disk and what the landing
// printed - not a sentence, and not a line number. It has to fail on the tree before the repair: at the base,
// record_in_ledger writes the second row and merge_ledger_with_tip leaves the pair alone.
//
// The ACCEPT cases are here too, because a collapse that drops every second row would pass the first half and destroy the
// record: a number the ledger has never seen still gets its row, a same-spelling repeat is still a quiet no-op, and a
// second number added in the same pass survives.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

const PY = String.raw`
import contextlib, importlib.util, io, json, os, subprocess, sys, tempfile

root = sys.argv[1]
spec = importlib.util.spec_from_file_location('landmod', os.path.join(root, 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

work = tempfile.mkdtemp(prefix='ledgerdup-')
def git(*args):
    out = subprocess.run(['git'] + list(args), cwd=work, capture_output=True, text=True)
    if out.returncode != 0:
        raise SystemExit('git %s failed: %s' % (' '.join(args), out.stderr[-400:]))
    return out.stdout

git('init', '-q', '-b', 'main')
git('config', 'user.email', 'guard@example.invalid')
git('config', 'user.name', 'guard')
os.makedirs(os.path.join(work, 'rounds'), exist_ok=True)
LEDGER = os.path.join(work, 'rounds', 'NUMBERS.md')
pair = [
    '| 12930 | w3-storage | 2026-12-20 | Round 12930 (w3-storage): the undo affordance reads as the action |',
    '| 12930 | w3/round12930 | 2026-12-20 | Round 12930 (w3-storage): the undo affordance reads as the action |',
    '| 12931 | w8 | 2026-12-20 | Round 12931 (w8): the alert chip is only visible with a queued download |',
]
with io.open(LEDGER, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write('# Round numbers\n\n' + '\n'.join(pair) + '\n')
git('add', '-A')
git('commit', '-q', '-m', 'tip')
git('update-ref', 'refs/remotes/origin/main', git('rev-parse', 'HEAD').strip())

def rows(number):
    with io.open(LEDGER, encoding='utf-8') as fh:
        return [l for l in fh.read().splitlines()
                if l.startswith('|') and l.count('|') >= 4 and l.split('|')[1].strip() == str(number)]

out = {}
# 1. the merge writer, on a tip that already carries a pair, and a number it has never seen
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    land.merge_ledger_with_tip(work, '12932', 'w4', 'Round 12932 (w4): the shelf empty state reads as a state')
out['merge_stdout'] = buf.getvalue()
out['pair_rows_after_merge'] = rows('12930')
out['new_row_after_merge'] = rows('12932')
out['neighbour_kept'] = rows('12931')

# 2. the pre-gate writer, called twice for one number under two spellings - the exact shape that wrote the pairs
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    first = land.record_in_ledger(work, '12933', 'w4', 'Round 12933 (w4): a round that claims its row once')
    second = land.record_in_ledger(work, '12933', 'w4/round12933', 'Round 12933 (w4): a round that claims its row once')
    same = land.record_in_ledger(work, '12933', 'w4', 'Round 12933 (w4): a round that claims its row once')
    fresh = land.record_in_ledger(work, '12934', 'w4', 'Round 12934 (w4): a second number in the same pass')
out['record_stdout'] = buf.getvalue()
out['first'] = first
out['second'] = second
out['same'] = same
out['fresh'] = fresh
out['spelled_twice'] = rows('12933')
out['fresh_row'] = rows('12934')
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-c', PY, ROOT], { encoding: 'utf8', timeout: 25000 });
assert.equal(run.status, 0, 'the ledger writers ran on a throwaway repo: ' + (run.stderr || '').slice(-600));
const out = JSON.parse(run.stdout.trim().split('\n').pop());

// the pair the tip carried is one row after the merge writer, and the landing said which lane it kept and which it dropped
assert.equal(out.pair_rows_after_merge.length, 1,
  'the tip carried two rows for 12930 and the landing leaves one: ' + JSON.stringify(out.pair_rows_after_merge));
assert.match(out.merge_stdout, /round 12930 had two rows/,
  'the landing prints the pair it collapsed: ' + JSON.stringify(out.merge_stdout.slice(-400)));
assert.match(out.merge_stdout, /w3-storage/);
assert.match(out.merge_stdout, /w3\/round12930/);

// ACCEPT: a number it has never seen still gets its row, and its neighbour is untouched
assert.equal(out.new_row_after_merge.length, 1,
  'the round being landed still gets exactly one row: ' + JSON.stringify(out.new_row_after_merge));
assert.equal(out.neighbour_kept.length, 1,
  'a neighbouring row the tip had is not touched: ' + JSON.stringify(out.neighbour_kept));

// the pre-gate writer: one row for a number, whichever way the lane is spelled
assert.equal(out.first, true, 'the first call writes the row');
assert.equal(out.second, false, 'a second spelling of the same number writes nothing: ' + JSON.stringify(out.record_stdout));
assert.equal(out.spelled_twice.length, 1,
  'the ledger holds one row for a number called twice under two spellings: ' + JSON.stringify(out.spelled_twice));
assert.match(out.record_stdout, /already has a row/,
  'the refusal says which lane already holds the row: ' + JSON.stringify(out.record_stdout));

// ACCEPT: the same spelling again is a quiet no-op, and a different number is still written
assert.equal(out.same, false, 'a same-spelling repeat is still a no-op');
assert.equal(out.fresh, true, 'a number the ledger has never seen is written');
assert.equal(out.fresh_row.length, 1, 'and it is one row: ' + JSON.stringify(out.fresh_row));

console.log('round 12945: the ledger keeps one row per number, and says which lane it kept when it collapses a pair');
