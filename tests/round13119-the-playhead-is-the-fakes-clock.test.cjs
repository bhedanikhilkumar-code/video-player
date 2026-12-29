// GUARD-BUDGET: 120s - this test runs two browser guards as children, and each of them boots the app
// Round 13119 (w12): 10700 and 10702 both set the playhead by writing window.__t in the fake's frame. Since 13074 the fake
// keeps one clock in state.time and mirrors it into __t on every tick, so the write was overwritten within 250 ms, the app's
// curTime stayed near zero and its rewind gate never passed - neither guard could see a rewind, and neither was measuring the
// rewind rule. This runs both repaired guards and asserts they set the clock through the fake.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round13119-the-playhead-is-the-fakes-clock.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');

const GUARDS = [
  'round10700-the-rewind-after-a-long-pause.browser.cjs',
  'round10702-the-rewind-sentence-lands-before-the-badge.browser.cjs',
];

// 1) neither guard writes the mirror any more, and both go through the fake
for (const g of GUARDS) {
  const src = fs.readFileSync(path.join(root, 'tests', g), 'utf8');
  assert.doesNotMatch(src, /window\.__t\s*=/, g + ' does not write the playhead into window.__t');
  assert.match(src, /fake\.setTime\(/, g + ' sets the playhead through the fake');
}

// 2) both guards now measure a rewind: each runs its own browser and prints its PASS line
for (const g of GUARDS) {
  let out = '';
  try {
    out = execFileSync(process.execPath, [path.join(root, 'tests', g)], {
      cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: process.env, timeout: 120000,
    });
  } catch (e) {
    assert.fail(g + ' fails: ' + (((e.stdout || '') + (e.stderr || '')).slice(-700)));
  }
  assert.match(out, /PASS/, g + ' prints its PASS line (' + out.trim().split('\n').pop() + ')');
}

console.log('PASS both rewind guards set the playhead through the fake and measure a rewind');
