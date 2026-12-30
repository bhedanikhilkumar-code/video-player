// GUARD-BUDGET: 150 s
// Round 15295 (w13), from main and w5's 15292: the published-base-version refusal must wait for the version allocation.
//
// The refusal lived inside check_version_step, which the gate calls, and the gate runs outside the lock - while the version
// is allocated inside it. So `_CLAIMED_VERSION` was always empty there and every round that declares no package.json was
// refused whenever its base's version was already tagged, whether or not it was about to take a number of its own. w5 lost
// 15272/15273/15274 and 15292 to it and the fleet stopped.
//
// Two runs against a base whose version IS published (the fixture stands on origin/main):
//   A. a round that carries app code and declares no package.json - the landing allocates a number, so the merge does not
//      carry the published one, and it must land.
//   B. a round that carries no app code and declares no package.json - it publishes nothing, so it cannot cut that tag a
//      second time, and it must land too.
// On main both stop with "the version its base carries ... is already published as v".
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const PROBE_TEST = [
  'const assert = require("node:assert");',
  'assert.ok(true);',
  'console.log("ok - probe-pubver");',
  ''
].join('\n');

function drive(kind) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-pubver-' + kind + '-'));
  const fx = fixtureRepo();
  const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt');
  const gate = path.join(dir, 'gate.sh'), mod = path.join(dir, 'mod.py'), prep = path.join(dir, 'prep.sh');
  const probeTest = path.join(dir, 'probe-pubver.test.cjs');
  fs.writeFileSync(msg, 'Round 99591 (w13): a round with no package.json of its own\n');
  fs.writeFileSync(title, 'Round 99591 (w13): a round with no package.json of its own\n');
  fs.writeFileSync(body, 'probe\n');
  fs.writeFileSync(probeTest, PROBE_TEST);
  fs.writeFileSync(gate, '#!/bin/sh\nprintf "prepush-check: OK stub gate\n"\nexit 0\n');
  fs.chmodSync(gate, 0o755);
  // A round that changes index.html has to name the test that proves it, so case A brings its own and declares it: a round
  // file the prep writes, not an untracked one.
  const declared = kind === 'app' ? ['index.html', 'tests/probe-pubver.test.cjs'] : ['assets/probe-pubver.js'];
  const write = kind === 'app'
    ? ['printf "<!-- probe: a change a person using the player can see -->\n" >> index.html',
       'mkdir -p tests',
       'cp ' + probeTest + ' tests/probe-pubver.test.cjs']
    : ['mkdir -p assets', 'printf "window.PROBE_PUBVER = 1;\n" > assets/probe-pubver.js'];
  fs.writeFileSync(prep, ['#!/bin/sh', 'set -e',
    'BASE="${VP_BASE:-$(git rev-parse HEAD)}"', 'git reset --hard -q "$BASE"',
    ...write,
    'python3 scripts/mkpatch.py ' + mod + ' "$BASE" ' + declared.join(' '),
    'printf "base %s\n" "$BASE"',
    ...declared.map(function (f) { return 'printf "files ' + f + '\n"'; }),
    'printf "patch %s\n" ' + mod, ''].join('\n'));
  fs.chmodSync(prep, 0o755);
  fs.writeFileSync(mod, '# the prep writes this module\n');
  // the round's own test has to be in the tree before the landing starts - it refuses one that would run here and never be
  // committed - so it is written into the fixture before the run, and the prep writes it again as a declared round file
  if (kind === 'app') {
    fs.mkdirSync(path.join(fx.dir, 'tests'), { recursive: true });
    fs.writeFileSync(path.join(fx.dir, 'tests', 'probe-pubver.test.cjs'), PROBE_TEST);
  }
  const base = fx.head;
  const baseVersion = JSON.parse(fs.readFileSync(path.join(fx.dir, 'package.json'), 'utf8')).version;
  const tag = 'v' + String(baseVersion).split('.').slice(0, 2).join('.');
  const out = fx.run(['--branch', 'w13/99591-' + kind, '--base', base, '--lane', 'w13',
    '--message-file', msg, '--title-file', title, '--body-file', body,
    ...declared.flatMap(function (f) { return ['--files', f]; }),
    '--prep', 'sh ' + prep, '--patch', mod, '--guards-subset',
    ...(kind === 'app' ? ['--test', 'tests/probe-pubver.test.cjs'] : [])],
    { env: { ...fx.env, VP_GATE_CMD: gate, VP_GUARDS_PER_ROUND: '1', VP_BROWSER_SAMPLE: '0',
      VP_LAND_API_STUB_MAIN: base,
      // the base's version is published: that is the state every lane's base is in after one round lands on it
      VP_LAND_API_STUB_TAGS: tag }, timeout: 110000 });
  const said = String(out.stdout || '') + String(out.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r-pubver-' + kind + '.txt'), said);
  try { fx.cleanup(); } catch (e) { /* already gone */ }
  return { said, tag };
}

const app = drive('app');
assert.doesNotMatch(app.said, /^ABORT:/m,
  'a round that carries app code and declares no package.json takes a number of its own, so the base\'s published version '
  + 'is not the one it merges - it must not be refused for it: ' + app.said.slice(-1400));
assert.match(app.said, /LANDED commit=/,
  'and it must land, which is what the fleet was stopped on: ' + app.said.slice(-1400));

const probe = drive('probe');
assert.doesNotMatch(probe.said, /^ABORT:/m,
  'a round that carries no app code publishes nothing, so it cannot cut the published tag a second time: '
  + probe.said.slice(-1400));
assert.match(probe.said, /LANDED commit=/,
  'and it must land: ' + probe.said.slice(-1400));

console.log('ok - a round with no package.json of its own lands on a base whose version is already published, whether it '
  + 'takes a number of its own (' + app.tag + ' is on the base) or publishes nothing');
