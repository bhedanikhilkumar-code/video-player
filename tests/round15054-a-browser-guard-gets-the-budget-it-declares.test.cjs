// Guard: a browser guard is given the budget it declares, and a number on the command line is an override.
// Round 15054 (w4): the sweep ran every browser guard against one wall - the caller's, or a flat 120 - so a guard that
// declared 110 seconds was cut at the 60 a caller passed and recorded as unfinished rather than measured. This drives the
// real tool against a fixture tree: a guard that declares seven seconds and takes nine must be cut (it declared seven), and
// the same guard must finish when the caller overrides the wall. It measures the tool's behaviour, not its source.
// Run with: node tests/round15054-a-browser-guard-gets-the-budget-it-declares.test.cjs
// GUARD-BUDGET: 120s
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const sweep = path.join(root, 'scripts', 'sweep-guards.py');
assert.ok(fs.existsSync(sweep), 'the sweep tool is in this tree: ' + sweep);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-budget-'));
fs.mkdirSync(path.join(tmp, 'tests'));
// the node pass needs one guard of its own, or the tool reports "no guard matches" and never reaches the sample
fs.writeFileSync(path.join(tmp, 'tests', 'zz-node.test.cjs'), 'console.log("ok - fixture node");\n');
fs.writeFileSync(path.join(tmp, 'tests', 'zz-over-declared.browser.cjs'),
  '// GUARD-BUDGET: 7s\nconst t = Date.now(); while (Date.now() - t < 9000) {}\nconsole.log("ok - fixture over");\n');
fs.writeFileSync(path.join(tmp, 'tests', 'zz-under-declared.browser.cjs'),
  '// GUARD-BUDGET: 30s\nconsole.log("ok - fixture under");\n');

// the tool exits 2 when a guard did not finish, which is a result here, not an error - read stdout either way
const run = (extra) => {
  const r = spawnSync('python3', [sweep, '--root', tmp, '--only', 'zz', '--browser-sample', '2', '--browser-offset', '0', '--json', ...extra],
    { encoding: 'utf8', timeout: 180000 });
  const text = String(r.stdout || '');
  const at = text.indexOf('{');
  assert.ok(at >= 0, 'the tool printed its JSON document: ' + text.slice(0, 200));
  return JSON.parse(text.slice(at));
};

// 1. no number on the command line: the guard's own seven seconds decide, so the nine-second guard is cut
const plain = run([]);
const cut = (plain.browser_timed_out || []).map((r) => (typeof r === 'string' ? r : r.guard));
assert.ok(cut.some((n) => /zz-over-declared/.test(n)),
  'a guard that overruns the budget it declared is cut: ' + JSON.stringify({ timed_out: plain.browser_timed_out, outcome: plain.outcome }));
assert.ok(!cut.some((n) => /zz-under-declared/.test(n)),
  'a guard inside its own budget is not cut: ' + JSON.stringify(cut));
assert.ok(plain.outcome === 'did_not_finish' || plain.outcome === 'red',
  'a cut guard is not reported as a pass: ' + plain.outcome);

// 2. the caller overrides the wall: the same guard finishes
const overridden = run(['--browser-timeout', '120']);
const cut2 = (overridden.browser_timed_out || []).map((r) => (typeof r === 'string' ? r : r.guard));
assert.ok(!cut2.some((n) => /zz-over-declared/.test(n)),
  'a number on the command line is an override, so the same guard finishes: ' + JSON.stringify(cut2));
assert.ok(overridden.browser_red.length === 0, 'and nothing is red: ' + JSON.stringify(overridden.browser_red));

fs.rmSync(tmp, { recursive: true, force: true });
console.log('ok - a browser guard is measured against the budget it declares, and the command line overrides it');
