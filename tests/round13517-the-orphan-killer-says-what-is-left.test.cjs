// Round 13517 (w4): the orphan killer has to say what is left, not what it did.
//
// It printed "killed 319, remaining 319" on this box and both numbers were the table: 319 chrome processes, every one a zombie,
// so no signal could remove any of them, and the count was set to len(targets) whatever happened. A zombie's parent is 1, which
// never reaps it, so the honest line names the zombies it cannot touch instead of folding them into a success count.
//
// This drives the script the way land.py does - python3 scripts/clean-orphan-chrome.py - and checks both halves: a live orphan
// is really killed and really counted, and the zombies are reported as a number of things left, not as a number of kills.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const SCRIPT = path.join(root, 'scripts', 'clean-orphan-chrome.py');
const tmp = '/tmp/vp-killer-' + process.pid;
fs.mkdirSync(tmp, { recursive: true });

// The script matches on comm, so the stand-in is a copy of /bin/sleep named exactly chrome.
const standin = path.join(tmp, 'chrome');
fs.copyFileSync('/bin/sleep', standin);
fs.chmodSync(standin, 0o755);

function zombieChrome() {
  let z = 0;
  for (const n of fs.readdirSync('/proc')) {
    if (!/^[0-9]+$/.test(n)) continue;
    try {
      const comm = fs.readFileSync('/proc/' + n + '/comm', 'utf8').trim();
      if (!/^(chrome|chrome-headless-shell|chromium|chromium-browser)$/.test(comm)) continue;
      const st = fs.readFileSync('/proc/' + n + '/stat', 'utf8');
      if (st.slice(st.lastIndexOf(')') + 2)[0] === 'Z') z += 1;
    } catch (e) { /* gone between readdir and read */ }
  }
  return z;
}

// A live orphan: a shell starts it and exits, so its parent is 1, exactly the shape the script targets.
function liveOrphan() {
  spawnSync('bash', ['-c', 'setsid ' + standin + ' 90 >/dev/null 2>&1 </dev/null & echo started'], { encoding: 'utf8' });
  for (let i = 0; i < 100; i += 1) {
    const found = fs.readdirSync('/proc').filter((n) => {
      if (!/^[0-9]+$/.test(n)) return false;
      try {
        if (fs.readFileSync('/proc/' + n + '/comm', 'utf8').trim() !== 'chrome') return false;
        const st = fs.readFileSync('/proc/' + n + '/stat', 'utf8');
        const rest = st.slice(st.lastIndexOf(')') + 2).split(' ');
        return rest[0] !== 'Z' && Number(rest[1]) === 1;
      } catch (e) { return false; }
    });
    if (found.length) return Number(found[0]);
    spawnSync('sleep', ['0.05']);
  }
  return 0;
}

function clean(dry) {
  const args = [SCRIPT].concat(dry ? ['--dry-run'] : []);
  const r = spawnSync('python3', args, { cwd: root, encoding: 'utf8', timeout: 30000 });
  return { status: r.status, out: (r.stdout || '').trim().split('\n').pop() || '', err: (r.stderr || '').slice(0, 200) };
}

const rows = [];
try {
  // 1. It ACCEPTS a live orphan, kills it, and counts it.
  const pid = liveOrphan();
  assert.ok(pid > 0, 'a live orphan is running with parent 1: ' + pid);
  const ran = clean(false);
  assert.equal(ran.status, 0, 'the script ran: ' + ran.status + ' ' + ran.err);
  // Three outcomes on this box, and the line has to keep them apart: a killed orphan either leaves the table or stays in it as
  // a zombie its parent never collects, and only a process still in state R or S was not killed. Either of the first two is a
  // kill; reading the /proc entry as "still there" is the mistake this round exists to stop.
  let state = 'gone';
  try {
    const st = fs.readFileSync('/proc/' + pid + '/stat', 'utf8');
    state = st.slice(st.lastIndexOf(')') + 2)[0] === 'Z' ? 'zombie' : 'running';
  } catch (e) { state = 'gone'; }
  assert.notEqual(state, 'running', 'the live orphan is no longer running: ' + pid + ' is ' + state);
  assert.ok(/killed [1-9]\d* of [1-9]\d* live target\(s\)/.test(ran.out), 'it says what it killed of what it tried: ' + ran.out);
  assert.ok(/\d+ gone, \d+ now zombie\(s\)/.test(ran.out), 'and which of the two it was: ' + ran.out);
  rows.push('a live orphan: ' + ran.out);

  // 2. It names the zombies as things left, and that number is the box's own, not a target count.
  const zBefore = zombieChrome();
  const again = clean(false);
  const zAfter = zombieChrome();
  const m = /(\d+) zombie\(s\) already on the box/.exec(again.out);
  assert.ok(m, 'the line names the zombies already on the box, which no signal can remove: ' + again.out);
  const named = Number(m[1]);
  assert.ok(named >= zBefore && named <= zAfter,
    'the zombie count it names is the box\'s own (' + zBefore + ' before, ' + named + ' named, ' + zAfter + ' after): ' + again.out);
  rows.push('the zombies: ' + again.out);

  // 3. The dry run says the same shape without doing anything.
  const dry = clean(true);
  assert.ok(/would kill \d+ live target\(s\)/.test(dry.out), 'the dry run says what it would do: ' + dry.out);
  assert.ok(/zombie/.test(dry.out), 'and what it could not do: ' + dry.out);
  rows.push('a dry run: ' + dry.out);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('PASS the orphan killer counts what it killed and names what is left');
for (const row of rows) console.log('  ' + row);
