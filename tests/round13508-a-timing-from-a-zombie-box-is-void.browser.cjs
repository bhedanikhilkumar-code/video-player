// Round 13508 (w4): a time measured on a box holding a pile of un-reaped zombies is the box, not the guard. The harness
// prints the count, and a round that wants a browser timing reports it through one gate that refuses above a small limit
// instead of printing a number nobody can read. This drives that gate: the case where it ACCEPTS and prints the time, the
// case where it REFUSES and prints no time at all, and the default path, which counts the zombies this run added rather than
// trusting a number the caller hands it.
const assert = require('node:assert/strict');
const harness = require('./round538-harness.cjs');

assert.equal(typeof harness.reportTiming, 'function', 'the harness exposes the gate a round reports a timing through');
const LIMIT = harness.ZOMBIE_LIMIT;
assert.ok(Number.isInteger(LIMIT) && LIMIT > 8 && LIMIT <= 32, 'the limit is above the churn a clean run makes and still small: ' + LIMIT);
assert.equal(typeof harness.zombieCount, 'function', 'the harness can count the box it measured on');

const said = [];
const realLog = console.log;
console.log = (...a) => { said.push(a.join(' ')); };
try {
  // ACCEPT: a run that added no zombies reports its time, and the number comes back to the caller.
  const ok = harness.reportTiming('a-clean-run', 1234, 0);
  assert.equal(ok, 1234, 'a clean run gets its time back');
  assert.ok(said.some((l) => l.startsWith('TIMING a-clean-run 1234ms')), 'and it is reported: ' + JSON.stringify(said));

  // REFUSE: one zombie above the limit is not reported, and the line says the time is void.
  said.length = 0;
  assert.throws(() => harness.reportTiming('a-leaky-run', 987, LIMIT + 1),
    (e) => e && e.code === 'VP_TIMING_VOID', 'above the limit it refuses to report');
  assert.ok(!said.some((l) => l.startsWith('TIMING a-leaky-run')),
    'no reportable number was printed for the refused run: ' + JSON.stringify(said));
  assert.ok(said.some((l) => l.startsWith('TIMING-VOID a-leaky-run 987ms')),
    'it says the time was void and why: ' + JSON.stringify(said));

  // The default path counts the box itself. This run spawns no browser, so the delta it reports is 0 - and it says 0.
  said.length = 0;
  const before = harness.zombieCount();
  const live = harness.reportTiming('the-default-path', 42);
  const after = harness.zombieCount();
  assert.equal(live, 42, 'the default path reports when the run added nothing');
  assert.ok(Number.isInteger(before) && Number.isInteger(after), 'the live count is a number: ' + before + ' -> ' + after);
  assert.ok(said.some((l) => l.startsWith('TIMING the-default-path 42ms (this run added 0 zombie')),
    'the default path reports the delta it measured, not a number handed to it: ' + JSON.stringify(said));
} finally {
  console.log = realLog;
}

console.log('PASS the harness refuses a timing from a run that left zombies behind, and reports a clean one');
console.log('  a run that added none: TIMING printed, ' + 1234 + 'ms returned');
console.log('  a run that added ' + (LIMIT + 1) + ': TIMING-VOID printed, nothing reported, error code VP_TIMING_VOID');
console.log('  the default path: counted the box, reported the delta of 0');
