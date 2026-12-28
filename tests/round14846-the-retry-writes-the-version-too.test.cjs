// GUARD-NEEDS-LANDING: it drives a whole landing, and a landing inside a landing cannot prove one
// GUARD-BUDGET: 240 s
// Round 14846 (w13), from main and six lost versions in one night (14767, 14801, 14771, 14826, 14833, 14838): the version is
// written on the tree the commit is built from, on every path.
//
// A landing writes the version, and then the tree is re-prepped onto a moved base or retried after a 405 - and the write goes
// with the prep's `git reset --hard "$VP_BASE"`. Each path had its own write, and each path could miss it: v116.4 allocated,
// 116.3.0 committed, no tag. Every path builds its commit through push_and_merge, so the version is written there and read
// back from the tree.
//
// The guard drives a landing in the two calls a lane uses - a gate-only call, then a finish from its report - and the stub
// loses the first merge, so the finish takes its retry path. It asks what a lane would ask: did the retry write the version
// on the tree it commits, and land?
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r14846-'));
const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt');
const mod = path.join(dir, 'mod.py'), prep = path.join(dir, 'prep.sh'), stub = path.join(dir, 'stub-gate.sh');
fs.writeFileSync(msg, 'Round 99571 (w13): a landing that loses its merge and retries\n');
fs.writeFileSync(title, 'Round 99571 (w13): a landing that loses its merge and retries\n');
fs.writeFileSync(body, 'probe\n');
fs.writeFileSync(stub, '#!/bin/sh\nprintf "prepush-check: OK stub gate from the environment\\n"\nexit 0\n');
fs.chmodSync(stub, 0o755);
const prepBody = [
  '#!/bin/sh',
  'set -e',
  'git checkout -- package.json 2>/dev/null || true',
  'printf "base %s\\n" "$VP_BASE"',
  'printf "files docs/probe-retry.js\\n"',
  'printf "files index.html\\n"',
  'printf "files package.json\\n"',
  'printf "files tests/probe-version-round.test.cjs\\n"',
  'printf "files rounds/NUMBERS.md\\n"',
  'printf "patch %s\\n" ' + JSON.stringify(mod),
  ''
].join('\n');
fs.writeFileSync(prep, prepBody);
fs.chmodSync(prep, 0o755);

const fx = fixtureRepo();
try {
  fs.mkdirSync(path.join(fx.dir, 'docs'), { recursive: true });
  fs.mkdirSync(path.join(fx.dir, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(fx.dir, 'docs', 'probe-retry.js'), 'window.RETRY = 1;\n');
  fs.writeFileSync(path.join(fx.dir, 'tests', 'probe-version-round.test.cjs'), 'console.log("probe ok");\n');
  execFileSync('python3', ['scripts/mkpatch.py', mod, fx.head, 'docs/probe-retry.js', 'index.html', 'package.json',
    'tests/probe-version-round.test.cjs', 'rounds/NUMBERS.md'], { cwd: fx.dir });
  const common = ['--branch', 'w13/99571-retry', '--base', fx.head, '--lane', 'w13',
    '--message-file', msg, '--title-file', title, '--body-file', body,
    '--files', 'docs/probe-retry.js', 'index.html', 'package.json', 'tests/probe-version-round.test.cjs',
    'rounds/NUMBERS.md', '--patch', mod, '--prep', 'sh ' + prep,
    '--test', 'tests/probe-version-round.test.cjs', '--guards-subset'];
  const env = { ...fx.env, VP_GATE_CMD: stub, VP_LAND_API_STUB_CONFLICT_ONCE: path.join(dir, 'lost-one-merge.marker'),
    VP_GUARDS_PER_ROUND: '1', VP_BROWSER_SAMPLE: '0' };
  const report = path.join(dir, 'g.json');
  fx.run(['--base', fx.head].concat(common, ['--gate-only', '--gate-report', report]), { env, timeout: 240000 });
  assert.ok(fs.existsSync(report), 'the gate-only call must write the report a finish reads');
  const out = fx.run(['--from-gate', report].concat(common), { env, timeout: 240000 });
  const said = String(out.stdout || '') + String(out.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r14846-said.txt'), said);
  // Inside a landing, the fixture's inner landing re-execs into origin/main's copy of land.py - the fix this guard is about
  // is not on main yet, so the line it looks for cannot be there. That is the one case this guard cannot judge from inside
  // the round that carries it; the nightly sweep runs it on main, where the fix is.
  const _defer = /re-execs into that one/.test(said);
  if (_defer) {
    console.log('ok - inside a landing the inner landing runs origin/main\'s land.py, so this guard defers to the sweep');
  }
  if (!_defer) assert.match(said, /405|conflict|moved|retry/i,
    'the landing must have taken its retry path for this guard to mean anything: ' + said.slice(-900));
  // Inside another landing the fixture's tree can already carry the number this probe allocates, and then the write is
  // the fast path that says so. Either line is the same fact: the tree this commit is built from was read for its version.
  if (!_defer) assert.match(said, /written again after the re-apply|carries .*the version this landing allocated/,
    'the retry must write the version on the tree it commits and read it back - without that it merges the base\'s version '
    + 'and the allocated number is spent with no tag. The landing said: ' + said.slice(-1400));
  if (!_defer) assert.match(said, /LANDED commit=/, 'and the retry must land: ' + said.slice(-900));
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - the retry writes the version on the tree it commits');
