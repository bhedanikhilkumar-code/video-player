// GUARD-BUDGET: 120 s
// Round w13, from main and today's audit: the LANDED line carries the version the MERGE carries, not the round's claim.
//
// 14961's line said v123.2 while its merge carried 123.5.0, and 14972's said v124.4 while its merge carried 124.2.0. A lane
// copies that line into its report, so the claim became the record and the audit found it hours later. The guard lands a round
// and asks what the line says: version=, and the number the merge carries.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-landedversion-'));
const fx = fixtureRepo();
try {
  const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt');
  const gate = path.join(dir, 'gate.sh');
  fs.writeFileSync(msg, 'Round 99576 (w13): the landed line carries the merge version\n');
  fs.writeFileSync(title, 'Round 99576 (w13): the landed line carries the merge version\n');
  fs.writeFileSync(body, 'probe\n');
  fs.writeFileSync(gate, '#!/bin/sh\nprintf "prepunch: OK stub\\nprepush-check: OK stub gate\\n"\nexit 0\n');
  fs.chmodSync(gate, 0o755);
  fs.writeFileSync(path.join(fx.dir, 'assets', 'probe-landed.js'), 'window.LANDED_VERSION = 0;\n');
  fs.writeFileSync(path.join(fx.dir, 'tests', 'probe-landed.test.cjs'), 'console.log("probe ok");\n');
  const mod = path.join(dir, 'mod.py'), prep = path.join(dir, 'prep.sh');
  fs.writeFileSync(prep, ['#!/bin/sh', 'set -e',
    'BASE="${VP_BASE:-$(git rev-parse HEAD)}"', 'git reset --hard -q "$BASE"',
    'printf "window.LANDED_VERSION = 1;\\n" > assets/probe-landed.js',
    'printf "console.log(1);\\n" > tests/probe-landed.test.cjs',
    'python3 scripts/mkpatch.py ' + mod + ' "$BASE" assets/probe-landed.js tests/probe-landed.test.cjs',
    'printf "base %s\\n" "$BASE"',
    'printf "files assets/probe-landed.js\\n"',
    'printf "files tests/probe-landed.test.cjs\\n"',
    'printf "patch %s\\n" ' + mod, ''].join('\n'));
  fs.chmodSync(prep, 0o755);
  const out = fx.run(['--branch', 'w13/99576-landed', '--base', fx.head, '--lane', 'w13',
    '--message-file', msg, '--title-file', title, '--body-file', body,
    '--files', 'assets/probe-landed.js', 'tests/probe-landed.test.cjs', '--prep', 'sh ' + prep,
    '--test', 'tests/probe-landed.test.cjs', '--guards-subset'],
    { env: { ...fx.env, VP_GATE_CMD: gate, VP_GUARDS_PER_ROUND: '1', VP_BROWSER_SAMPLE: '0' }, timeout: 110000 });
  const said = String(out.stdout || '') + String(out.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r-landedversion-said.txt'), said);
  const m = /LANDED commit=(\S+) merge=(\S+) version=(\S+)/.exec(said);
  assert.ok(m, 'the LANDED line a lane copies must carry the version the merge carries: ' + said.slice(-1200));
  assert.equal(m[3], '44.5.0',
    'and it must be the MERGE\'s version, read from the merge - the stand-in says the merge carries 44.5.0: ' + m[0]);
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - the LANDED line carries the version the merge carries');
