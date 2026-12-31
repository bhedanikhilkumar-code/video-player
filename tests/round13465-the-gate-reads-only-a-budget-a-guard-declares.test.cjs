// Round 13465 (w4): the gate reads only a budget a guard actually declares.
//
// Round 8523 was written to fix round8519's fixture, which put "GUARD-BUDGET: 0.1 s" inside a string and the sweep read it as
// the guard's own budget. Its own leading comment quotes that string back - and land.py's reader matched the quote, so the
// gate held 8523 to a tenth of a second, refused it as a budget failure on every sample it was picked for, and aborted two
// of my landings with "guards that pass on the base and fail on this tree". A guard whose subject is this exact confusion,
// tripped by it, is the clearest proof the reader is wrong.
//
// The sweep fixed the same shape by requiring a declaration to start a comment line. That rule is too strong for land.py:
// three guards declare their real budget in a /* block after a round name (240 s, 120 s, 90 s) and would silently fall back
// to the kind default. So the rule here is the one land.py's own docstring already stated - a declaration inside a string is
// not a declaration - and this guard pins both directions: a quoted budget does not count, a real one still does, in either
// comment style.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const repo = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'landbudget-'));

// The reader, driven as a caller drives it: the real scripts/land.py, the real function, the real default for the kind.
function budget(src, rel) {
  const file = path.join(dir, 'fixture-' + Math.random().toString(36).slice(2) + '.cjs');
  fs.writeFileSync(file, src);
  const r = spawnSync('python3', ['-c',
    'import sys; sys.path.insert(0, sys.argv[1]); import land; print(land.guard_budget(open(sys.argv[2]).read(), rel=sys.argv[3]))',
    path.join(repo, 'scripts'), file, rel], { encoding: 'utf8' });
  assert.equal(r.status, 0, 'the reader ran: ' + r.stderr);
  return Number(String(r.stdout).trim());
}

const rows = [];
try {
  // 1. The case that was red, twice, in a real landing: a budget the guard only writes about is not its own.
  const quoted = budget('// Round 9000 (w9).\n// Round 8519 wrote "GUARD-BUDGET: 0.1 s" inside a string, and the sweep read it.\nconsole.log(1);\n',
    'tests/x.test.cjs');
  assert.equal(quoted, 30, 'a budget quoted in the comment is not the guard\'s own, so the node default stands: ' + quoted);
  rows.push('a quoted budget in the leading comment: the node default, not the quoted number');

  // 2. The guard this was found on, read from the tree rather than a fixture.
  const real = budget(fs.readFileSync(path.join(repo, 'tests', 'round8523-the-sweep-runs-in-parallel-and-reads-only-its-own-budget.test.cjs'), 'utf8'),
    'tests/round8523.test.cjs');
  assert.equal(real, 30, 'round8523 declares nothing, so it gets the default and the gate stops refusing it: ' + real);
  rows.push('round8523 itself: the default, so the gate can sample it again');

  // 3. The case that must still ACCEPT: a real declaration, in the style the guards actually use.
  assert.equal(budget('// Round 9000.\n// GUARD-BUDGET: 9 s - measured\nconsole.log(1);\n', 'tests/x.test.cjs'), 9,
    'a line-start // declaration is the guard\'s own');
  rows.push('a real // declaration: 9 s');

  // 4. And the reason the sweep's stricter rule is not the rule here: real declarations live in /* blocks too.
  assert.equal(budget('/* Round 13146 (w19): GUARD-BUDGET: 240 s - measured, not chosen.\n*/\nconsole.log(1);\n', 'tests/x.browser.cjs'), 240,
    'a /* declaration after a round name is the guard\'s own');
  rows.push('a real /* declaration after a round name: 240 s, not the 120 s default');

  // 5. No declaration at all still means the default for the kind, which is 13381's rule and must not move.
  assert.equal(budget('// Round 9000.\nconsole.log(1);\n', 'tests/x.test.cjs'), 30, 'a node guard that declares nothing gets 30 s');
  // Round 14709 (w13): round 13946 (w4) raised the browser default to 120 s on purpose - a browser guard
// that declares nothing still pays for a launch it cannot avoid. This guard was written against the 60 s
// default 13381 set and was never moved with it, so it read RED on a lander that is right.
assert.equal(budget('// Round 9000.\nconsole.log(1);\n', 'tests/x.browser.cjs'), 120, 'a browser guard that declares nothing gets 120 s');
  rows.push('no declaration: 30 s for a node guard, 120 s for a browser guard');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}

console.log('PASS the gate reads only a budget a guard actually declares');
for (const row of rows) console.log('  ' + row);
