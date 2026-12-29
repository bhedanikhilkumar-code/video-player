// Round 15453 (w12): a sweep that times out a slow guard kills it with SIGTERM, and this suite used to answer that with a lie.
//
// Measured on this box before the fix: `timeout -s TERM 18` on a guard that was still booting left 8 more zombies than it
// found, every one reparented to PID 1, which never reaps - and the run that was stopped printed
// "HARNESS-FAIL ... page.evaluate: Target page, context or browser has been closed", which reads like the app failed to boot
// when nothing had failed at all. The harness had no signal handler, the wrapper between it and the sweep had none either,
// and the browser was simply abandoned.
//
// What must now be true, all three at once: the run says it was stopped by a signal, it does not call that a HARNESS-FAIL,
// and the box's zombie count does not grow. The child is a real guard, stopped at 18 s - long enough to have a browser open,
// short enough that the guard has not finished.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const zombieCount = () => {
  let z = 0;
  for (const n of fs.readdirSync('/proc')) {
    if (!/^[0-9]+$/.test(n)) continue;
    try { const st = fs.readFileSync('/proc/' + n + '/stat', 'utf8'); if (st[st.lastIndexOf(')') + 2] === 'Z') z += 1; } catch (e) {}
  }
  return z;
};

const root = path.resolve(__dirname, '..');
const before = zombieCount();
const r = spawnSync('timeout', ['-s', 'TERM', '18', process.execPath, 'tests/round13744-restore-does-not-restart-the-page.browser.cjs'],
  { cwd: root, encoding: 'utf8', timeout: 90000 });
const out = (r.stdout || '') + (r.stderr || '');
const after = zombieCount();

assert.match(out, /stopping the run and closing its browser/, 'the run says it is stopping on a signal: ' + JSON.stringify(out.slice(-400)));
assert.match(out, /not judged - the run was stopped by a signal/, 'and it says the run is not judged');
assert.equal(/HARNESS-FAIL/.test(out), false, 'a signal is not a harness failure: ' + JSON.stringify(out.slice(-400)));
assert.ok(after - before <= 2, 'the box does not grow a zombie pile when a run is stopped: before ' + before + ', after ' + after);
console.log('PASS a run stopped by SIGTERM closes its browser, says so, is not judged, and leaves no pile: zombies ' + before + ' -> ' + after);
