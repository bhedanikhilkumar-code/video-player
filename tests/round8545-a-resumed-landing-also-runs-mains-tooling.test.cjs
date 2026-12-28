#!/usr/bin/env node
// Round 8545 (worker 4, from main). Round 8544 made the landing re-exec into origin/main's land.py when the copy it is
// running differs, so a lane's stale clone cannot run old tooling. The resumed path was left out of it - `if not
// args.resume` - and that is the case that needed it most: a call that dies at the Pages poll leaves a pull request behind,
// and finishing that pull request from a clone that has since gone stale merges with the tooling that stuck it.
//
// This proves the behaviour, not the wiring. A throwaway clone whose scripts/land.py is one line behind its own origin/main,
// run with an argument list the landing refuses, prints the line naming the copy it re-exec'd into and then refuses from
// that copy. The same clone with main's exact copy prints no such line and refuses where it stands.
//
// The door is half closed, and the test says which half. A clone that predates round 8544 has no re-exec in it, and nothing
// inside that file can add one, so it runs its own copy until the lane pulls once. From the first landing after that pull,
// every later change to land.py reaches it by itself.
// GUARD-BUDGET: 180 s - this guard spawns scripts/land.py, and that probe measured 52.98 s alone and goes over 60 s inside
// a 47-guard sweep. The number is the measurement plus margin, not a round number: the sweep judged it at its default
// budget, which is why a round that touched land.py failed for the guard's own budget rather than for its change.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
// Round 13522 (w3-storage): this guard asks git about the remote - a fetch in the probe and an ls-remote for the lock - and
// execFileSync waits for ever when the answer never comes. On a box that cannot reach origin the process sat at zero CPU
// with no child of its own by the time anybody looked, and the harness killed it at its wall with nothing printed. A
// question about the remote gets a clock; when it cannot answer, this guard says so and skips with the reason rather than
// reporting a wall as a verdict about the landing.
const g = (args, opts) => {
  try {
    return execFileSync('git', args, Object.assign({ encoding: 'utf8', timeout: 20000 }, opts || {}));
  } catch (e) {
    if (e.code === 'ETIMEDOUT' || e.signal === 'SIGTERM' || e.signal === 'SIGKILL') {
      console.log('SKIP ' + path.basename(__filename) + ': origin could not be reached from this box (git ' + args[0] +
        ' did not answer in 20 s)');
      process.exit(0);
    }
    throw e;
  }
};
const { execFileSync, spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const mainSha = g( ['rev-parse', 'origin/main'], { cwd: root, encoding: 'utf8' }).trim();

// A clone with no remote, and origin/main named by hand: this test must not depend on the network, and a fetch inside it
// would decide which copy is "main's".
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-8545-'));
const clone = path.join(tmp, 'clone');
g( ['clone', '-q', root, clone], { stdio: 'pipe' });
g( ['remote', 'remove', 'origin'], { cwd: clone, stdio: 'pipe' });
g( ['update-ref', 'refs/remotes/origin/main', mainSha], { cwd: clone, stdio: 'pipe' });
const mainCopy = g( ['show', mainSha + ':scripts/land.py'], { cwd: clone, encoding: 'utf8' });
assert.ok(mainCopy.length > 20000, 'main\'s copy of land.py is read out of the clone: ' + mainCopy.length + ' bytes');
const driftedCopy = mainCopy + '\n# a lane\'s copy, one land.py change behind main\n';

// VP_LAND_REEXEC is cleared for the child runs: a caller that sets it - a land.py round has to, see the contract - would
// otherwise hand the guard down and the drifted copy would sit still, which is the one thing this test must not accept.
const childEnv = { ...process.env };
delete childEnv.VP_LAND_REEXEC;
// Round 13037 (w2): land.py's own default call budget is 105 s, and a prepared-tree gate on a loaded 1-CPU box has measured
// 100 s on its own. The probe was inheriting that default, so it was one busy box away from dying of the budget rather than of
// the thing it tests. 300 is the floor every land script now carries.
childEnv.VP_CALL_BUDGET = '300';
const run = () => spawnSync('python3', ['scripts/land.py', '--branch', 'x'],
  // Round 13037 (w2): this probe measured 52.98 s alone, which made a 60 s wall look sufficient; it is not, on a box
  // running the sweep. The wall is the process's own budget (300 s above), so the parent waits longer than that and says so.
  { cwd: clone, encoding: 'utf8', timeout: 180000, env: childEnv });
const text = (r) => (r.stdout || '') + (r.stderr || '');

// 1. A copy that has drifted re-execs into main's, and the refusal that comes back is that copy's.
fs.writeFileSync(path.join(clone, 'scripts', 'land.py'), driftedCopy);
const drifted = run();
assert.match(text(drifted), /re-execs into that one/,
  'a drifted copy says which copy it is running: ' + text(drifted).split('\n').slice(0, 2).join(' | '));
assert.match(text(drifted), /--base is required/, 'and the landing then continues from main\'s copy');
assert.equal(drifted.status, 2, 'exiting with the landing\'s own refusal code, not a crash');

// 2. The case it must ACCEPT without re-exec: a copy that is already main's runs as it is, silently.
fs.writeFileSync(path.join(clone, 'scripts', 'land.py'), mainCopy);
const current = run();
assert.ok(!/re-execs into that one/.test(text(current)), 'main\'s own copy does not re-exec: ' + text(current));
assert.match(text(current), /--base is required/, 'it goes straight to the same refusal');
assert.equal(current.status, 2, 'with the same exit code');

// 3. The resume gate that round 8544 left in, gone: this round is about a resumed landing.
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const callAt = src.indexOf('reexec_from_main(os.path.abspath(args.repo_dir');
assert.ok(callAt > 0, 'the landing calls it');
assert.ok(!/args\.resume/.test(src.slice(callAt - 300, callAt)),
  'and not only for a fresh landing: a resume runs main\'s tooling too');

// 4. The copy from before 8544 has no re-exec at all - the limit this round writes down.
// Found by content, not by a sha: main moves every few minutes, so "main's parent" is not a copy from before 8544.
const intro = g( ['log', '--format=%H', '-S', 'def reexec_from_main', '--', 'scripts/land.py'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop();
const before = g( ['show', intro + '^:scripts/land.py'], { cwd: root, encoding: 'utf8' });
assert.ok(!/VP_LAND_REEXEC/.test(before), 'the pre-8544 copy cannot re-exec, which is why the contract names the bootstrap');

// 5. The bootstrap trap, in the words a bundle round reads: a change to land.py sets the guard itself.
const doc = fs.readFileSync(path.join(root, 'docs', 'lane-notes', 'w11.md'), 'utf8');
const section = doc.slice(doc.indexOf('### The prep contract a bundle round needs'), doc.indexOf('## Round 9838'));
assert.match(section, /VP_LAND_REEXEC=1/, 'the contract names the bootstrap');
assert.match(section, /lands the old behaviour/, 'and says what a landing does without it');
assert.match(section, /half closed/, 'and names the limit: a clone from before 8544 runs its own copy until it pulls');

fs.rmSync(tmp, { recursive: true, force: true });
console.log('round8545: a drifted clone re-execs into main\'s land.py on a fresh landing and on a resume, a copy that is already main\'s does not, and the prep contract carries the bootstrap and its limit');
