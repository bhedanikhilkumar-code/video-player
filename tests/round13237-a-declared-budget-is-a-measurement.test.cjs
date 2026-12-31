// Round 13237 (w4), from main: a guard's declared budget is a measurement, not a wish.
//
// A guard that declares nothing inherits land.py's 30 s default, and a browser guard that really takes 33 to 44 s on a quiet
// box then overruns inside a landing's sample - which either eats the call or reports a false failure, and both happened
// tonight. The guards main named are browser guards; five of them needed a number and one carried a number far larger than it
// needs. round10263 was named with them and is NOT a budget hole: it fails on main in 33.8 s, so it belongs on the red list.
//
// Two directions, both through land.py's own code rather than a copy of it:
//   1. the declarations this round writes are read back with land.guard_budget - the reader the sampler uses - and each must
//      cover the measurement taken alone on a quiet box at 54bb5427;
//   2. the enforcement the declaration feeds is shown able to say no: a fixture guard that declares 5 s and takes 8 is killed
//      by land.run_guard at its budget, and the same body under a declaration that covers it passes.
// GUARD-BUDGET: 45 s - five file reads and two fixture runs through land.py's own run_guard, measured 6.6 s alone.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

// measured alone on a quiet box at 54bb5427, and the declaration this round writes for each
const MEASURED = [
  ['tests/round10277-the-queue-fits-the-smallest-phone.browser.cjs', 32.6, 65],
  ['tests/round8743-a-note-follows-the-language-switch.browser.cjs', 30.0, 60],
  ['tests/round10250-q-finds-the-queue-with-nothing-playing.browser.cjs', 40.1, 75],
  ['tests/round10750-a-just-before-midnight-alarm-belongs-to-its-own-day.browser.cjs', 43.5, 75],
  ['tests/round432-car-visible.browser.cjs', 31.0, 65],
];

function py(code, args) {
  return execFileSync('python3', ['-c', code].concat(args), { cwd: ROOT, encoding: 'utf8' });
}

const READ = [
  'import importlib.util, sys',
  'spec = importlib.util.spec_from_file_location("land", sys.argv[1])',
  'land = importlib.util.module_from_spec(spec)',
  'spec.loader.exec_module(land)',
  'for f in sys.argv[2:]:',
  '    print("%s %s" % (f, land.guard_budget(open(f, encoding="utf8").read())))',
].join('\n');

const lines = py(READ, [LAND].concat(MEASURED.map((m) => path.join(ROOT, m[0])))).trim().split('\n');
assert.equal(lines.length, MEASURED.length, 'one line per guard: ' + lines.join(' | '));
for (const line of lines) {
  const at = line.lastIndexOf(' ');
  const file = line.slice(0, at);
  const budget = Number(line.slice(at + 1));
  const entry = MEASURED.find((m) => path.join(ROOT, m[0]) === file);
  assert.ok(entry, 'the reader named a file this round did not write: ' + file);
  assert.equal(budget, entry[2], file + ': land.py reads ' + budget + ' s, the round wrote ' + entry[2] + ' s');
  assert.ok(budget >= entry[1],
    file + ': a declaration of ' + budget + ' s does not cover the ' + entry[1] + ' s it was measured at');
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'budget-hole-'));
const slow = path.join(dir, 'slow.test.cjs');
fs.writeFileSync(slow, [
  '// GUARD-BUDGET: 5 s - deliberately less than the body takes',
  'const t = Date.now();',
  'while (Date.now() - t < 8000) { /* a guard that takes eight seconds */ }',
  'console.log("slow guard finished");',
  '',
].join('\n'));
const RUN = [
  'import importlib.util, json, sys',
  'spec = importlib.util.spec_from_file_location("land", sys.argv[1])',
  'land = importlib.util.module_from_spec(spec)',
  'spec.loader.exec_module(land)',
  'killed, killed_s = land.run_guard(sys.argv[2], sys.argv[3], 5)',
  'code, took = land.run_guard(sys.argv[2], sys.argv[3], 60)',
  'print(json.dumps({"killed": killed is None, "killed_s": killed_s, "code": code, "took": took}))',
].join('\n');
const res = JSON.parse(py(RUN, [LAND, slow, dir]));
assert.equal(res.killed, true, 'a guard that takes 8 s must be killed under a 5 s declaration: ' + JSON.stringify(res));
assert.ok(res.killed_s >= 4.5 && res.killed_s < 8.5, 'and killed at its budget, not later: ' + res.killed_s);
assert.equal(res.code, 0, 'the same body under a 60 s declaration must pass: ' + JSON.stringify(res));
assert.ok(res.took >= 7.5, 'and it really took its time: ' + res.took);
fs.rmSync(dir, { recursive: true, force: true });

console.log('round 13237: the five declarations this round writes are read back by land.py\'s own reader and cover their '
  + 'measurements, and a declaration the body outruns is still killed at its budget');
