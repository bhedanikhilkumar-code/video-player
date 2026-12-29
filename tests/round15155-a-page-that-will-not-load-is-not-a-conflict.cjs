// GUARD-BUDGET: 120 s
// Round w13, from main and w24's find: a guard that could not load the page is not a conflict with what landed.
//
// When a round's own test fails on the re-applied tree, the landing says "this is a real conflict between the round and what
// landed". For a page.goto timeout that is false - the same guard passes alone minutes later - and a lane that reads it
// believes it and rewrites its kit. The guard drives a landing whose test fails with a navigation timeout and reads what the
// landing says about it.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-envfail-'));
const fx = fixtureRepo();
try {
  const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt');
  const mod = path.join(dir, 'mod.py'), prep = path.join(dir, 'prep.sh');
  const probe = 'docs/probe-envfail.js';
  fs.writeFileSync(msg, 'Round 99586 (w13): a page that will not load is not a conflict\n');
  fs.writeFileSync(title, 'Round 99586 (w13): a page that will not load is not a conflict\n');
  fs.writeFileSync(body, 'probe\n');
  // the round's test fails the way a browser guard does when the box is loaded
  fs.writeFileSync(path.join(fx.dir, 'tests', 'probe-envfail.test.cjs'),
    'console.error("page.goto: Timeout 30000ms exceeded.");\nprocess.exit(1);\n');
  fs.writeFileSync(prep, ['#!/bin/sh', 'set -e',
    'BASE="${VP_BASE:-$(git rev-parse HEAD)}"', 'git reset --hard -q "$BASE"',
    'printf "window.PROBE_ENVFAIL = 1;\\n" > ' + probe,
    'python3 scripts/mkpatch.py ' + mod + ' "$BASE" ' + probe,
    'printf "base %s\\n" "$BASE"', 'printf "files %s\\n" ' + probe, 'printf "patch %s\\n" ' + mod, ''].join('\n'));
  fs.chmodSync(prep, 0o755);
  fs.writeFileSync(mod, '# the prep writes this module\n');
  // main moves in a file this round does not touch, so the landing re-applies and runs the test on the new tree
  const git = (...a) => execFileSync('git', a, { cwd: fx.dir, encoding: 'utf8' }).trim();
  fs.writeFileSync(path.join(fx.dir, probe), 'window.PROBE_ENVFAIL = 0; // another lane got here first\n');
  git('add', probe);
  git('commit', '-q', '-m', 'another lane: a file this round does not touch');
  const moved = git('rev-parse', 'HEAD');
  git('update-ref', 'refs/remotes/origin/main', moved);
  git('reset', '-q', '--hard', fx.head);
  const out = fx.run(['--branch', 'w13/99586-envfail', '--base', fx.head, '--lane', 'w13',
    '--message-file', msg, '--title-file', title, '--body-file', body,
    '--files', probe, '--prep', 'sh ' + prep, '--patch', mod, '--test', 'tests/probe-envfail.test.cjs'],
    { env: { ...fx.env, VP_LAND_API_STUB_MAIN: moved, VP_GUARDS_PER_ROUND: '1', VP_BROWSER_SAMPLE: '0' },
      timeout: 110000 });
  const said = String(out.stdout || '') + String(out.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r-envfail-said.txt'), said);
  assert.doesNotMatch(said, /real conflict between the round and what landed/,
    'a page that will not load is this box, not a conflict with what landed - a lane that reads that sentence goes off and '
    + 'rewrites its kit: ' + said.slice(-1000));
  assert.match(said, /re-run .* alone|could not run on the new tree/,
    'and the landing must say so, and say to run it alone before treating it as a conflict: ' + said.slice(-1000));
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - a page that will not load is called the box, not a conflict');
