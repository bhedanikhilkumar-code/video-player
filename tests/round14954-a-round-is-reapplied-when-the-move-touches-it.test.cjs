// GUARD-BUDGET: 180 s
// Round w13, from main and w10's 14915, w3's 14911 and w24's ten aborts: a bundle round is re-applied even when the move
// touches it.
//
// The re-apply ran only when origin/main had moved in files the round does NOT touch. When the move touched one of ours the
// landing fell through to "the base is behind, reset and re-apply before landing" and stopped - and with the fleet landing
// every thirty seconds, a bundle round's move always touches index.html and its own app-1 bundle, so no bundle round could
// land at all. This asks the landing to do what the fleet needs: a base that moved in a file the round also changes is
// re-applied on the new tip, its test is run again, and it lands.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-reapply-ours-'));
const fx = fixtureRepo();
try {
  const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt');
  fs.writeFileSync(msg, 'Round 99573 (w13): a round is re-applied when the move touches it\n');
  fs.writeFileSync(title, 'Round 99573 (w13): a round is re-applied when the move touches it\n');
  fs.writeFileSync(body, 'probe\n');
  const mod = path.join(dir, 'mod.py'), prep = path.join(dir, 'prep.sh');
  const probe = 'docs/probe-move.js';
  // The prep re-applies the round onto whatever base it is given, and rebuilds the module there - the contract a prep owes.
  fs.writeFileSync(prep, ['#!/bin/sh', 'set -e',
    'BASE="${VP_BASE:-$(git rev-parse HEAD)}"', 'git reset --hard -q "$BASE"',
    'printf "window.PROBE_MOVE = 1;\\n" > ' + probe,
    'printf "console.log(1);\\n" > tests/probe-move.test.cjs',
    'python3 scripts/mkpatch.py ' + mod + ' "$BASE" ' + probe + ' tests/probe-move.test.cjs',
    'printf "base %s\\n" "$BASE"',
    'printf "files %s\\n" ' + probe,
    'printf "files tests/probe-move.test.cjs\\n"',
    'printf "patch %s\\n" ' + mod, ''].join('\n'));
  fs.chmodSync(prep, 0o755);
  // origin/main moves in the SAME file the round changes - the case that used to stop the landing.
  const git = (...a) => execFileSync('git', a, { cwd: fx.dir, encoding: 'utf8' }).trim();
  fs.writeFileSync(path.join(fx.dir, probe), 'window.PROBE_MOVE = 0; // another lane got here first\n');
  git('add', probe);
  git('commit', '-q', '-m', 'another lane: the same file, on main');
  const moved = git('rev-parse', 'HEAD');
  git('update-ref', 'refs/remotes/origin/main', moved);
  // the worktree goes back to the base this landing is written against: origin/main moved, the round did not.
  git('reset', '-q', '--hard', fx.head);
  const out = fx.run(['--branch', 'w13/99573-reapply', '--base', fx.head, '--lane', 'w13',
    '--message-file', msg, '--title-file', title, '--body-file', body,
    '--files', probe, 'tests/probe-move.test.cjs', '--prep', 'sh ' + prep,
    '--test', 'tests/probe-move.test.cjs', '--guards-subset'],
    { env: { ...fx.env, VP_LAND_API_STUB_MAIN: moved, VP_GUARDS_PER_ROUND: '1', VP_BROWSER_SAMPLE: '0' }, timeout: 170000 });
  const said = String(out.stdout || '') + String(out.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r-reapply-ours-said.txt'), said);
  assert.match(said, /origin\/main moved/,
    'the landing must re-apply onto the new tip rather than stopping because the move touched a file this round changes: '
    + said.slice(-1400));
  assert.match(said, /also touches/,
    'and it must say that the move touches this round - that is the case that used to stop it: ' + said.slice(-1400));
  assert.match(said, /LANDED commit=/,
    'and the round must land: a bundle round whose move touches index.html could never land otherwise: ' + said.slice(-1400));
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - a round is re-applied and lands when the move touches the files it changes');
