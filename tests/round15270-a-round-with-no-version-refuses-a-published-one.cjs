// GUARD-BUDGET: 120 s
// Round w13, from main and 15145: a landing that sets no version must not merge one that is already published.
//
// A round that does not declare package.json carries its base's version into the merge. On a probe tree whose number nobody
// tagged that is harmless; on a real one it is silent corruption - 15145 merged carrying 143.7.0 while v143.7 already named
// 15133's merge. The landing printed a warning and went on.
//
// Two runs, same round: one on a base whose version is tagged, which must refuse, and one on a base whose version is not,
// which must still land - the fixtures the landing's own guards drive are exactly that second case.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { fixtureRepo } = require('./fixture-repo.cjs');

function drive(tagged) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-noversion-'));
  const fx = fixtureRepo();
  const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt');
  const gate = path.join(dir, 'gate.sh'), mod = path.join(dir, 'mod.py'), prep = path.join(dir, 'prep.sh');
  fs.writeFileSync(msg, 'Round 99588 (w13): a round with no version of its own\n');
  fs.writeFileSync(title, 'Round 99588 (w13): a round with no version of its own\n');
  fs.writeFileSync(body, 'probe\n');
  fs.writeFileSync(gate, '#!/bin/sh\nprintf "prepush-check: OK stub gate\\n"\nexit 0\n');
  fs.chmodSync(gate, 0o755);
  fs.mkdirSync(path.join(fx.dir, 'assets'), { recursive: true });
  fs.writeFileSync(prep, ['#!/bin/sh', 'set -e',
    'BASE="${VP_BASE:-$(git rev-parse HEAD)}"', 'git reset --hard -q "$BASE"',
    'printf "window.PROBE_NOVERSION = 1;\\n" > assets/probe-noversion.js',
    'python3 scripts/mkpatch.py ' + mod + ' "$BASE" assets/probe-noversion.js',
    'printf "base %s\\n" "$BASE"', 'printf "files assets/probe-noversion.js\\n"', 'printf "patch %s\\n" ' + mod, ''].join('\n'));
  fs.chmodSync(prep, 0o755);
  fs.writeFileSync(mod, '# the prep writes this module\n');
  // the free case needs a base whose version nobody has tagged: the fixture stands on origin/main, whose own version is
  // already published, so it is moved to a number no tag can name before the run
  let base = fx.head;
  if (!tagged) {
    fs.writeFileSync(path.join(fx.dir, 'package.json'), JSON.stringify({ name: 'probe', version: '999.0.0' }, null, 2) + '\n');
    const git = (...a) => execFileSync('git', a, { cwd: fx.dir, encoding: 'utf8' }).trim();
    git('add', 'package.json');
    git('commit', '-q', '-m', 'the free case: a base version nobody has tagged');
    base = git('rev-parse', 'HEAD');
    git('update-ref', 'refs/remotes/origin/main', base);
  }
  // the version the base carries, and the tag that may or may not already name it
  const baseVersion = JSON.parse(fs.readFileSync(path.join(fx.dir, 'package.json'), 'utf8')).version;
  const tag = 'v' + String(baseVersion).split('.').slice(0, 2).join('.');
  const out = fx.run(['--branch', 'w13/99588-noversion', '--base', base, '--lane', 'w13',
    '--message-file', msg, '--title-file', title, '--body-file', body,
    '--files', 'assets/probe-noversion.js', '--prep', 'sh ' + prep, '--patch', mod, '--guards-subset'],
    { env: { ...fx.env, VP_GATE_CMD: gate, VP_GUARDS_PER_ROUND: '1', VP_BROWSER_SAMPLE: '0',
      // the stand-in answers the live tip, and the free case moved it: without this the landing re-applies onto the old
      // tip and reads that one's version, which is the published 151.5.0
      VP_LAND_API_STUB_MAIN: base,
      ...(tagged ? { VP_LAND_API_STUB_TAGS: tag } : {}) }, timeout: 110000 });
  const said = String(out.stdout || '') + String(out.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), tagged ? 'r-noversion-tagged.txt' : 'r-noversion-free.txt'), said);
  try { fx.cleanup(); } catch (e) { /* already gone */ }
  return { said, status: out.status, tag };
}

const published = drive(true);
assert.match(published.said, /declares no package\.json, and the version its base carries .* is already published as v/,
  'a round that sets no version must refuse to merge one that is already published - 15145 merged carrying 143.7.0 while '
  + 'v143.7 already named another merge: ' + published.said.slice(-1200));
assert.doesNotMatch(published.said, /LANDED commit=/,
  'and it must not land: ' + published.said.slice(-900));

const free = drive(false);
assert.match(free.said, /LANDED commit=/,
  'a base whose version nobody tagged is the probe case the landing\'s own guards drive, and it must still land: '
  + free.said.slice(-1200));

console.log('ok - a landing with no version of its own refuses a published one and still lands a free one');
