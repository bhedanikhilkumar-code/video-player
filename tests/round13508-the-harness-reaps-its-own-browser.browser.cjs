// Round 13508 (w4): the harness reaps its own browser instead of leaving it to PID 1.
//
// Found while chasing a flaky guard: 476 zombie processes on this box, 334 of them chrome, every one reparented to PID 1,
// which does not reap them. Nothing on the box can clear them, and a box that fills its PID table stops every lane at once,
// so the fix that matters is that the pile stops growing: a run that leaves a chrome behind must not leave it there.
//
// The harness already closes the browser in a finally; this proves the reaper that finally now calls. It drives the real
// function the harness exports, counts live chrome on the box before and after, and asserts the scope, which is the part that
// could hurt another lane: a process one level below us - a grandchild, the position another lane's browser would be in under
// a different parent - is NOT killed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { spawn } = require('node:child_process');

const harness = require('./round538-harness.cjs');
assert.equal(typeof harness.reapOwnChildren, 'function', 'the harness exposes the reaper its finally calls');
assert.equal(typeof harness.liveChromeCount, 'function', 'the harness can count live chrome on the box');

function running(pid) {
  try {
    const st = fs.readFileSync('/proc/' + pid + '/stat', 'utf8');
    return st.slice(st.lastIndexOf(')') + 2)[0] !== 'Z';
  } catch (e) { return false; }
}
function sleepMs(ms) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }
function waitFor(fn, ms) {
  const until = Date.now() + ms;
  while (Date.now() < until) { if (fn()) return true; sleepMs(20); }
  return fn();
}

// The stand-in is a real process with chrome in its name, so the box's own chrome count sees it exactly as it would see a
// browser a guard forgot to close.
const standin = '/tmp/vp-chrome-standin-' + process.pid;
fs.copyFileSync('/bin/sleep', standin);
fs.chmodSync(standin, 0o755);

const rows = [];
const baseline = harness.liveChromeCount();

try {
  // 1. A child of ours that is still running when the run ends: the case the finally has to catch.
  const mine = spawn(standin, ['60'], { stdio: 'ignore' });
  assert.equal(waitFor(() => harness.liveChromeCount() === baseline + 1, 2000), true,
    'the stand-in chrome is running before the reap: ' + baseline + ' -> ' + harness.liveChromeCount());
  const killed = harness.reapOwnChildren();
  assert.ok(killed >= 1, 'the reap reported the child it killed (killed=' + killed + ')');
  assert.equal(waitFor(() => !running(mine.pid), 2000), true, 'the child this run left behind is not running');
  assert.equal(waitFor(() => harness.liveChromeCount() === baseline, 2000), true,
    'no live chrome is left behind: ' + baseline + ' before, ' + harness.liveChromeCount() + ' after');
  rows.push('a chrome this run left behind: ' + (baseline + 1) + ' before the reap, ' + harness.liveChromeCount() + ' after');

  // 2. The scope. A process one level below us is not our child and must survive - that is the difference between reaping
  //    our own browser and killing a box. The helper reports its own child's pid through a file: a blocking wait cannot
  //    drain a pipe.
  const pidFile = '/tmp/reaper-guard-' + process.pid + '.pid';
  try { fs.unlinkSync(pidFile); } catch (e) { /* first run */ }
  const helper = spawn('bash', ['-c', standin + ' 62 & echo $! > ' + pidFile + '; wait'], { stdio: 'ignore' });
  let grandchild = 0;
  assert.equal(waitFor(() => {
    try { grandchild = Number(fs.readFileSync(pidFile, 'utf8').trim()) || 0; } catch (e) { grandchild = 0; }
    return grandchild > 0 && harness.liveChromeCount() === baseline + 1;
  }, 5000), true, 'the grandchild chrome is running before the reap: ' + grandchild);
  harness.reapOwnChildren();
  sleepMs(200);
  assert.equal(running(grandchild), true, 'a process one level down is not ours to kill: ' + grandchild);
  assert.equal(harness.liveChromeCount(), baseline + 1, 'and the box still shows it: ' + harness.liveChromeCount());
  rows.push('a chrome one level down: left alone (pid ' + grandchild + ')');
  // Kill the grandchild first and let its own parent collect it: killing both at once is what leaves a zombie behind, which
  // is the pile this whole round is about, and this guard must not add to it while measuring it.
  try { process.kill(grandchild, 'SIGKILL'); } catch (e) { /* gone already */ }
  assert.equal(waitFor(() => harness.liveChromeCount() === baseline, 3000), true,
    'the box is back to where it started: ' + harness.liveChromeCount());
  try { helper.kill('SIGKILL'); } catch (e) { /* gone already */ }
} finally {
  try { fs.unlinkSync(standin); } catch (e) { /* gone */ }
  try { fs.unlinkSync('/tmp/reaper-guard-' + process.pid + '.pid'); } catch (e) { /* gone */ }
}

console.log('PASS the harness reaps the chrome this run left behind and nothing else');
for (const row of rows) console.log('  ' + row);
