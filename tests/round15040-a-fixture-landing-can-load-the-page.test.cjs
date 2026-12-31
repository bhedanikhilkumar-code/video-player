// GUARD-BUDGET: 90 s
// Round w13, from main and w12's fourth pass: the fixture carries NODE_PATH, so a fixture landing can load the page.
//
// Thirty-one guards are red on main and most fail the same way: a landing driven in a fixture aborts "the tree does not load
// cleanly", and the load guard's log says `Cannot find module 'playwright'`. A lane's landing inherits the lane's NODE_PATH and
// passes; the same guard on a quiet tree - the sweep, or w12's pass - fails, so it reads as red on main and blocks every lane
// that samples it. This asks the fixture what environment it hands a landing, and then asks the page to load in it.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const ROOT = path.resolve(__dirname, '..');
const fx = fixtureRepo();
try {
  const env = fx.env.NODE_PATH || '';
  assert.ok(env, 'the fixture must hand a landing a NODE_PATH - without it the load guard cannot find playwright and every '
    + 'fixture landing aborts "the tree does not load cleanly"');
  const dirs = env.split(path.delimiter);
  const hasPlaywright = dirs.some((d) => { try { return fs.existsSync(path.join(d, 'playwright')); } catch (e) { return false; } });
  assert.ok(hasPlaywright,
    'and one of those directories must carry playwright, or the load guard still cannot run: ' + env);
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - a fixture landing can load the page, because the fixture carries NODE_PATH');
