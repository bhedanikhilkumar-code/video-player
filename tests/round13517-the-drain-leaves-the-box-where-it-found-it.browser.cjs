// Round 13517 (w4): the drain in the subreaper waits for the children to be gone, and this measures the box itself.
//
// The guard this replaces measured the delta the harness printed, which is taken before chromium's orphans have necessarily
// died - so a run could report 0 added and still add a zombie a second later. This one counts the box before the run and
// again after the wrapper has exited and drained, which is the only moment at which "nothing was left behind" means anything.
// Two cases: a deliberate orphan that outlives its parent, which is deterministic and costs no browser, and a real browser run.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const HARNESS = path.join(__dirname, 'round538-harness.cjs');
const WRAPPER = path.join(__dirname, '..', 'scripts', 'run-under-subreaper.py');
const root = path.resolve(__dirname, '..');
const tmp = '/tmp/vp-drain-' + process.pid;
fs.mkdirSync(tmp, { recursive: true });

function zombieCount() {
  let z = 0;
  for (const n of fs.readdirSync('/proc')) {
    if (!/^[0-9]+$/.test(n)) continue;
    try {
      const st = fs.readFileSync('/proc/' + n + '/stat', 'utf8');
      if (st.slice(st.lastIndexOf(')') + 2)[0] === 'Z') z += 1;
    } catch (e) { /* gone between readdir and read */ }
  }
  return z;
}

// An orphan that outlives its parent: the shell starts a sleep and exits, so the sleep reparents to PID 1 and, when it dies,
// becomes a zombie nobody reaps. That is the shape of every browser's teardown on this box, without a browser.
function orphanFixture(name, seconds) {
  const file = path.join(tmp, name);
  fs.writeFileSync(file, "require(" + JSON.stringify(HARNESS) + ");\n"
    + "const { spawn } = require('node:child_process');\n"
    + "spawn('sleep', ['" + seconds + "'], { detached: true, stdio: 'ignore' }).unref();\n"
    + "console.log('ORPHAN-SPAWNED');\n");
  return file;
}

function runWrapped(file) {
  return spawnSync('python3', [WRAPPER, process.execPath, file], {
    cwd: root, encoding: 'utf8', timeout: 120000,
    env: Object.assign({}, process.env, { VP_TEST_ROOT: root, VP_SUBREAPER: '1', VP_SUBREAPER_REPORT: '1' }),
  });
}

const rows = [];
try {
  // 1. The deterministic case: one orphan, and the box must be where it was after the wrapper exits.
  const orphan = orphanFixture('leaves-an-orphan.cjs', 3);
  const before = zombieCount();
  const wrapped = runWrapped(orphan);
  assert.equal(wrapped.status, 0, 'the wrapped run finished: ' + wrapped.status + ' ' + wrapped.stderr);
  assert.ok(/ORPHAN-SPAWNED/.test(wrapped.stdout), 'the fixture ran and left an orphan behind');
  const after = zombieCount();
  assert.equal(after, before,
    'the box has the same zombie count after the wrapper exits as before the run (' + before + ' -> ' + after
    + '). This counts /proc itself, not the harness line, because a delta printed mid-run can read 0 before the orphans die.');
  assert.ok(/reaped here/.test(wrapped.stderr), 'and the wrapper says what it reaped: ' + JSON.stringify(wrapped.stderr.trim()));

  // 2. The real case: a browser boot and close, the same shape that was adding 6 to 8.
  const browser = path.join(tmp, 'boots.cjs');
  fs.writeFileSync(browser, "require(" + JSON.stringify(HARNESS) + ")(async ({ p }) => { await p.evaluate(() => document.title); });\n");
  const beforeBrowser = zombieCount();
  const booted = runWrapped(browser);
  assert.equal(booted.status, 0, 'the browser run finished: ' + booted.status + ' ' + booted.stderr.slice(0, 300));
  const afterBrowser = zombieCount();
  assert.equal(afterBrowser, beforeBrowser,
    'a browser boot and close leaves the box where it found it (' + beforeBrowser + ' -> ' + afterBrowser + ')');
  rows.push('an orphan on purpose: ' + before + ' -> ' + after + ' zombie(s)');
  rows.push('a browser boot and close: ' + beforeBrowser + ' -> ' + afterBrowser + ' zombie(s)');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('PASS the drain leaves the box where it found it, measured after the wrapper exits');
for (const row of rows) console.log('  ' + row);
