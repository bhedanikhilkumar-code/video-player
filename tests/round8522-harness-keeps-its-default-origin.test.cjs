// Run: node tests/round8522-harness-keeps-its-default-origin.test.cjs   (with the boot guard, first)
// Round 8522: a mechanical sweep over 58 tests replaced 'http://localhost:8538' wherever it appeared -
// including inside round538-harness.cjs, where that literal is the harness's own default origin. The
// replacement turned it into `let origin = process.env.VP_TEST_ORIGIN || origin`, a self-reference, and
// every test that loaded the harness died before starting. It was caught by running one, but a sweep
// that breaks the harness breaks every lane at once and nobody would know why, so the source is checked
// here instead.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');

const harness = fs.readFileSync(path.join(__dirname, 'round538-harness.cjs'), 'utf8');

// 1. The harness keeps its own default origin literal. Without it, a run with no VP_TEST_ORIGIN has
//    nothing to serve on and the fallback path is never entered.
assert.ok(harness.includes("process.env.VP_TEST_ORIGIN||'http://localhost:8538'"),
  'the harness still carries its default origin literal');

// 2. And it never refers to origin while defining origin - the exact shape a sweep produces.
assert.equal(/VP_TEST_ORIGIN\s*\|\|\s*origin\b/.test(harness), false,
  'the harness default origin is not a self-reference');

// 3. The fallback that makes the whole port-collision class survivable is still there: a busy port must
//    move the server, not fail the run.
assert.ok(/EADDRINUSE/.test(harness) && /listen\(0/.test(harness),
  'a busy port still moves the server to a kernel-chosen one');

console.log('PASS the harness keeps its default origin, defines it from the environment, and moves off a busy port');
