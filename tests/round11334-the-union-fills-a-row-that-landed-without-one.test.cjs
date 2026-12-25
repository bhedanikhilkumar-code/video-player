// Round 11334 (worker 4), from main: a repair that has to be run again whenever the window opens is not a fix. The union at
// commit time reads the tip's ledger; it reads main's merge subjects too now and fills any row a landed round has not got, so a
// gap cannot accumulate between a repair and the next landing. The subjects are the record - a round commit whose ledger copy
// lacks another lane's row shows +0/-0 against its own parent, and the rows go in the merge.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const LEDGER = path.join(root, 'rounds', 'NUMBERS.md');
const original = fs.readFileSync(LEDGER, 'utf8');

const py = (body, args) => {
  const file = path.join(os.tmpdir(), 'recon-' + process.pid + '-' + Math.abs(body.length) + '.py');
  // Round 13117 (w13): the subjects are handed in as megabytes of text, and this box's ARG_MAX refuses an exec that
  // large (E2BIG) before python starts - the guard was red on a big tree for a reason that has nothing to do with the
  // union. The arguments go through a file the script reads, and sys.argv is rebuilt inside it.
  const argFile = file + '.args.json';
  fs.writeFileSync(argFile, JSON.stringify(args || []));
  fs.writeFileSync(file, `
import sys, json, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
_args = json.load(open(${JSON.stringify(argFile)}))
sys.argv = [sys.argv[0]] + [str(a) for a in _args]
${body}
`);
  return execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });
};
const gapRows = (subjects, ledger) => {
  const parsed = JSON.parse(py('print(json.dumps(m.gap_rows(sys.argv[1], sys.argv[2])))', [subjects, ledger]).trim().split('\n').pop());
  assert.ok(Array.isArray(parsed), 'gap_rows returns the rows themselves: ' + JSON.stringify(parsed).slice(0, 80));
  return parsed;
};

const HEAD = '| number | lane | date | round |\n| --- | --- | --- | --- |\n';
const ledger = HEAD +
  '| 9885 | 13 | 2026-12-18 | Round 9885 (lane 13): a video opened under the song surface puts the surface away |\n';
const ts = (iso) => String(Math.floor(new Date(iso).getTime() / 1000));
const subjects = [
  ts('2026-12-18T01:10:00+05:30') + ' Round 9885 (lane 13): a video opened under the song surface puts the surface away',
  ts('2026-12-18T01:20:00+05:30') + ' Round 11316 (w17): a landed round with no row',
  ts('2026-12-18T01:30:00+05:30') + ' Round 11317: a subject that names no lane',
  ts('2026-12-16T01:30:00+05:30') + ' Round 8445 (w1): a round from before the ledger existed',
].join('\n');

const rows = gapRows(subjects, ledger);
assert.equal(rows.length, 2, 'only the landed rounds the ledger lacks get a row: ' + JSON.stringify(rows));
assert.ok(rows[0].startsWith('| 11316 | w17 | 2026-12-18 | Round 11316 (w17): a landed round with no row |'), 'lane and date from the subject: ' + rows[0]);
assert.ok(rows[1].startsWith('| 11317 | ? | 2026-12-18 | Round 11317: a subject that names no lane |'), 'a subject with no lane reads "?": ' + rows[1]);
assert.ok(!rows.some((r) => r.includes('| 9885 |')), 'a row the ledger already has is not added again');
assert.ok(!rows.some((r) => r.includes('| 8445 |')), 'a round from before the ledger first day gets no row');

// End to end on the real repo: the union keeps every row the tip has, word for word, and fills any landed round the tip is
// missing. Nothing here rewrites an existing row, so the whole tip must survive the write.
const tip = execFileSync('git', ['show', 'origin/main:rounds/NUMBERS.md'], { cwd: root, encoding: 'utf8' });
const tipRows = tip.split('\n').filter((l) => /^\| \d+ \|/.test(l));
const subjectLog = execFileSync('git', ['log', 'origin/main', '--format=%ct %s', '-n', '600'], { cwd: root, encoding: 'utf8' });
const expected = gapRows(subjectLog, tip);
try {
  py("m.merge_ledger_with_tip('.', '99999', 'w4', 'Round 99999 (w4): a probe round')");
  const afterRows = fs.readFileSync(LEDGER, 'utf8').split('\n').filter((l) => /^\| \d+ \|/.test(l));
  for (const row of tipRows) {
    assert.ok(afterRows.includes(row), 'the row the tip had survives word for word: ' + row.slice(0, 60));
  }
  for (const gap of expected) {
    const number = gap.split('|')[1].trim();
    assert.ok(afterRows.some((r) => r.split('|')[1].trim() === number), 'the landed round ' + number + ' has a row after the union');
  }
  assert.ok(afterRows.length >= tipRows.length, 'the ledger never ends up shorter than the tip: ' + afterRows.length + ' against ' + tipRows.length);
  console.log('PASS a landed round with no row gets one, no existing row is rewritten, and every tip row survives (' + expected.length + ' gap(s) filled on today main)');
} finally {
  fs.writeFileSync(LEDGER, original);
}
