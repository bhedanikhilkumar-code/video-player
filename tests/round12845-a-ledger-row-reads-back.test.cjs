// GUARD-BUDGET: 15 s - one python driver, and it finishes in about 1 s.
//
// Round 12845 (w4): a ledger row is one line in the shape the file reads back.
//
// rounds/NUMBERS.md is parsed by splitting on '|', so a title that carries a pipe writes a row that reads as a different
// number, lane or date - the record silently says something nobody wrote. ledger_line has collapsed whitespace and
// replaced pipes for that reason and no guard held it. This drives the writer and then the reader over what it wrote,
// which is the round trip that matters: a row is only correct if the file can read it back as the same round.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
out = {}
out['plain'] = land.ledger_line(13041, 'w4', 'Round 13041 (w4): a row', today='2026-12-19')
out['pipes'] = land.ledger_line(13042, 'w4', 'Round 13042 (w4): a title with | a pipe | in it', today='2026-12-19')
out['spaces'] = land.ledger_line(13043, 'w4', 'Round 13043 (w4):   a    title\\n with   newlines', today='2026-12-19')
out['long'] = land.ledger_line(13044, 'w4', 'Round 13044 (w4): ' + 'x' * 400, today='2026-12-19')
out['fields'] = list(land.ledger_row.__doc__ is not None and () or ())
print('RESULT ' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer: ' + said.slice(-600));
const r = JSON.parse(line.slice('RESULT '.length));

const fields = (row) => row.split('|').map((s) => s.trim());
assert.equal(r.plain, '| 13041 | w4 | 2026-12-19 | Round 13041 (w4): a row |', 'a plain row is the shape the file reads: ' + r.plain);
assert.deepEqual(fields(r.plain).slice(1, 5), ['13041', 'w4', '2026-12-19', 'Round 13041 (w4): a row'], 'and it splits into the four fields: ' + JSON.stringify(fields(r.plain)));
// a pipe in the title would read as extra fields, which is how a row starts saying a different number or date
assert.equal(r.pipes.split('|').length, r.plain.split('|').length, 'a title with pipes must not add fields: ' + r.pipes);
assert.ok(r.pipes.includes('| a pipe |') || r.pipes.includes('/ a pipe /'), 'the pipe is replaced, not dropped silently: ' + r.pipes);
assert.deepEqual(fields(r.pipes).slice(1, 3), ['13042', 'w4'], 'and the number and lane are still the ones written: ' + JSON.stringify(fields(r.pipes)));
// whitespace: one line, and the row still parses
assert.ok(!r.spaces.includes('\n'), 'a row is one line, whatever the title carried: ' + r.spaces);
assert.ok(!/  /.test(fields(r.spaces)[4]), 'runs of spaces are collapsed: ' + JSON.stringify(fields(r.spaces)[4]));
assert.equal(fields(r.spaces)[1], '13043', 'and the number survives the collapse: ' + fields(r.spaces)[1]);
// length: a row is capped so the file stays readable
// the cap is on the title, so a row cannot grow without bound however long a subject is
assert.equal(fields(r.long)[4].length, 120, 'a long title is cut at 120 characters rather than written whole: ' + fields(r.long)[4].length);
assert.ok(r.long.length <= 160, 'and the row stays a line a human can read: ' + r.long.length + ' characters');

console.log('round 12845: a ledger row is one line in the shape the file reads back');
