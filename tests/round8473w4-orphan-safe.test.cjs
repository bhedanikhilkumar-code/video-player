// Round 8473 (worker 4): scripts/check-orphan-safe.sh, the proof to run before deleting an orphan bundle.
//
// A merge that relinks app-1 without deleting the old file leaves two bundles, and the fix is to delete the one the page
// does not name - but only if nothing in it is missing from the live one. On 2026-12-16 an orphan carried a whole round's
// change the live bundle did not have. The script reads the round markers out of the orphan, checks each against the live
// bundle, and reports how far the two files differ; the failing case here is that missing-marker report.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT = path.resolve(__dirname, '..', 'scripts', 'check-orphan-safe.sh');

function pair(orphanText, liveText) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orphan8473-'));
  const orphan = path.join(dir, 'app-1.aaaaaaaaaa.js');
  const live = path.join(dir, 'app-1.bbbbbbbbbb.js');
  fs.writeFileSync(orphan, orphanText);
  fs.writeFileSync(live, liveText);
  return { orphan, live };
}
function run(orphan, live) {
  const r = spawnSync('sh', [SCRIPT, orphan, live], { encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); }
};

check('an orphan whose every round marker the live bundle also has is safe to delete', () => {
  const { orphan, live } = pair('// Round 9800: one\n// Round 9801: two\nvar a = 1;\n', '// Round 9800: one\n// Round 9801: two\nvar a = 1;\nvar b = 2;\n');
  const r = run(orphan, live);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /2 round marker\(s\).*2 of them present/);
});

check('an orphan carrying a round the live bundle does not have is refused, naming the round', () => {
  const { orphan, live } = pair('// Round 9800: one\n// Round 9810: the one that would be lost\nvar a = 1;\n', '// Round 9800: one\nvar a = 1;\n');
  const r = run(orphan, live);
  assert.equal(r.code, 1, 'an orphan with missing work passed: ' + r.out);
  assert.match(r.out, /Round 9810 is in .* and not in/);
});

check('a missing argument is a usage error, not a pass', () => {
  const r = spawnSync('sh', [SCRIPT], { encoding: 'utf8' });
  assert.equal(r.status, 2, String(r.status) + ' ' + r.stdout + r.stderr);
});

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
