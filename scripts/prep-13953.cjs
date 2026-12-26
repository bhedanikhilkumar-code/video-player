// Round 13953 (queue lane): a fourth download waits in line instead of being refused. Server-only; no bundle moves.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/dlwait';
const root = path.resolve(process.argv[2] || '.');

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13953.cjs'));
fs.copyFileSync(path.join(HERE, 'guard_test.py'), path.join(root, 'tests', 'round13953-a-fourth-download-waits-its-turn_test.py'));
fs.copyFileSync(path.join(HERE, 'guard13953.test.cjs'), path.join(root, 'tests', 'round13953-a-fourth-download-waits-its-turn.test.cjs'));

const appPath = path.join(root, 'server', 'app.py');
let s = fs.readFileSync(appPath, 'utf8');

const MARK = '# Round 13953 (queue lane): the slot is taken here';
const OLD_REFUSE =
'            if sum(1 for v in TASKS.values() if v["status"] in ("queued", "running")) >= MAX_TASKS:\n' +
'                raise Bad("busy", "Server is busy, try again shortly.")\n' +
"            if not JOBS.acquire(blocking=False): raise Bad('busy', 'Server is busy, try again shortly.')\n";
const NEW_REFUSE =
'            # Round 13953 (queue lane): a fourth download was refused with "Server is busy, try again shortly." while three\n' +
'            # ran, which is the moment a batch needs the line most. The task is created here and its own thread takes a slot\n' +
'            # when one frees, so the only refusal left is the retained list, which is a real limit on the host.\n';
const OLD_START = "        with LOCK: TASKS.pop(t['id'], None)\n        JOBS.release()\n";
const NEW_START = "        with LOCK: TASKS.pop(t['id'], None)\n";
const OLD_RUN = 'def run(t, fn, p):\n    try:\n        t["status"] = "running"\n';
const NEW_RUN =
'def run(t, fn, p):\n' +
'    # Round 13953 (queue lane): the slot is taken here, in the task\'s own thread, so a request that arrives while the\n' +
'    # server is full waits its turn instead of being turned away. The route no longer reserves a slot.\n' +
'    JOBS.acquire()\n' +
'    try:\n' +
'        t["status"] = "running"\n';
const STATUS_OUT_PREFIX = '    out = {k: t.get(k) for k in (';
const STATUS_ADDED =
'    if t.get("status") == "queued":\n' +
'        # Round 13953 (queue lane): a queued task says how many are queued ahead of it, so the app can say what the wait is.\n' +
'        mine = created_at(t)\n' +
'        out["ahead"] = sum(1 for k, v in TASKS.items()\n' +
'                           if k != tid and v.get("status") == "queued" and mine is not None\n' +
'                           and created_at(v) is not None and created_at(v) < mine)\n';

if (s.indexOf(MARK) >= 0) {
  console.log('prep: a fourth download already waits its turn');
} else {
  for (const [old, label] of [[OLD_REFUSE, 'the busy refusal'], [OLD_START, 'the thread-start failure path'],
                              [OLD_RUN, 'run()']]) {
    if (s.indexOf(old) < 0) throw new Error(label + ' was not found in server/app.py');
  }
  s = s.replace(OLD_REFUSE, NEW_REFUSE).replace(OLD_START, NEW_START).replace(OLD_RUN, NEW_RUN);
  {
    const lines = s.split('\n');
    const defAt = lines.findIndex(function (l) { return l === 'def status(tid):'; });
    if (defAt < 0) throw new Error('status() was not found in server/app.py');
    let outAt = -1;
    for (let i = defAt; i < Math.min(defAt + 12, lines.length); i++) {
      if (lines[i].indexOf(STATUS_OUT_PREFIX) === 0) { outAt = i; break; }
    }
    if (outAt < 0) throw new Error('the task status tuple was not found in status()');
    lines.splice(outAt + 1, 0, STATUS_ADDED.replace(/\n$/, ''));
    s = lines.join('\n');
  }
  fs.writeFileSync(appPath, s);
  execFileSync('python3', ['-c', 'import ast,sys; ast.parse(open(sys.argv[1]).read())', appPath], { cwd: root, stdio: 'inherit' });
  console.log('prep: a fourth download waits its turn');
}

