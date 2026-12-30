// GUARD-BUDGET: 120 s - four gate runs on this box at 2026-12-27 04:0x (about 7 s each cold, 0.2 s cached).
// Round 14817 (lane queue): the gate's phase log caches the static checks too, and only for the tree they ran on.
//
// Measured on the tip (2026-12-27, scripts/prepush-check.sh): the phase log keyed on the working tree's diff and status
// alone and was consulted only for the two --with-load browser phases, so every run of the same tree paid for the static
// suite again (about 4.7 s of a 9.7 s gate here, and the biggest single piece of a 60-75 s gate on a contended box), and
// the key was identical for every clean tree, which would have let one tree's result answer for another.
//
// The guard runs the gate twice on one tree with a phase log: the first run must do the static checks, the second must
// answer from the log and say so. Then it changes the tree and runs again: the static checks must run again, because the
// key is the tree. And a tree the gate must refuse (a bundle the page does not name) still refuses with the log present,
// so a cached ok can never stand in for a check that never ran.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
const patch = process.env.VP_PATCH || path.join(root, 'scripts', 'patch-14817.py');
const log = path.join(os.tmpdir(), 'prepush-cache-' + process.pid + '.log');

function gate(extra) {
  const args = ['scripts/prepush-check.sh', '--repo', '.', '--phase-log', log];
  if (fs.existsSync(patch)) args.push(patch);
  if (extra) args.push(extra);
  try {
    const out = execFileSync('sh', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { code: 0, out };
  } catch (e) {
    return { code: e.status || 1, out: (e.stdout || '') + (e.stderr || '') };
  }
}

try {
  if (fs.existsSync(log)) fs.unlinkSync(log);
  const first = gate();
  assert.equal(first.code, 0, 'the prepared tree passes the gate: ' + first.out.slice(-600));
  assert.match(first.out, /the static checks pass: \d+ of them/, 'the first run does the static checks: ' + first.out.slice(-400));
  assert.ok(!/already proved for this tree/.test(first.out), 'and does not answer from an empty log');

  const second = gate();
  assert.equal(second.code, 0, 'the second run on the same tree passes: ' + second.out.slice(-600));
  assert.match(second.out, /the static checks pass: already proved for this tree/, 'the second run answers from the log: ' + second.out.slice(-400));

  // a different tree must not inherit that answer
  const probe = path.join(root, 'scripts', 'prepush-cache-probe.txt');
  fs.writeFileSync(probe, 'a tree the gate has not seen\n');
  try {
    const third = gate();
    assert.ok(!/the static checks pass: already proved for this tree/.test(third.out), 'a changed tree runs the static checks again: ' + third.out.slice(-400));
  } finally { fs.unlinkSync(probe); }

  // and a tree the gate must refuse still refuses with the log present
  const stray = path.join(root, 'app-1.ffffffffff.js');
  fs.writeFileSync(stray, '/* a bundle the page does not name */\n');
  try {
    const bad = gate();
    assert.notEqual(bad.code, 0, 'a bundle the page does not name is still refused: ' + bad.out.slice(-400));
    assert.match(bad.out, /check-bundles|does not name it/, 'and the refusal names the bundle: ' + bad.out.slice(-400));
  } finally { fs.unlinkSync(stray); }

  console.log('ok - cached: ' + /already proved for this tree/.test(second.out));
} finally {
  if (fs.existsSync(log)) fs.unlinkSync(log);
}
