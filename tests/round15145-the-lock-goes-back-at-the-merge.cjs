// GUARD-BUDGET: 180 s
// Round w13, from main and a night of queued landings: the lock goes back the moment the merge is in.
//
// The lock exists to serialize the merge. It was still held while the claim was given back, the Release was dispatched and the
// tag was pushed - several network calls - and the fleet queued behind it (15110: held 89.2 s for a merge that took a
// fraction of that). The guard drives a landing that takes the lock, merges and then does that work, and reads the order of
// the calls the landing made: the lock delete must come before the claim delete and before the tag.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-lockback-'));
const fx = fixtureRepo();
try {
  const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt');
  const gate = path.join(dir, 'gate.sh'), mod = path.join(dir, 'mod.py'), prep = path.join(dir, 'prep.sh');
  fs.writeFileSync(msg, 'Round 99585 (w13): the lock goes back at the merge\n');
  fs.writeFileSync(title, 'Round 99585 (w13): the lock goes back at the merge\n');
  fs.writeFileSync(body, 'probe\n');
  fs.writeFileSync(gate, '#!/bin/sh\nprintf "prepush-check: OK stub gate\\n"\nexit 0\n');
  fs.chmodSync(gate, 0o755);
  fs.mkdirSync(path.join(fx.dir, 'assets'), { recursive: true });
  // the round declares the landing script, which is contended: that is what makes the landing take the lock at all
  fs.writeFileSync(prep, ['#!/bin/sh', 'set -e',
    'BASE="${VP_BASE:-$(git rev-parse HEAD)}"', 'git reset --hard -q "$BASE"',
    'printf "window.PROBE_LOCKBACK = 1;\\n" > assets/probe-lockback.js',
    'printf "\\n# probe: this round declares the landing script\\n" >> scripts/land.py',
    'python3 scripts/mkpatch.py ' + mod + ' "$BASE" assets/probe-lockback.js scripts/land.py',
    'printf "base %s\\n" "$BASE"', 'printf "files assets/probe-lockback.js\\n"', 'printf "files scripts/land.py\\n"',
    'printf "patch %s\\n" ' + mod, ''].join('\n'));
  fs.chmodSync(prep, 0o755);
  fs.writeFileSync(mod, '# the prep writes this module\n');
  const out = fx.run(['--branch', 'w13/99585-lockback', '--base', fx.head, '--lane', 'w13',
    '--message-file', msg, '--title-file', title, '--body-file', body,
    '--files', 'assets/probe-lockback.js', 'scripts/land.py', '--prep', 'sh ' + prep, '--patch', mod, '--guards-subset'],
    { env: { ...fx.env, VP_GATE_CMD: gate, VP_FAST_MERGE: '1', VP_GUARDS_PER_ROUND: '1', VP_BROWSER_SAMPLE: '0' },
      timeout: 170000 });
  const said = String(out.stdout || '') + String(out.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r-lockback-said.txt'), said);
  assert.match(said, /LANDED commit=/, 'the landing has to merge for this to measure anything: ' + said.slice(-1200));
  // the landing says when it gave the lock back and when it published the tag; the order of those two lines is the claim
  const released = said.search(/held the landing lock for/);
  assert.ok(released >= 0, 'the landing must have taken and given back the lock: ' + said.slice(-900));
  const tag = said.search(/published tag/);
  const claim = said.search(/released the claim on|giving back the round number/);
  if (tag >= 0) {
    assert.ok(released < tag, 'the lock must go back before the tag is published - the Release is several network calls and no '
      + 'other lane waits on them (lock released at char ' + released + ', tag at ' + tag + '): ' + said.slice(tag - 200, tag + 120));
  }
  if (claim >= 0) {
    assert.ok(released < claim, 'and before the claim is cleared: holding the lock through the claim release is what queued the '
      + 'fleet behind one landing (lock at ' + released + ', claim at ' + claim + ')');
  }
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - the landing lock goes back as soon as the merge is in');
