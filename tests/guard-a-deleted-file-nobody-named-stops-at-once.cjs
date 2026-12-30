// GUARD-BUDGET: 90 s
// Round 153xx (w13), from main and w19's ten aborts: a file the tree deletes and the round never names stops before the gate.
//
// A prep that deletes a file the round does not name leaves the gate to discover it as an unauthored removal, and the gate audits
// every removed line one at a time - 78,839 lines of a 12 MB bundle, 116+ s, then a refusal. The deletion is one
// `git diff --name-status`, so it can be refused before the gate with the same cure in the sentence.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-straydel-'));
const fx = fixtureRepo();
const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt');
const gate = path.join(dir, 'gate.sh'), mod = path.join(dir, 'mod.py'), prep = path.join(dir, 'prep.sh');
fs.writeFileSync(msg, 'Round 99599 (w13): a prep deletes a file the round never names\n');
fs.writeFileSync(title, 'Round 99599 (w13): a prep deletes a file the round never names\n');
fs.writeFileSync(body, 'probe\n');
// a gate that records that it ran, so the assertion can tell a pre-gate refusal from the gate's own
const gateLog = path.join(dir, 'gate-ran.txt');
fs.writeFileSync(gate, '#!/bin/sh\nprintf "ran\\n" >> ' + gateLog + '\nprintf "prepush-check: OK stub gate\\n"\nexit 0\n');
fs.chmodSync(gate, 0o755);
// a tracked file big enough that a line-by-line audit is visibly not instant, and small enough for a fixture
const victim = 'README-probe-stray.md';
fs.writeFileSync(path.join(fx.dir, victim), ('a line the round never names\n').repeat(4000));
const git = require('node:child_process').execFileSync;
git('git', ['add', victim], { cwd: fx.dir });
git('git', ['commit', '-q', '-m', 'a file the next round will delete'], { cwd: fx.dir });
const base = git('git', ['rev-parse', 'HEAD'], { cwd: fx.dir, encoding: 'utf8' }).trim();
fs.writeFileSync(prep, ['#!/bin/sh', 'set -e',
  'BASE="${VP_BASE:-$(git rev-parse HEAD)}"', 'git reset --hard -q "$BASE"',
  'rm -f ' + victim,
  'printf "window.PROBE_STRAY = 1;\n" > assets-probe-stray.js',
  'python3 scripts/mkpatch.py ' + mod + ' "$BASE" assets-probe-stray.js',
  'printf "base %s\n" "$BASE"', 'printf "files assets-probe-stray.js\n"', 'printf "patch %s\n" ' + mod, ''].join('\n'));
fs.chmodSync(prep, 0o755);
fs.writeFileSync(mod, '# the prep writes this module\n');
const out = fx.run(['--branch', 'w13/99599-stray', '--base', base, '--lane', 'w13',
  '--message-file', msg, '--title-file', title, '--body-file', body,
  '--files', 'assets-probe-stray.js', '--prep', 'sh ' + prep, '--patch', mod, '--guards-subset', '--tooling'],
  { env: { ...fx.env, VP_GATE_CMD: gate, VP_GUARDS_PER_ROUND: '1', VP_BROWSER_SAMPLE: '0',
    VP_LAND_API_STUB_MAIN: base }, timeout: 85000 });
const said = String(out.stdout || '') + String(out.stderr || '');
fs.writeFileSync(path.join(os.tmpdir(), 'r-straydel.txt'), said);
const gateRan = fs.existsSync(gateLog);
try { fx.cleanup(); } catch (e) { /* already gone */ }

assert.match(said, /does not declare the deletion of/,
  'the refusal must name the deletion nobody declared: ' + said.slice(-1400));
assert.match(said, /WHOLEFILE_n/, 'and carry the cure in the sentence: ' + said.slice(-1400));
assert.equal(gateRan, false,
  'and it must land before the gate runs: the whole cost is the gate auditing every removed line, so a refusal after the gate '
  + 'has run has already paid it');

console.log('ok - a file the tree deletes and the round never names is refused before the gate, with the cure named');
