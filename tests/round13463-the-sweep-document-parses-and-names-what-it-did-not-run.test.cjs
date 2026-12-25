// Round 13463 (w4): the sweep's document is JSON, and it names the guards it did not run.
//
// Two halves of one defect, both found by the nightly's third chunk at 09:02. scripts/sweep-guards.py printed the note about
// the guards that need an exclusive tree to stdout, and the --json branch prints the document to stdout too - so the document
// file was three lines of prose followed by JSON, it did not parse, and the nightly reported "outcome=unreadable" over a run
// where 43 guards had all passed. That is the instrument reporting less than it measured, in the one field a caller reads to
// decide whether a night was green.
//
// The worse half: even a document that parsed said nothing about the guards that did not run. Chunk 3 asked for 45 guards,
// ran 43 and skipped 2, and the payload's "ran" count was the only trace of it - a reader could not tell 43 of 45 from 43 of
// 43. So the skipped names travel in the payload now, and the note goes to stderr where a caller can still read it.
//
// The guard drives the real script, not a copy: it builds a scratch root with one ordinary guard and one that reaches for
// refs/locks/land, runs scripts/sweep-guards.py --json against it, and asserts the document parses, says one ran and one did
// not, names the one that did not, keeps the note off stdout, and - the case that must still ACCEPT - runs both when
// --exclusive-tree says the tree is the sweep's own, with nothing listed as not run.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const repo = path.join(__dirname, '..');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sweepdoc-'));
const tests = path.join(root, 'tests');
fs.mkdirSync(tests, { recursive: true });

const PLAIN = 'round90001-a-plain-guard.test.cjs';
const EXCLUSIVE = 'round90002-the-refs-are-mine.test.cjs';
fs.writeFileSync(path.join(tests, PLAIN), 'console.log("PASS the plain guard ran");\n');
// No GUARD-TREE declaration: the sweep classifies this one by what it reaches for, which is the path the real tree takes.
fs.writeFileSync(path.join(tests, EXCLUSIVE),
  '// this guard drives a landing, so it takes refs/locks/land for itself\nconsole.log("PASS the exclusive guard ran");\n');

function sweep(extra) {
  const r = spawnSync('python3', [path.join(repo, 'scripts', 'sweep-guards.py'), '--root', root, '--json', '--no-browser'].concat(extra || []),
    { cwd: repo, encoding: 'utf8', timeout: 60000 });
  return r;
}

const rows = [];
try {
  // 1. The case that was red: a run that skips a guard still has to hand its caller a document.
  const r = sweep();
  assert.equal(r.status, 0, 'a sweep with nothing red exits 0: ' + r.stdout + r.stderr);
  let doc = null;
  let parseError = null;
  try { doc = JSON.parse(r.stdout); } catch (e) { parseError = e; }
  assert.equal(parseError, null, 'stdout is a document and nothing else: ' + String(r.stdout).slice(0, 300));
  assert.ok(doc && typeof doc === 'object', 'the document is an object');
  rows.push('a run that skips a guard: stdout parses as JSON');

  // 2. What it ran, and what it did not.
  assert.equal(doc.ran, 1, 'it ran the one guard it could run: ' + JSON.stringify(doc.ran));
  assert.equal(doc.ok, 1, 'and it passed: ' + JSON.stringify(doc.ok));
  assert.deepEqual(doc.not_run_here, [EXCLUSIVE], 'the document names the guard it did not run: ' + JSON.stringify(doc.not_run_here));
  assert.equal(doc.not_run_here_count, 1, 'and counts it');
  rows.push('the document says 1 ran, 1 not run here, and names it');

  // 3. The note is still readable, just not in the document.
  assert.match(r.stderr, /did not run here/, 'the reason is on stderr');
  assert.match(r.stderr, new RegExp(EXCLUSIVE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'and it names the guard there too');
  assert.doesNotMatch(r.stdout, /did not run here/, 'and never inside the document');
  rows.push('the note is on stderr and not in the document');

  // 4. The case that must still ACCEPT: when the tree is the sweep's own, both run and nothing is listed as not run.
  const r2 = sweep(['--exclusive-tree']);
  assert.equal(r2.status, 0, 'with --exclusive-tree the sweep exits 0: ' + r2.stdout + r2.stderr);
  const doc2 = JSON.parse(r2.stdout);
  assert.equal(doc2.ran, 2, 'both guards ran: ' + JSON.stringify(doc2.ran));
  assert.equal(doc2.ok, 2, 'both passed: ' + JSON.stringify(doc2.ok));
  assert.deepEqual(doc2.not_run_here, [], 'and nothing is listed as not run: ' + JSON.stringify(doc2.not_run_here));
  rows.push('--exclusive-tree: both ran, nothing listed as not run');
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}

console.log('PASS the sweep document parses and names the guards it did not run');
for (const row of rows) console.log('  ' + row);
