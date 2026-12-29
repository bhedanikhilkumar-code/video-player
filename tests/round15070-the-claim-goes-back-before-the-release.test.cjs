// GUARD-BUDGET: 150 s
// Round w13, from main and w2's 15058: the round's claim goes back before the release, not after it.
//
// The claim release sat after maybe_publish_release, which makes several network calls - a tag object, its ref, the workflow
// dispatch - and a call that dies in that window leaves the claim on the remote. w2's 15058 left its ref behind for the second
// time tonight. A claim that outlives its round is a number no other lane can use.
//
// The guard lands a round and reads the calls the landing made: the claim's DELETE must come before the tag's POST.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-claimorder-'));
const fx = fixtureRepo();
try {
  const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt');
  const gate = path.join(dir, 'gate.sh'), mod = path.join(dir, 'mod.py'), prep = path.join(dir, 'prep.sh');
  fs.writeFileSync(msg, 'Round 99581 (w13): the claim goes back before the release\n');
  fs.writeFileSync(title, 'Round 99581 (w13): the claim goes back before the release\n');
  fs.writeFileSync(body, 'probe\n');
  fs.writeFileSync(gate, '#!/bin/sh\nprintf "prepush-check: OK stub gate\\n"\nexit 0\n');
  fs.chmodSync(gate, 0o755);
  fs.mkdirSync(path.join(fx.dir, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(fx.dir, 'assets', 'probe-claim.js'), 'window.PROBE_CLAIM = 0;\n');
  fs.writeFileSync(path.join(fx.dir, 'tests', 'probe-claim.test.cjs'), 'console.log("probe ok");\n');
  fs.writeFileSync(prep, ['#!/bin/sh', 'set -e',
    'BASE="${VP_BASE:-$(git rev-parse HEAD)}"', 'git reset --hard -q "$BASE"',
    'printf "window.PROBE_CLAIM = 1;\\n" > assets/probe-claim.js',
    'python3 scripts/mkpatch.py ' + mod + ' "$BASE" assets/probe-claim.js tests/probe-claim.test.cjs package.json',
    'printf "base %s\\n" "$BASE"', 'printf "files assets/probe-claim.js\\n"',
    'printf "files tests/probe-claim.test.cjs\\n"', 'printf "files package.json\\n"',
    'printf "patch %s\\n" ' + mod, ''].join('\n'));
  fs.chmodSync(prep, 0o755);
  const out = fx.run(['--branch', 'w13/99581-claim', '--base', fx.head, '--lane', 'w13',
    '--message-file', msg, '--title-file', title, '--body-file', body,
    '--files', 'assets/probe-claim.js', 'tests/probe-claim.test.cjs', 'package.json',
    '--prep', 'sh ' + prep, '--test', 'tests/probe-claim.test.cjs', '--guards-subset'],
    { env: { ...fx.env, VP_GATE_CMD: gate, VP_GUARDS_PER_ROUND: '1', VP_BROWSER_SAMPLE: '0' }, timeout: 140000 });
  const said = String(out.stdout || '') + String(out.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r-claimorder-said.txt'), said);
  const calls = fx.calls();
  const claimDelete = calls.findIndex((c) => c.method === 'DELETE' && /\/git\/refs\/claims\//.test(c.path));
  const tagPost = calls.findIndex((c) => c.method === 'POST' && /\/git\/tags$/.test(c.path));
  assert.ok(claimDelete >= 0, 'the landing must give its claim back: ' + said.slice(-900));
  assert.ok(tagPost >= 0, 'and it must publish its tag: ' + said.slice(-900));
  assert.ok(claimDelete < tagPost,
    'the claim must go back BEFORE the release - the release is several network calls, and a call that dies in that window '
    + 'leaves the claim on the remote, which is w2\'s 15058 for the second time tonight. Claim delete at call '
    + claimDelete + ', tag post at ' + tagPost + ': ' + said.slice(-700));
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - the claim goes back before the release');
