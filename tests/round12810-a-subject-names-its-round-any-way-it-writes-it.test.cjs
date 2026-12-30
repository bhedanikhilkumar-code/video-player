// GUARD-BUDGET: 20 s - one python driver, and it finishes in about 1 s.
//
// Round 12810 (w4): a subject names its round any way it writes it, and the rows gap_rows fills are the ones it should.
//
// Three landings on main write their number without the word Round - "Merge pull request: 12672: a guard for the pad" and
// "12672 (worker 8): ..." - so the audit read them as unnamed, w19 wrote their rows by hand, and the audit then reported
// those repaired rounds as holes on every landing after it. A reader that misses three real shapes made a lane do work by
// hand and then reported the work as missing.
//
// Round 12808 (w4), from my own failed 18:47 finish: the first cut of this round drove round_parts and round_number_in and
// nothing else, so eight cases were green while gap_rows - the one caller that reads the PARTS rather than the number -
// still did m.group(1) on a tuple and raised AttributeError inside the ledger merge, after the gate, with the round already
// prepared. So the case that matters is the last one: gap_rows over a log of real subjects, checking the rows it fills.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import datetime, importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
subjects = {
    'round_lane': 'Round 12790 (w4): the page load follows the tree the gate reads',
    'round_plain': 'Round 12774: the favourite button says whether it is one',
    'number_lane': '12672 (worker 8): a guard for the pad gestures and the dock transport at a large default',
    'number_plain': '12672: a guard for the pad gestures',
    'merge_number': 'Merge pull request: 12672: a guard for the pad gestures',
    'merge_round': 'Merge pull request: Round 12806 (w4): the gate report carries the rounds it gated',
    'no_number': 'the promise holds, and the minute it names is the minute the app waits',
    'feature_only': 'Merge pull request: the up-next strip wraps when Repeat queue is on',
}
out = {k: land.round_number_in(v) for k, v in subjects.items()}
out['parts_number_lane'] = list(land.round_parts(subjects['number_lane']))
out['parts_round_lane'] = list(land.round_parts(subjects['round_lane']))

IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
def stamp(day, hour):
    return int(datetime.datetime(2026, 12, day, hour, 0, tzinfo=IST).timestamp())

ledger = ('# Round numbers\\n\\n| 12700 | w9 | 2026-12-18 | a round that landed the day before |\\n')
log = '\\n'.join([
    '%d Round 12790 (w4): the page load follows the tree the gate reads' % stamp(19, 9),
    '%d 12672 (worker 8): a guard for the pad gestures and the dock transport at a large default' % stamp(19, 10),
    '%d Merge pull request: 12672: a guard for the pad gestures' % stamp(19, 11),
    '%d Merge pull request: 12806: the gate report carries the rounds it gated' % stamp(19, 12),
    '%d Merge pull request: the up-next strip wraps when Repeat queue is on' % stamp(19, 13),
    '%d Round 12500 (w9): a round from before the ledger started' % stamp(17, 9),
])
out['gap_rows'] = land.gap_rows(log, ledger)

class _Out(object):
    def __init__(self, text):
        self.stdout = text
        self.stderr = ''
        self.returncode = 0

def fake_git(*a):
    return _Out(log)

# the allocator reads the same subjects for the ceiling it hands out, and a number written without the word Round
# still occupies its number
out['highest'] = land.highest_round(root='.', git=fake_git, ledger={'12700'})
print('RESULT ' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer, and gap_rows must not raise: ' + said.slice(-700));
const r = JSON.parse(line.slice('RESULT '.length));

// the two shapes that always worked
assert.equal(r.round_lane, '12790', 'Round N (lane): must read, got ' + r.round_lane);
assert.equal(r.round_plain, '12774', 'Round N: must read, got ' + r.round_plain);
// the shapes that did not, and the reason this round exists
assert.equal(r.number_lane, '12672', 'N (lane): must read, got ' + r.number_lane);
assert.equal(r.number_plain, '12672', 'N: must read, got ' + r.number_plain);
assert.equal(r.merge_number, '12672', 'Merge pull request: N: must read, got ' + r.merge_number);
assert.equal(r.merge_round, '12806', 'Merge pull request: Round N (lane): must read, got ' + r.merge_round);
// and the case that must NOT read: a subject with no number in it invents nothing
assert.equal(r.no_number, null, 'a subject with no number must read as none, got ' + r.no_number);
assert.equal(r.feature_only, null, 'a subject that only names a feature must read as none, got ' + r.feature_only);
// the parts the ledger writes a row from
assert.deepEqual(r.parts_number_lane, ['12672', 'worker 8', 'a guard for the pad gestures and the dock transport at a large default']);
assert.deepEqual(r.parts_round_lane, ['12790', 'w4', 'the page load follows the tree the gate reads']);

// the caller that reads the parts, over a log of real subjects: this is the path that puts a row in the ledger
const rows = r.gap_rows;
assert.ok(Array.isArray(rows), 'gap_rows must return a list of rows, got ' + JSON.stringify(rows));
assert.equal(rows.length, 3, 'three subjects since the ledger started name a round this ledger has no row for, and this log has five such lines minus the duplicate and the two before the ledger: ' + JSON.stringify(rows));
assert.equal(rows[0], '| 12790 | w4 | 2026-12-19 | Round 12790 (w4): the page load follows the tree the gate reads |', 'a Round N (lane) subject fills its row with its lane: ' + rows[0]);
assert.equal(rows[1], '| 12672 | worker 8 | 2026-12-19 | Round 12672 (worker 8): a guard for the pad gestures and the dock transport at a large default |', 'an N (lane) subject fills its row and keeps the lane it wrote: ' + rows[1]);
assert.equal(rows[2], '| 12806 | ? | 2026-12-19 | Round 12806: the gate report carries the rounds it gated |', 'a merge subject with no lane fills its row with ?: ' + rows[2]);
assert.ok(!rows.join('\n').includes('up-next'), 'a subject that names no round fills no row, and a reader that invents one would: ' + rows.join(' / '));
assert.ok(!rows.join('\n').includes('12500'), 'a subject older than the ledger fills no row: ' + rows.join(' / '));

// the ceiling the allocator hands out reads a subject the same way: 12806 is the highest number this log names, and a
// reader that needs the word Round answers 12790 instead
assert.equal(r.highest, 12806, 'the highest round on main is the highest number any subject names, whatever shape it writes: got ' + r.highest);

console.log('round 12810: a subject names its round any way it writes it, gap_rows fills a row for each one, and the allocator reads the same subjects');
