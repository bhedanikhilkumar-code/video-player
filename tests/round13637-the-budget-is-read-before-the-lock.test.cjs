// Round 13637 (w4): a landing reads the API budget before it claims a number or waits for the lock, and it stops spending
// the allowance on a Pages poll that has never been red.
//
// 13601 held the landing lock for 236.8 s and then died on a 403 with x-ratelimit-remaining=0 and a reset 1282 s away. api()
// already reads those headers and refuses rather than sleeping through a reset that long - but it learns the number four
// minutes in, after the lane has spent a slot. GET /rate_limit is free, so the read moves to the front.
//
// This drives the real entry path: a whole landing against the fixture's stub, with the budget staged through it. The
// assertions are on the calls the landing made, not on anything it printed.
// The case that must ACCEPT is the healthy budget: the pre-check must never refuse a landing that has budget to run.
// GUARD-BUDGET: 150 s - two whole landings through the fixture repo.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { fixtureRepo } = require('./fixture-repo.cjs');

const stage = (name, extra) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'budget-' + name + '-'));
  const m = path.join(dir, 'm.txt'), t = path.join(dir, 't.txt'), b = path.join(dir, 'b.txt'), mod = path.join(dir, 'mod.py');
  fs.writeFileSync(m, 'Round 99104 (w4): a probe landing for the budget check\n');
  fs.writeFileSync(t, 'Round 99104 (w4): a probe landing for the budget check\n');
  fs.writeFileSync(b, 'probe\n');
  const fx = fixtureRepo({ env: extra });
  fs.mkdirSync(path.join(fx.dir, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(fx.dir, 'docs', 'probe-budget.md'), 'a doc line\n');
  execFileSync('python3', ['scripts/mkpatch.py', mod, fx.head, 'docs/probe-budget.md', 'rounds/NUMBERS.md'], { cwd: fx.dir });
  const run = fx.run(['--branch', 'w4/99104-budget', '--base', fx.head, '--lane', 'w4',
    '--message-file', m, '--title-file', t, '--body-file', b,
    '--files', 'docs/probe-budget.md', 'rounds/NUMBERS.md', '--patch', mod, '--no-prep']);
  return { fx, run, out: (run.stdout || '') + (run.stderr || '') };
};

const spent = stage('spent', { VP_LAND_STUB_RATE: JSON.stringify({ remaining: 0, reset: Math.floor(Date.now() / 1000) + 1800 }) });
assert.notEqual(spent.run.status, 0, 'a landing with a spent budget must not report success: ' + spent.out.slice(-800));
const spentCalls = spent.fx.calls().map((c) => String(c.path));
assert.ok(spentCalls.some((p) => p.includes('/rate_limit')),
  'the landing never read the budget at all: ' + JSON.stringify(spentCalls.slice(0, 8)));
const lockCalls = spentCalls.filter((p) => p.includes('/locks/'));
assert.equal(lockCalls.length, 0,
  'the landing waited for the lock with a spent budget (' + JSON.stringify(lockCalls.slice(0, 4)) +
  '); 13601 spent 236.8 s that way before its 403.');
assert.equal(spent.fx.pushed().length, 0, 'the landing pushed a commit with a spent budget');
assert.match(spent.out, /\d{1,2}:\d{2}/, 'the refusal does not name the clock time the limit resets at: ' + spent.out.slice(-500));
assert.match(spent.out, /minutes from now|seconds from now/,
  'the refusal gives a raw number a lane cannot schedule against: ' + spent.out.slice(-500));

const healthy = stage('healthy', { VP_LAND_STUB_RATE: JSON.stringify({ remaining: 5000, reset: 0 }) });
assert.equal(healthy.run.status, 0, 'a landing with budget to spend was refused: ' + healthy.out.slice(-800));
assert.match(healthy.out, /LANDED commit=/, 'the healthy landing did not reach its merge: ' + healthy.out.slice(-800));
const healthyCalls = healthy.fx.calls().map((c) => String(c.path));
assert.equal(healthyCalls.filter((p) => p.endsWith('/check-runs')).length, 0,
  'the landing still polls the Pages check; that is ~6 API calls a landing for a signal that has never been red.');

console.log('PASS the API budget is read before the number and the lock, and the Pages poll no longer spends it');
