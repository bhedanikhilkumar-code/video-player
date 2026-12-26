// GUARD-BUDGET: 20 s - one python driver, and it finishes in about 1 s.
//
// Round 12815 (w4): a stack records a row for every round it lands, and refuses before the merge when one names no number.
//
// A stack read its number from ONE title file - the first round's - and called record_in_ledger once, so two commits landed
// with one row between them. The audit finds landings by their subjects, so round two came back as a hole AFTER the merge:
// work on main, a row missing, and the call failing on a desk it had already left dirty. Failing its own audit with work on
// main is worse than refusing before it, so this guard drives the reader, the refusal, the rows it writes and the verdict
// that names them - not just the helper that returns a list.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import contextlib, importlib.util, io, json, os, sys, tempfile
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

work = tempfile.mkdtemp()
def write(name, text):
    p = os.path.join(work, name)
    with open(p, 'w') as fh:
        fh.write(text)
    return p

t1 = write('r1-title.txt', 'Round 13001 (w4): the first round of a stack')
m1 = write('r1-msg.txt', 'Round 13001 (w4): the first round of a stack')
t2 = write('r2-title.txt', 'Round 13002 (w4): the second round of a stack')
m2 = write('r2-msg.txt', 'Round 13002 (w4): the second round of a stack')
t3 = write('r3-title.txt', 'the third round says nothing about a number')
m3 = write('r3-msg.txt', 'and its message names none either')

out = {}
out['two'] = [list(x) for x in land.stack_row_numbers([
    {'title_file': t1, 'message_file': m1},
    {'title_file': t2, 'message_file': m2},
])]

# a stack whose SECOND round names no number must refuse, and say which round it was
buf = io.StringIO()
code = None
with contextlib.redirect_stdout(buf):
    try:
        land.stack_row_numbers([{'title_file': t1, 'message_file': m1},
                                {'title_file': t3, 'message_file': m3}])
    except SystemExit as e:
        code = e.code
out['refused_code'] = code
out['refused_said'] = buf.getvalue()

# the rows themselves: one line per round, written into a real ledger file
root = tempfile.mkdtemp()
os.makedirs(os.path.join(root, 'rounds'))
ledger_path = os.path.join(root, 'rounds', 'NUMBERS.md')
with open(ledger_path, 'w') as fh:
    fh.write('# Round numbers\\n\\n| 13000 | w9 | 2026-12-18 | the round below both of these |\\n')
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    for n, t in ((13001, t1), (13002, t2)):
        land.record_in_ledger(root, n, 'w4', open(t).read().strip())
out['ledger'] = open(ledger_path).read()

# the verdict a stack hands the audit: a list of its numbers, and the single number it always took
out['mine_list'] = land.ledger_verdict(['13002'], [13001, 13002])
out['not_mine_list'] = land.ledger_verdict(['13009'], [13001, 13002])
out['mine_single'] = land.ledger_verdict(['13001'], 13001)
out['empty_list'] = land.ledger_verdict([], [13001, 13002])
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

// every round of the stack is read, in order - the first round's title is not the only one that counts
assert.deepEqual(r.two.map((x) => x[0]), ['13001', '13002'],
  'a stack reads a number from every one of its rounds, not only the first: ' + JSON.stringify(r.two));

// a round with no number refuses before the merge, and names the round
assert.equal(r.refused_code, 2, 'a stack round with no number must refuse with exit 2, got ' + r.refused_code);
assert.ok(/round 2 of this stack names no round number/.test(r.refused_said),
  'the refusal must name which round of the stack it was: ' + r.refused_said.slice(0, 400));
assert.ok(/r3-title\.txt/.test(r.refused_said),
  'the refusal must name the title file it read: ' + r.refused_said.slice(0, 400));

// one row per round, in the ledger itself
assert.ok(r.ledger.includes('| 13001 | w4 |'), 'round one of the stack has a row: ' + r.ledger);
assert.ok(r.ledger.includes('| 13002 | w4 |'), 'round two of the stack has a row: ' + r.ledger);
assert.ok(r.ledger.includes('| 13000 |'), 'the row that was already there is kept: ' + r.ledger);
assert.equal(r.ledger.split('\n').filter((l) => l.startsWith('|')).length, 3,
  'two rows written, one kept, and no duplicate: ' + r.ledger);

// the verdict names the stack's rounds, and still takes a single number
assert.deepEqual(r.mine_list, [true, true, ['13002']], 'a hole that is one of the stack rounds is this landing: ' + JSON.stringify(r.mine_list));
assert.deepEqual(r.not_mine_list, [true, false, ['13009']], 'a hole that is none of the stack rounds is not this landing: ' + JSON.stringify(r.not_mine_list));
assert.deepEqual(r.mine_single, [true, true, ['13001']], 'a single round still passes one number: ' + JSON.stringify(r.mine_single));
assert.deepEqual(r.empty_list, [false, false, []], 'an empty list fails nothing, for a stack as for a single round: ' + JSON.stringify(r.empty_list));

console.log('round 12815: a stack records a row for every round it lands, and refuses a round that names no number');
