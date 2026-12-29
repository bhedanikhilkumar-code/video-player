// GUARD-BUDGET: 120 s
// Round w13, from main and a night of lock aborts: a landing that gives up on the lock requeues itself.
//
// The lock is held for about thirty seconds by whoever is landing. A lane that reached it at the wrong moment waited, then
// aborted with "another lane holds the landing lock" and had to run the whole cycle again - prep, tests, gate, wait. Three of
// this lane's rounds lost that way tonight. The round was never wrong; only the moment was.
//
// The guard holds the lock with a stub and gives the landing no time to wait, then asks what it does: it must start itself
// again (written to a file in this run) rather than hand the lane back a whole cycle.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-requeue-'));
const fx = fixtureRepo();
try {
  const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt');
  const gate = path.join(dir, 'gate.sh'), dry = path.join(dir, 'requeued.txt');
  fs.writeFileSync(msg, 'Round 99574 (w13): a landing that gives up on the lock requeues itself\n');
  fs.writeFileSync(title, 'Round 99574 (w13): a landing that gives up on the lock requeues itself\n');
  fs.writeFileSync(body, 'probe\n');
  fs.writeFileSync(gate, '#!/bin/sh\nprintf "prepush-check: OK stub gate\\n"\nexit 0\n');
  fs.chmodSync(gate, 0o755);
  const mod = path.join(dir, 'mod.py'), prep = path.join(dir, 'prep.sh');
  fs.writeFileSync(prep, ['#!/bin/sh', 'set -e',
    'BASE="${VP_BASE:-$(git rev-parse HEAD)}"', 'git reset --hard -q "$BASE"',
    'printf "window.REQUEUE = 1;\\n" > assets/probe-requeue.js',
    // scripts/land.py is a contended path (CONTENDED in land.py), so a round that writes it takes the landing lock -
    // the only way this guard gets a landing to wait for it at all
    'printf "\\n# probe: this round declares the landing script\\n" >> scripts/land.py',
    'python3 scripts/mkpatch.py ' + mod + ' "$BASE" assets/probe-requeue.js package.json scripts/land.py',
    'printf "base %s\\n" "$BASE"', 'printf "files assets/probe-requeue.js\\n"', 'printf "files package.json\\n"', 'printf "files scripts/land.py\\n"',
    'printf "patch %s\\n" ' + mod, ''].join('\n'));
  fs.chmodSync(prep, 0o755);
  // the landing checks the module exists before it runs the prep, which is what writes it
  fs.writeFileSync(mod, '# the prep writes this module\n');
  const out = fx.run(['--branch', 'w13/99574-requeue', '--base', fx.head, '--lane', 'w13',
    '--message-file', msg, '--title-file', title, '--body-file', body,
    '--files', 'assets/probe-requeue.js', 'package.json', 'scripts/land.py', '--prep', 'sh ' + prep, '--patch', mod],
    { env: { ...fx.env, VP_GATE_CMD: gate, VP_LAND_API_STUB_LOCK: 'another-lane', VP_LOCK_WAIT: '2', VP_FAST_MERGE: '1',
      VP_REQUEUE_DRY: dry, VP_GUARDS_PER_ROUND: '1' }, timeout: 110000 });
  const said = String(out.stdout || '') + String(out.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r-requeue-said.txt'), said);
  assert.match(said, /requeued as a new process/,
    'a landing that gives up on the lock must start itself again rather than hand the lane back a whole cycle: '
    + said.slice(-1200));
  assert.ok(fs.existsSync(dry), 'the requeue must carry the same command: nothing was written to ' + dry);
  const cmd = fs.readFileSync(dry, 'utf8');
  assert.match(cmd, /--branch/,
    'the requeued command must be this landing, not a bare script: ' + cmd);
  assert.doesNotMatch(said, /ABORT: another lane holds the landing lock/,
    'and it must not end with the abort a lane then has to re-run by hand: ' + said.slice(-800));
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - a landing that gives up on the lock requeues itself');
