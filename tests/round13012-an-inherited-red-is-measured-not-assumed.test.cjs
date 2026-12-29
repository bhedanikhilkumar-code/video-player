#!/usr/bin/env node
// Round 13012 (w4): a guard the base pass never reached is measured, not assumed green.
//
// The guard stage refuses when a guard "passes on the base and fails on this tree". That claim rests on
// guards_failing_on_base(), which measures the failures against a checkout of the base under a wall (15 s here). A guard
// the wall does not reach is left out of the red set, and split_guard_failures reads a guard that is not red on the base
// as one this landing broke - so an inherited red refuses the landing and names the round for it.
//
// Measured at 15:11 today on the 12993 landing: 30 guards ran, 4 failed, and the abort named
// tests/round8574-a-round-reapplies-itself-inside-the-lock.test.cjs and
// tests/round9351-no-test-reads-index-html-directly.test.cjs as broken by that round. Both exit 1 in a clean worktree at
// the landing base cb8752a1 with nothing applied, and that round touches neither land.py nor index.html.
//
// This drives the real function with a small POSITIVE wall that genuinely runs out: the first guard spends it, so the second
// is left unmeasured on the first pass - the state the wall leaves behind - against a repository built here: one guard red
// at the base and at the tip (inherited), one green at the base and red at the tip (a genuine regression). A wall of zero
// used to stand for the same thing, but zero means "no time at all", and a fixture that leans on it stops testing the wall
// the moment the reader is given a better meaning.
//
// It asserts both halves: the inherited red is measured and accepted rather than blamed on the round, and the regression
// is still refused. A classifier that stops refusing real breakage is worse than the bug it fixes.
//
// GUARD-BUDGET: 20
'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const repo = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'round13012-base-'));

function git(...args) {
  return execFileSync('git', args, { cwd: tmp, encoding: 'utf8' });
}

try {
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'guard@example.invalid');
  git('config', 'user.name', 'guard');
  fs.mkdirSync(path.join(tmp, 'tests'), { recursive: true });
  // red at the base and at the tip: an inherited red, the case that refused 12993. It spends the wall on purpose - the
  // 400 ms is the cost that leaves the second guard unmeasured - and it sorts first so the order is not luck.
  fs.writeFileSync(path.join(tmp, 'tests', 'a-red-on-base.cjs'), 'setTimeout(() => process.exit(1), 400);\n');
  // green at the base, red at the tip: a regression this landing would have caused
  fs.writeFileSync(path.join(tmp, 'tests', 'b-green-on-base.cjs'), 'process.exit(0);\n');
  git('add', '-A');
  git('commit', '-qm', 'base');
  const base = git('rev-parse', 'HEAD').trim();
  fs.writeFileSync(path.join(tmp, 'tests', 'b-green-on-base.cjs'), 'process.exit(1);\n');
  git('add', '-A');
  git('commit', '-qm', 'tip');

  const landPath = JSON.stringify(path.join(repo, 'scripts', 'land.py'));
  const program = [
    'import importlib.util, json, os, sys',
    'spec = importlib.util.spec_from_file_location("land", ' + landPath + ')',
    'm = importlib.util.module_from_spec(spec)',
    'spec.loader.exec_module(m)',
    'rels = ["tests/a-red-on-base.cjs", "tests/b-green-on-base.cjs"]',
    'red, unmeasured, _killed = m.guards_failing_on_base(sys.argv[1], sys.argv[2], rels, env=dict(os.environ), wall=0.8)',
    'caused, inherited, fixed = m.split_guard_failures(rels, red, ())',
    'print(json.dumps({"red": sorted(red), "unmeasured": unmeasured, "caused": caused, "inherited": inherited}))',
  ].join('\n');

  const run = spawnSync('python3', ['-c', program, tmp, base], { encoding: 'utf8', timeout: 20000 });
  assert.strictEqual(run.status, 0, 'the base pass ran and printed a result: ' + String(run.stderr || '').slice(0, 400));
  const out = JSON.parse(run.stdout.trim().split('\n').pop());

  assert.deepStrictEqual(out.unmeasured, [],
    'a guard the wall did not reach is measured on its own budget rather than left unmeasured');
  assert.ok(out.red.includes('tests/a-red-on-base.cjs'),
    'the guard that is red at the base is measured red there: ' + JSON.stringify(out));
  assert.ok(!out.caused.includes('tests/a-red-on-base.cjs'),
    'an inherited red is not this landing to fix: ' + JSON.stringify(out.caused));
  assert.ok(out.inherited.includes('tests/a-red-on-base.cjs'),
    'and it is reported as inherited: ' + JSON.stringify(out.inherited));
  assert.deepStrictEqual(out.caused, ['tests/b-green-on-base.cjs'],
    'a guard green at the base and red on this tree still refuses the landing: ' + JSON.stringify(out));

  console.log('PASS an inherited red is measured at the base and a real regression still refuses');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
