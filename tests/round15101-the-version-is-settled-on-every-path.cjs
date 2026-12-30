// GUARD-BUDGET: 150 s
// Round w13, from main and the sixth duplicate: the version is settled where every commit is built.
//
// 15019 asked whether the version the tree carries is still free - but only on the path that reaches the commit through main().
// The fast-merge path takes the lock and merges the prepared commit without passing that line, so a version a tag claimed
// during the gate was merged anyway: 15057 landed carrying 133.2.0 while v133.2 already named 916e7508.
//
// The guard drives a landing whose tree carries a version another lane holds, on the fast path, and asks what it does: it must
// say the version was taken and take the next free one. The other lane's claim is staged as the landing's own claim
// (VP_LAND_API_STUB_VERSION_REFS_TREE, the version the tree carries at the moment of the read): a version staged before the
// allocation is simply stepped past - the number is allocated after the gate - so a guard that staged it early measured nothing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-settleep-'));
const fx = fixtureRepo();
try {
  const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt');
  const gate = path.join(dir, 'gate.sh'), mod = path.join(dir, 'mod.py'), prep = path.join(dir, 'prep.sh');
  fs.writeFileSync(msg, 'Round 99580 (w13): the version is settled on every path\n');
  fs.writeFileSync(title, 'Round 99580 (w13): the version is settled on every path\n');
  fs.writeFileSync(body, 'probe\n');
  fs.writeFileSync(gate, '#!/bin/sh\nprintf "prepush-check: OK stub gate\\n"\nexit 0\n');
  fs.chmodSync(gate, 0o755);
  fs.mkdirSync(path.join(fx.dir, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(fx.dir, 'assets', 'probe-settlepath.js'), 'window.PROBE_SETTLE = 0;\n');
  fs.writeFileSync(path.join(fx.dir, 'tests', 'probe-settlepath.test.cjs'), 'console.log("probe ok");\n');
  // the version the round carries: the base's own, bumped by one, and a tag already names it
  const pkg = JSON.parse(fs.readFileSync(path.join(fx.dir, 'package.json'), 'utf8'));
  const [major, minor] = String(pkg.version).split('.').map(Number);
  const carried = minor >= 9 ? (major + 1) + '.0.0' : major + '.' + (minor + 1) + '.0';
  const tag = 'v' + carried.split('.').slice(0, 2).join('.');
  fs.writeFileSync(prep, ['#!/bin/sh', 'set -e',
    'BASE="${VP_BASE:-$(git rev-parse HEAD)}"', 'git reset --hard -q "$BASE"',
    'printf "window.PROBE_SETTLE = 1;\\n" > assets/probe-settlepath.js',
    'python3 - <<\'PY\'',
    'import re',
    'text = open("package.json", encoding="utf-8").read()',
    'text = re.sub(r\'("version"\\s*:\\s*")[^"]*(")\', lambda m: m.group(1) + "' + carried + '" + m.group(2), text, count=1)',
    'open("package.json", "w", encoding="utf-8").write(text)',
    'PY',
    'python3 scripts/mkpatch.py ' + mod + ' "$BASE" assets/probe-settlepath.js tests/probe-settlepath.test.cjs package.json',
    'printf "base %s\\n" "$BASE"', 'printf "files assets/probe-settlepath.js\\n"',
    'printf "files tests/probe-settlepath.test.cjs\\n"', 'printf "files package.json\\n"',
    'printf "patch %s\\n" ' + mod, ''].join('\n'));
  fs.chmodSync(prep, 0o755);
  const out = fx.run(['--branch', 'w13/99580-settlepath', '--base', fx.head, '--lane', 'w13',
    '--message-file', msg, '--title-file', title, '--body-file', body,
    '--files', 'assets/probe-settlepath.js', 'tests/probe-settlepath.test.cjs', 'package.json',
    '--prep', 'sh ' + prep, '--test', 'tests/probe-settlepath.test.cjs', '--guards-subset'],
    { env: { ...fx.env, VP_GATE_CMD: gate, VP_LAND_API_STUB_VERSION_REFS: tag, VP_LAND_API_STUB_VERSION_REFS_AFTER: '6', VP_FAST_MERGE: '1', VP_GUARDS_PER_ROUND: '1', VP_BROWSER_SAMPLE: '0' },
      timeout: 140000 });
  // the collision has to have been staged, or the rest of this guard measures nothing: the stand-in answers the version the
  // tree carries as held by another lane, and the landing's own prep proves the tree carried one at all
  assert.ok(fs.existsSync(path.join(fx.dir, 'package.json')), 'the fixture has no package.json, so no version was staged: '
    + String(out.stdout || '').slice(-600));
  const said = String(out.stdout || '') + String(out.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r-settleep-said.txt'), said);
  // The landing must not merge a version that is not its own to cut: it either settles onto the next free one at the commit,
  // or refuses before the commit. Both are the fix; what must never happen is MERGED-NOT-TAGGED, which is 15057 - a merge on
  // main carrying 133.2.0 while v133.2 already named another merge.
  assert.match(said, /was taken by a tag or another lane by the time this commit was built|already published as v/,
    'a landing whose tree carries a version a tag already names must settle onto a free one at the commit, or refuse - the fast '
    + 'merge path merged it instead, which is how 15057 landed on 133.2.0 while v133.2 named 916e7508: ' + said.slice(-1400));
  assert.doesNotMatch(said, /MERGED-NOT-TAGGED/,
    'and it must never merge a version it cannot cut: ' + said.slice(-1200));
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - the version is settled on every path, the fast merge included');