// The security test pre-acquired a slot to stand in for the route; run() owns the slot now, so it acquires none.
{
  const p = path.join(root, 'tests', 'security_api_test.py');
  let t = fs.readFileSync(p, 'utf8');
  const old = "    def test_task_error_is_generic_and_slot_is_released(self):\n        b.JOBS.acquire()\n";
  const neu = "    def test_task_error_is_generic_and_slot_is_released(self):\n";
  if (t.indexOf(old) >= 0) {
    fs.writeFileSync(p, t.replace(old, neu));
    console.log('prep: the slot test no longer pre-acquires the slot run() owns');
  } else if (t.indexOf(neu) < 0) {
    throw new Error('the slot test does not have the shape this round changes');
  }
}

const NOTE_TITLE = '## Round 13953 - a fourth download waits its turn instead of being refused';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'downloader.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'The free server runs three tasks at once and answered the fourth request with "Server is busy, try again shortly." That\n' +
'fourth request is the one a batch makes a second after its third, so the line was refused exactly when it was needed.\n\n' +
'Measured before: three tasks held running, the fourth POST /tasks answered 400 with that sentence, and nothing was queued.\n' +
'Now the task is created and its own thread takes a slot when one frees; the only refusal left is the retained list, which\n' +
'is a real limit on the host rather than a moment of load. A queued task answers /tasks/<id> with its status and `ahead`,\n' +
'the number of downloads queued before it, so the app can say what the wait is.\n\n' +
'The security test that pre-acquired a slot to stand in for the route now lets run() own it, which is the stronger claim:\n' +
'a task that fails still gives its slot back.\n\n' +
'Guard: `tests/round13953-a-fourth-download-waits-its-turn.test.cjs` (python, because the server is python).\n';
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE);
    console.log('prep: appended the round\'s section to docs/lane-notes/downloader.md');
  }
  const idx = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idx, 'utf8');
  const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
  const m = t.match(/\| \[downloader\.md\]\(lane-notes\/downloader\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the downloader row was not found in the lane-notes index');
  if (Number(m[1]) !== sections) {
    t = t.replace(m[0], '| [downloader.md](lane-notes/downloader.md) | ' + sections + ' |');
    fs.writeFileSync(idx, t);
    console.log('prep: the downloader row now says ' + sections);
  }
  let t2 = fs.readFileSync(idx, 'utf8');
  const rows = t2.match(/^\| \[[^\]]+\]\(lane-notes\/[^)]+\) \| (\d+) \|/gm) || [];
  const sum = rows.reduce(function (a, r) { return a + Number(/(\d+) \|$/.exec(r)[1]); }, 0);
  const tm = t2.match(/The rows above sum to (\d+) sections/);
  if (!tm) throw new Error('the lane-notes index carries no total sentence');
  if (Number(tm[1]) !== sum) {
    t2 = t2.replace(tm[0], 'The rows above sum to ' + sum + ' sections');
    fs.writeFileSync(idx, t2);
    console.log('prep: the index total now says ' + sum);
  }
}

{
  const pkgPath = path.join(root, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const basePkg = JSON.parse(execFileSync('git', ['show', 'HEAD:package.json'], { cwd: root, encoding: 'utf8' }));
  const step = (v) => { const p = v.split('.').map(Number); return p[1] + 1 > 9 ? (p[0] + 1) + '.0.0' : p[0] + '.' + (p[1] + 1) + '.0'; };
  const already = pkg.version !== basePkg.version && pkg.version === step(basePkg.version);
  if (!already) {
    const bumped = step(basePkg.version);
    fs.writeFileSync(pkgPath, fs.readFileSync(pkgPath, 'utf8').replace('"version": "' + pkg.version + '"', '"version": "' + bumped + '"'));
    console.log('prep: package.json version ' + pkg.version + ' -> ' + bumped);
  }
}

const FILES = ['server/app.py', 'package.json', 'rounds/NUMBERS.md', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md',
  'scripts/prep-13953.cjs', 'tests/round13953-a-fourth-download-waits-its-turn_test.py',
  'tests/round13953-a-fourth-download-waits-its-turn.test.cjs', 'tests/security_api_test.py'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13953.py', head].concat(FILES), { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('delete ');
console.log('patch scripts/patch-13953.py');
